import asyncio
import uuid
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.models.call import Call, CallParticipant, CallStatus, CallType


async def create_call(
    db: AsyncSession,
    session_id: uuid.UUID,
    initiated_by: uuid.UUID,
    call_type: CallType,
    participant_ids: list[uuid.UUID],
) -> Call:
    call = Call(
        session_id=session_id,
        initiated_by=initiated_by,
        call_type=call_type,
        status=CallStatus.ringing,
    )
    db.add(call)
    await db.flush()

    for user_id in participant_ids:
        db.add(CallParticipant(call_id=call.id, user_id=user_id))
    await db.flush()
    return call


async def get_call(db: AsyncSession, call_id: uuid.UUID) -> Call | None:
    return await db.get(Call, call_id)


async def update_call_status(
    db: AsyncSession, call: Call, status: CallStatus
) -> Call:
    call.status = status
    now = datetime.now(timezone.utc)
    if status == CallStatus.active:
        call.accepted_at = now
    elif status in (CallStatus.ended, CallStatus.declined, CallStatus.missed):
        call.ended_at = now
    await db.flush()
    return call


async def get_participant(
    db: AsyncSession, call_id: uuid.UUID, user_id: uuid.UUID
) -> CallParticipant | None:
    result = await db.execute(
        select(CallParticipant).where(
            CallParticipant.call_id == call_id,
            CallParticipant.user_id == user_id,
        )
    )
    return result.scalar_one_or_none()


async def set_mute(
    db: AsyncSession, call_id: uuid.UUID, user_id: uuid.UUID, muted: bool
) -> CallParticipant | None:
    participant = await get_participant(db, call_id, user_id)
    if participant:
        participant.is_muted = muted
        await db.flush()
    return participant


async def set_camera(
    db: AsyncSession, call_id: uuid.UUID, user_id: uuid.UUID, camera_on: bool
) -> CallParticipant | None:
    participant = await get_participant(db, call_id, user_id)
    if participant:
        participant.camera_on = camera_on
        await db.flush()
    return participant


def schedule_missed_timeout(
    call_id: uuid.UUID,
    timeout_seconds: int = 30,
    on_timeout_callback=None,
) -> asyncio.Task:
    """Schedule a task to mark call as missed after timeout_seconds."""

    async def _timeout():
        await asyncio.sleep(timeout_seconds)
        if on_timeout_callback:
            await on_timeout_callback(call_id)

    return asyncio.create_task(_timeout())
