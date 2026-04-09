import socketio

# Async Socket.IO server with CORS configured
sio = socketio.AsyncServer(
    async_mode="asgi",
    cors_allowed_origins="*",
    logger=False,
    engineio_logger=False,
)

# sid → user_id mapping (in-memory; single process)
sid_to_user: dict[str, str] = {}
# user_id → set of sids (user may have multiple tabs)
user_to_sids: dict[str, set[str]] = {}


def register_user(sid: str, user_id: str) -> None:
    sid_to_user[sid] = user_id
    user_to_sids.setdefault(user_id, set()).add(sid)


def unregister_user(sid: str) -> str | None:
    user_id = sid_to_user.pop(sid, None)
    if user_id and user_id in user_to_sids:
        user_to_sids[user_id].discard(sid)
        if not user_to_sids[user_id]:
            del user_to_sids[user_id]
    return user_id


def get_user_id(sid: str) -> str | None:
    return sid_to_user.get(sid)


def is_user_online(user_id: str) -> bool:
    return bool(user_to_sids.get(user_id))
