"""Socket.IO connection lifecycle handlers."""
import uuid

from jose import JWTError

from src.database import AsyncSessionLocal
from src.realtime.socket_manager import get_user_id, is_user_online, register_user, sio, unregister_user
from src.services import jwt_service, session_service, user_service

# call_id → asyncio.Task (for missed call timeouts)
_pending_timeouts: dict[str, object] = {}


@sio.event
async def connect(sid: str, environ: dict, auth: dict | None = None):
    token = (auth or {}).get("token")
    if not token:
        return False  # Reject connection

    try:
        user_id = jwt_service.decode_token(token, "access")
    except JWTError:
        return False

    async with AsyncSessionLocal() as db:
        user = await user_service.get_by_id(db, uuid.UUID(user_id))
        if not user or not user.is_active:
            return False

        register_user(sid, user_id)
        await sio.enter_room(sid, f"user:{user_id}")

        # Join all session rooms
        sessions = await session_service.get_user_sessions(db, uuid.UUID(user_id))
        session_ids = [str(s.id) for s in sessions]
        for session_id in session_ids:
            await sio.enter_room(sid, f"session:{session_id}")

        await user_service.update_last_seen(db, user)
        await db.commit()

    await sio.emit("connected", {"user_id": user_id, "active_sessions": session_ids}, to=sid)

    # Notify session partners that user is online
    for session_id in session_ids:
        await sio.emit(
            "user:online", {"user_id": user_id}, room=f"session:{session_id}", skip_sid=sid
        )


@sio.event
async def disconnect(sid: str):
    user_id = unregister_user(sid)
    if not user_id:
        return

    if not is_user_online(user_id):
        # Notify session partners this user went offline
        async with AsyncSessionLocal() as db:
            sessions = await session_service.get_user_sessions(db, uuid.UUID(user_id))
            for s in sessions:
                await sio.emit(
                    "user:offline",
                    {"user_id": user_id},
                    room=f"session:{str(s.id)}",
                )

            # End any active calls involving this user
            from src.realtime.handlers.calls import _end_call_for_disconnect
            await _end_call_for_disconnect(db, user_id)
            await db.commit()
