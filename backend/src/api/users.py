from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from src.api.deps import get_current_user
from src.api.schemas import UpdateProfileRequest, UserProfile, UserPublic
from src.database import get_db
from src.models.user import User
from src.services import user_service

router = APIRouter()


@router.get("/me", response_model=UserProfile)
async def get_me(current_user: User = Depends(get_current_user)):
    return UserProfile(
        id=current_user.id,
        email=current_user.email,
        username=current_user.username,
        display_name=current_user.display_name,
        created_at=current_user.created_at,
        last_seen_at=current_user.last_seen_at,
    )


@router.patch("/me", response_model=UserProfile)
async def update_me(
    body: UpdateProfileRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if body.display_name:
        current_user = await user_service.update_display_name(db, current_user, body.display_name)
    return UserProfile(
        id=current_user.id,
        email=current_user.email,
        username=current_user.username,
        display_name=current_user.display_name,
        created_at=current_user.created_at,
        last_seen_at=current_user.last_seen_at,
    )


@router.get("/{username}", response_model=UserPublic)
async def get_user_by_username(
    username: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_user),
):
    user = await user_service.get_by_username(db, username)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    return UserPublic(id=user.id, username=user.username, display_name=user.display_name)
