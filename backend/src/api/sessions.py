import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from src.api.deps import get_current_user
from src.api.schemas import (
    CreateSessionRequest,
    MessageOut,
    MessagesResponse,
    SessionOut,
    UserPublic,
)
from src.database import get_db
from src.models.user import User
from src.services import session_service, user_service

router = APIRouter()


def _other_participant(session, current_user_id: uuid.UUID) -> UserPublic | None:
    for sp in session.participants:
        if sp.user_id != current_user_id:
            return UserPublic(
                id=sp.user.id,
                username=sp.user.username,
                display_name=sp.user.display_name,
            )
    return None


@router.get("", response_model=list[SessionOut])
async def list_sessions(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    sessions = await session_service.get_user_sessions(db, current_user.id)
    result = []
    for s in sessions:
        other = _other_participant(s, current_user.id)
        if other:
            result.append(
                SessionOut(
                    id=s.id,
                    participant=other,
                    created_at=s.created_at,
                )
            )
    return result


@router.post("", response_model=SessionOut, status_code=status.HTTP_201_CREATED)
async def create_session(
    body: CreateSessionRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if body.participant_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot create session with yourself",
        )
    participant = await user_service.get_by_id(db, body.participant_id)
    if not participant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Participant not found"
        )

    session, _ = await session_service.get_or_create_session(db, current_user.id, body.participant_id)
    return SessionOut(
        id=session.id,
        participant=UserPublic(
            id=participant.id,
            username=participant.username,
            display_name=participant.display_name,
        ),
        created_at=session.created_at,
    )


@router.get("/{session_id}/messages", response_model=MessagesResponse)
async def get_messages(
    session_id: uuid.UUID,
    limit: int = Query(default=50, le=200),
    before: uuid.UUID | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    session = await session_service.get_session(db, session_id)
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Session not found")

    if not await session_service.is_participant(db, session_id, current_user.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not a participant")

    messages = await session_service.get_messages(db, session_id, limit + 1, before)
    has_more = len(messages) > limit
    messages = messages[:limit]
    messages.reverse()  # return chronological order

    next_cursor = messages[0].id if has_more and messages else None

    return MessagesResponse(
        messages=[
            MessageOut(
                id=m.id,
                sender=UserPublic(
                    id=m.sender.id,
                    username=m.sender.username,
                    display_name=m.sender.display_name,
                ),
                content=m.content,
                sent_at=m.sent_at,
                delivered_at=m.delivered_at,
                read_at=m.read_at,
            )
            for m in messages
        ],
        has_more=has_more,
        next_cursor=next_cursor,
    )
