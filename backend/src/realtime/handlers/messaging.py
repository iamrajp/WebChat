"""Socket.IO handlers for text chat messaging."""
import uuid
from datetime import datetime, timezone

from src.database import AsyncSessionLocal
from src.realtime.socket_manager import get_user_id, sio
from src.services import session_service


@sio.event
async def message_send(sid: str, data: dict):
    """
    Client emits: { session_id, content, client_message_id }
    Server acks:  { status, message_id, sent_at } or { status, code }
    """
    user_id = get_user_id(sid)
    if not user_id:
        return {"status": "error", "code": "AUTH_REQUIRED"}

    session_id_str = data.get("session_id")
    content = (data.get("content") or "").strip()
    client_message_id = data.get("client_message_id")

    if not session_id_str or not content:
        return {"status": "error", "code": "INVALID_DATA"}

    try:
        session_id = uuid.UUID(session_id_str)
        uid = uuid.UUID(user_id)
    except ValueError:
        return {"status": "error", "code": "INVALID_ID"}

    async with AsyncSessionLocal() as db:
        if not await session_service.is_participant(db, session_id, uid):
            return {"status": "error", "code": "NOT_PARTICIPANT"}

        message = await session_service.save_message(db, session_id, uid, content)
        await db.commit()
        await db.refresh(message)

        msg_out = {
            "id": str(message.id),
            "sender": {
                "id": str(message.sender.id),
                "username": message.sender.username,
                "display_name": message.sender.display_name,
            },
            "content": message.content,
            "sent_at": message.sent_at.isoformat(),
        }

        # Broadcast to all session participants (including sender's other tabs)
        await sio.emit("message:received", {"session_id": session_id_str, "message": msg_out},
                       room=f"session:{session_id_str}")

        # Mark delivered for participants who are currently in the room (excluding sender)
        await session_service.mark_delivered(db, message)
        if message.delivered_at:
            await db.commit()
            await sio.emit(
                "message:status",
                {
                    "session_id": session_id_str,
                    "message_id": str(message.id),
                    "status": "delivered",
                    "at": message.delivered_at.isoformat(),
                },
                room=f"user:{user_id}",
            )

    return {"status": "ok", "message_id": str(message.id), "sent_at": message.sent_at.isoformat()}


@sio.event
async def message_read(sid: str, data: dict):
    """
    Client emits: { session_id, last_read_message_id }
    Notifies the sender of those messages that they've been read.
    """
    user_id = get_user_id(sid)
    if not user_id:
        return

    session_id_str = data.get("session_id")
    last_msg_id_str = data.get("last_read_message_id")

    if not session_id_str or not last_msg_id_str:
        return

    try:
        session_id = uuid.UUID(session_id_str)
        last_msg_id = uuid.UUID(last_msg_id_str)
        uid = uuid.UUID(user_id)
    except ValueError:
        return

    async with AsyncSessionLocal() as db:
        updated_ids = await session_service.mark_read_up_to(db, session_id, uid, last_msg_id)
        await db.commit()

    now = datetime.now(timezone.utc).isoformat()
    for msg_id in updated_ids:
        await sio.emit(
            "message:status",
            {
                "session_id": session_id_str,
                "message_id": str(msg_id),
                "status": "read",
                "at": now,
            },
            room=f"session:{session_id_str}",
        )
