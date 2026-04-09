"""Socket.IO handlers for audio/video call signaling."""
import uuid

from src.database import AsyncSessionLocal
from src.models.call import CallStatus, CallType
from src.realtime.socket_manager import get_user_id, sio
from src.services import call_service, session_service

# call_id → asyncio.Task
_timeout_tasks: dict[str, object] = {}


async def _end_call_for_disconnect(db, user_id: str):
    """Called from connection handler when a user disconnects mid-call."""
    # We don't have a direct index from user → active call, so this is a no-op
    # placeholder. In production, you'd store active call state in Redis.
    pass


async def _on_call_timeout(call_id_str: str, session_id_str: str):
    """Mark call as missed and notify both participants via personal rooms."""
    participant_user_ids: list[str] = []
    async with AsyncSessionLocal() as db:
        call = await call_service.get_call(db, uuid.UUID(call_id_str))
        if call and call.status == CallStatus.ringing:
            participant_user_ids = [str(cp.user_id) for cp in call.call_participants]
            await call_service.update_call_status(db, call, CallStatus.missed)
            await db.commit()

    for uid in participant_user_ids:
        await sio.emit(
            "call:ended",
            {"call_id": call_id_str, "reason": "missed"},
            room=f"user:{uid}",
        )
    _timeout_tasks.pop(call_id_str, None)


@sio.event
async def call_initiate(sid: str, data: dict):
    user_id = get_user_id(sid)
    if not user_id:
        return {"status": "error", "code": "AUTH_REQUIRED"}

    session_id_str = data.get("session_id")
    call_type_str = data.get("call_type", "audio")

    if not session_id_str:
        return {"status": "error", "code": "INVALID_DATA"}

    try:
        session_id = uuid.UUID(session_id_str)
        uid = uuid.UUID(user_id)
        call_type = CallType(call_type_str)
    except (ValueError, KeyError):
        return {"status": "error", "code": "INVALID_DATA"}

    async with AsyncSessionLocal() as db:
        if not await session_service.is_participant(db, session_id, uid):
            return {"status": "error", "code": "NOT_PARTICIPANT"}

        session = await session_service.get_session(db, session_id)
        participant_ids = [sp.user_id for sp in session.participants]

        # Build caller_info before commit (session objects expire after commit)
        caller_user = next((sp.user for sp in session.participants if sp.user_id == uid), None)
        caller_info = {
            "id": str(caller_user.id),
            "display_name": caller_user.display_name,
        } if caller_user else {"id": user_id, "display_name": "Unknown"}

        call = await call_service.create_call(db, session_id, uid, call_type, participant_ids)
        await db.commit()

    # Notify recipient via their personal user room (guaranteed joined at connect,
    # unlike session rooms which are only joined for pre-existing sessions).
    recipient_id = next(
        (str(pid) for pid in participant_ids if str(pid) != user_id), None
    )
    if recipient_id:
        await sio.emit(
            "call:incoming",
            {
                "call_id": str(call.id),
                "session_id": session_id_str,
                "call_type": call_type_str,
                "caller": caller_info,
            },
            room=f"user:{recipient_id}",
        )

    # Schedule missed-call timeout
    import asyncio
    task = asyncio.create_task(
        _on_call_timeout(str(call.id), session_id_str),
    )
    # Give task 30 seconds before it fires
    _timeout_tasks[str(call.id)] = task

    # Patch the task to wait 30s
    import asyncio as _asyncio

    async def _delayed():
        await _asyncio.sleep(30)
        await _on_call_timeout(str(call.id), session_id_str)

    task.cancel()
    _timeout_tasks[str(call.id)] = _asyncio.create_task(_delayed())

    return {"status": "ok", "call_id": str(call.id)}


@sio.event
async def call_accept(sid: str, data: dict):
    user_id = get_user_id(sid)
    if not user_id:
        return

    call_id_str = data.get("call_id")
    if not call_id_str:
        return

    # Cancel timeout
    task = _timeout_tasks.pop(call_id_str, None)
    if task:
        task.cancel()

    async with AsyncSessionLocal() as db:
        call = await call_service.get_call(db, uuid.UUID(call_id_str))
        if not call or call.status != CallStatus.ringing:
            return
        caller_id = str(call.initiated_by)
        await call_service.update_call_status(db, call, CallStatus.active)
        await db.commit()

    # Notify caller via personal room (same reliability fix as call:incoming)
    await sio.emit(
        "call:accepted",
        {"call_id": call_id_str},
        room=f"user:{caller_id}",
    )


@sio.event
async def call_decline(sid: str, data: dict):
    user_id = get_user_id(sid)
    if not user_id:
        return

    call_id_str = data.get("call_id")
    if not call_id_str:
        return

    task = _timeout_tasks.pop(call_id_str, None)
    if task:
        task.cancel()

    async with AsyncSessionLocal() as db:
        call = await call_service.get_call(db, uuid.UUID(call_id_str))
        if not call:
            return
        caller_id = str(call.initiated_by)
        await call_service.update_call_status(db, call, CallStatus.declined)
        await db.commit()

    await sio.emit("call:declined", {"call_id": call_id_str}, room=f"user:{caller_id}")


@sio.event
async def call_end(sid: str, data: dict):
    user_id = get_user_id(sid)
    if not user_id:
        return

    call_id_str = data.get("call_id")
    if not call_id_str:
        return

    task = _timeout_tasks.pop(call_id_str, None)
    if task:
        task.cancel()

    async with AsyncSessionLocal() as db:
        call = await call_service.get_call(db, uuid.UUID(call_id_str))
        if not call:
            return
        participant_user_ids = [str(cp.user_id) for cp in call.call_participants]
        await call_service.update_call_status(db, call, CallStatus.ended)
        await db.commit()

    # Notify all call participants via personal rooms
    for uid in participant_user_ids:
        await sio.emit(
            "call:ended",
            {"call_id": call_id_str, "reason": "ended_by_participant"},
            room=f"user:{uid}",
        )


@sio.event
async def participant_mute(sid: str, data: dict):
    user_id = get_user_id(sid)
    if not user_id:
        return

    call_id_str = data.get("call_id")
    muted = data.get("muted", False)

    if not call_id_str:
        return

    async with AsyncSessionLocal() as db:
        call = await call_service.get_call(db, uuid.UUID(call_id_str))
        if not call:
            return
        other_user_ids = [str(cp.user_id) for cp in call.call_participants if str(cp.user_id) != user_id]
        participant = await call_service.set_mute(db, uuid.UUID(call_id_str), uuid.UUID(user_id), muted)
        await db.commit()

    if participant:
        for uid in other_user_ids:
            await sio.emit(
                "participant:state",
                {"call_id": call_id_str, "user_id": user_id, "muted": muted},
                room=f"user:{uid}",
            )


@sio.event
async def participant_camera(sid: str, data: dict):
    user_id = get_user_id(sid)
    if not user_id:
        return

    call_id_str = data.get("call_id")
    camera_on = data.get("camera_on", True)

    if not call_id_str:
        return

    async with AsyncSessionLocal() as db:
        call = await call_service.get_call(db, uuid.UUID(call_id_str))
        if not call:
            return
        other_user_ids = [str(cp.user_id) for cp in call.call_participants if str(cp.user_id) != user_id]
        participant = await call_service.set_camera(
            db, uuid.UUID(call_id_str), uuid.UUID(user_id), camera_on
        )
        await db.commit()

    if participant:
        for uid in other_user_ids:
            await sio.emit(
                "participant:state",
                {"call_id": call_id_str, "user_id": user_id, "camera_on": camera_on},
                room=f"user:{uid}",
            )
