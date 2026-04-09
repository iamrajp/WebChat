import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from src.api.deps import get_current_user
from src.api.schemas import CallOut, UserPublic
from src.config import settings
from src.database import get_db
from src.models.user import User
from src.services import call_service, session_service

router = APIRouter()


@router.get("/sessions/{session_id}/calls/{call_id}", response_model=CallOut)
async def get_call(
    session_id: uuid.UUID,
    call_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not await session_service.is_participant(db, session_id, current_user.id):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not a participant")

    call = await call_service.get_call(db, call_id)
    if not call or call.session_id != session_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Call not found")

    duration = None
    if call.accepted_at and call.ended_at:
        duration = int((call.ended_at - call.accepted_at).total_seconds())

    return CallOut(
        id=call.id,
        call_type=call.call_type.value,
        status=call.status.value,
        initiated_by=UserPublic(
            id=call.initiator.id,
            username=call.initiator.username,
            display_name=call.initiator.display_name,
        ),
        created_at=call.created_at,
        accepted_at=call.accepted_at,
        ended_at=call.ended_at,
        duration_seconds=duration,
    )


@router.get("/calls/ice-servers")
async def get_ice_servers(_: User = Depends(get_current_user)):
    """Return STUN/TURN ICE server configuration for WebRTC."""
    servers = [{"urls": "stun:stun.l.google.com:19302"}]
    if settings.turn_urls:
        servers.append({
            "urls": settings.turn_urls,
            "username": settings.turn_username,
            "credential": settings.turn_credential,
        })
    return {"ice_servers": servers}
