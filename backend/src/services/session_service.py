import uuid
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.models.message import Message
from src.models.session import ChatSession, SessionParticipant


async def get_or_create_session(
    db: AsyncSession, user_id: uuid.UUID, participant_id: uuid.UUID
) -> tuple[ChatSession, bool]:
    """Returns (session, created). Finds existing 1-on-1 session or creates a new one."""
    # Find sessions where both users are participants
    user_sessions = (
        await db.execute(
            select(SessionParticipant.session_id).where(
                SessionParticipant.user_id == user_id
            )
        )
    ).scalars().all()

    if user_sessions:
        result = await db.execute(
            select(SessionParticipant.session_id).where(
                SessionParticipant.session_id.in_(user_sessions),
                SessionParticipant.user_id == participant_id,
            )
        )
        existing_session_id = result.scalar_one_or_none()
        if existing_session_id:
            session = await db.get(ChatSession, existing_session_id)
            return session, False

    session = ChatSession()
    db.add(session)
    await db.flush()

    now = datetime.now(timezone.utc)
    db.add(SessionParticipant(session_id=session.id, user_id=user_id, joined_at=now))
    db.add(SessionParticipant(session_id=session.id, user_id=participant_id, joined_at=now))
    await db.flush()
    return session, True


async def get_user_sessions(db: AsyncSession, user_id: uuid.UUID) -> list[ChatSession]:
    result = await db.execute(
        select(ChatSession)
        .join(SessionParticipant, SessionParticipant.session_id == ChatSession.id)
        .where(SessionParticipant.user_id == user_id)
        .order_by(ChatSession.last_message_at.desc().nullslast())
    )
    return list(result.scalars().all())


async def get_session(db: AsyncSession, session_id: uuid.UUID) -> ChatSession | None:
    return await db.get(ChatSession, session_id)


async def is_participant(
    db: AsyncSession, session_id: uuid.UUID, user_id: uuid.UUID
) -> bool:
    result = await db.execute(
        select(SessionParticipant).where(
            SessionParticipant.session_id == session_id,
            SessionParticipant.user_id == user_id,
        )
    )
    return result.scalar_one_or_none() is not None


async def get_messages(
    db: AsyncSession,
    session_id: uuid.UUID,
    limit: int = 50,
    before: uuid.UUID | None = None,
) -> list[Message]:
    query = (
        select(Message)
        .where(Message.session_id == session_id)
        .order_by(Message.sent_at.desc())
        .limit(limit + 1)
    )
    if before:
        cursor_msg = await db.get(Message, before)
        if cursor_msg:
            query = query.where(Message.sent_at < cursor_msg.sent_at)

    result = await db.execute(query)
    messages = list(result.scalars().all())
    return messages


async def save_message(
    db: AsyncSession,
    session_id: uuid.UUID,
    sender_id: uuid.UUID,
    content: str,
) -> Message:
    message = Message(
        session_id=session_id,
        sender_id=sender_id,
        content=content.strip(),
        sent_at=datetime.now(timezone.utc),
    )
    db.add(message)

    session = await db.get(ChatSession, session_id)
    if session:
        session.last_message_at = message.sent_at

    await db.flush()
    return message


async def mark_delivered(db: AsyncSession, message: Message) -> None:
    if not message.delivered_at:
        message.delivered_at = datetime.now(timezone.utc)
        await db.flush()


async def mark_read_up_to(
    db: AsyncSession, session_id: uuid.UUID, user_id: uuid.UUID, last_message_id: uuid.UUID
) -> list[uuid.UUID]:
    """Marks unread messages as read up to last_message_id. Returns list of updated message IDs."""
    result = await db.execute(
        select(Message).where(
            Message.session_id == session_id,
            Message.sender_id != user_id,
            Message.read_at.is_(None),
        )
    )
    messages = result.scalars().all()
    now = datetime.now(timezone.utc)
    updated = []
    for msg in messages:
        msg.read_at = now
        updated.append(msg.id)
    if updated:
        await db.flush()
    return updated
