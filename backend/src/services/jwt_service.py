from datetime import datetime, timedelta, timezone

from jose import JWTError, jwt

from src.config import settings

ALGORITHM = "HS256"


def create_access_token(user_id: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=settings.access_token_expire_minutes)
    return jwt.encode(
        {"sub": user_id, "exp": expire, "type": "access"},
        settings.secret_key,
        algorithm=ALGORITHM,
    )


def create_refresh_token(user_id: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(days=settings.refresh_token_expire_days)
    return jwt.encode(
        {"sub": user_id, "exp": expire, "type": "refresh"},
        settings.secret_key,
        algorithm=ALGORITHM,
    )


def decode_token(token: str, token_type: str = "access") -> str:
    """Decode and validate a JWT. Returns user_id (sub) or raises JWTError."""
    try:
        payload = jwt.decode(token, settings.secret_key, algorithms=[ALGORITHM])
    except JWTError:
        raise JWTError("Invalid token")
    if payload.get("type") != token_type:
        raise JWTError(f"Expected {token_type} token")
    user_id: str | None = payload.get("sub")
    if not user_id:
        raise JWTError("Token missing subject")
    return user_id
