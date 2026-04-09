"""Socket.IO handlers for WebRTC SDP and ICE signaling relay."""
import uuid

from src.database import AsyncSessionLocal
from src.realtime.socket_manager import get_user_id, sio
from src.services import call_service


async def _get_other_participant_id(call_id: uuid.UUID, current_user_id: str) -> str | None:
    """Return the other participant's user_id string for a given call."""
    async with AsyncSessionLocal() as db:
        call = await call_service.get_call(db, call_id)
        if not call:
            return None
        for cp in call.call_participants:
            if str(cp.user_id) != current_user_id:
                return str(cp.user_id)
    return None


@sio.event
async def call_offer(sid: str, data: dict):
    """Relay SDP offer to the other call participant via their personal room."""
    user_id = get_user_id(sid)
    if not user_id:
        return

    call_id_str = data.get("call_id")
    sdp = data.get("sdp")
    if not call_id_str or not sdp:
        return

    other_id = await _get_other_participant_id(uuid.UUID(call_id_str), user_id)
    if other_id:
        await sio.emit("call:offer", {"call_id": call_id_str, "sdp": sdp}, room=f"user:{other_id}")


@sio.event
async def call_answer(sid: str, data: dict):
    """Relay SDP answer to the other call participant via their personal room."""
    user_id = get_user_id(sid)
    if not user_id:
        return

    call_id_str = data.get("call_id")
    sdp = data.get("sdp")
    if not call_id_str or not sdp:
        return

    other_id = await _get_other_participant_id(uuid.UUID(call_id_str), user_id)
    if other_id:
        await sio.emit("call:answer", {"call_id": call_id_str, "sdp": sdp}, room=f"user:{other_id}")


@sio.event
async def call_ice_candidate(sid: str, data: dict):
    """Relay ICE candidate to the other call participant via their personal room."""
    user_id = get_user_id(sid)
    if not user_id:
        return

    call_id_str = data.get("call_id")
    candidate = data.get("candidate")
    if not call_id_str or not candidate:
        return

    other_id = await _get_other_participant_id(uuid.UUID(call_id_str), user_id)
    if other_id:
        await sio.emit(
            "call:ice-candidate",
            {"call_id": call_id_str, "candidate": candidate},
            room=f"user:{other_id}",
        )
