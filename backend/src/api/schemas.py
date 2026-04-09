"""Shared Pydantic schemas for request/response serialization."""
import uuid
from datetime import datetime

from pydantic import BaseModel, EmailStr, field_validator


# ── Auth ───────────────────────────────────────────────────────────────────────

class RegisterRequest(BaseModel):
    email: EmailStr
    username: str
    display_name: str
    password: str

    @field_validator("username")
    @classmethod
    def username_alphanumeric(cls, v: str) -> str:
        if not v.replace("_", "").isalnum():
            raise ValueError("Username must be alphanumeric (underscores allowed)")
        if len(v) < 3 or len(v) > 50:
            raise ValueError("Username must be 3-50 characters")
        return v

    @field_validator("password")
    @classmethod
    def password_length(cls, v: str) -> str:
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters")
        return v

    @field_validator("display_name")
    @classmethod
    def display_name_length(cls, v: str) -> str:
        if len(v.strip()) < 1 or len(v) > 100:
            raise ValueError("Display name must be 1-100 characters")
        return v.strip()


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str

    @field_validator("new_password")
    @classmethod
    def password_length(cls, v: str) -> str:
        if len(v) < 8:
            raise ValueError("New password must be at least 8 characters")
        return v


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int


# ── Users ──────────────────────────────────────────────────────────────────────

class UserPublic(BaseModel):
    id: uuid.UUID
    username: str
    display_name: str


class UserProfile(BaseModel):
    id: uuid.UUID
    email: str
    username: str
    display_name: str
    created_at: datetime
    last_seen_at: datetime | None = None


class UpdateProfileRequest(BaseModel):
    display_name: str | None = None

    @field_validator("display_name")
    @classmethod
    def display_name_length(cls, v: str | None) -> str | None:
        if v is not None and (len(v.strip()) < 1 or len(v) > 100):
            raise ValueError("Display name must be 1-100 characters")
        return v.strip() if v else v


# ── Sessions ───────────────────────────────────────────────────────────────────

class CreateSessionRequest(BaseModel):
    participant_id: uuid.UUID


class MessageOut(BaseModel):
    id: uuid.UUID
    sender: UserPublic
    content: str
    sent_at: datetime
    delivered_at: datetime | None = None
    read_at: datetime | None = None


class SessionOut(BaseModel):
    id: uuid.UUID
    participant: UserPublic
    last_message: MessageOut | None = None
    unread_count: int = 0
    created_at: datetime


class MessagesResponse(BaseModel):
    messages: list[MessageOut]
    has_more: bool
    next_cursor: uuid.UUID | None = None


# ── Calls ──────────────────────────────────────────────────────────────────────

class CallOut(BaseModel):
    id: uuid.UUID
    call_type: str
    status: str
    initiated_by: UserPublic
    created_at: datetime
    accepted_at: datetime | None = None
    ended_at: datetime | None = None
    duration_seconds: int | None = None
