import os
import socketio
from pathlib import Path
from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException as StarletteHTTPException

from src.api import router as api_router
from src.api.errors import http_exception_handler, validation_exception_handler
from src.config import settings
from src.realtime.socket_manager import sio

# Import handlers to register Socket.IO event listeners
import src.realtime.handlers.connection  # noqa: F401
import src.realtime.handlers.messaging  # noqa: F401
import src.realtime.handlers.calls  # noqa: F401
import src.realtime.handlers.webrtc  # noqa: F401

app = FastAPI(title="WebChat API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.add_exception_handler(StarletteHTTPException, http_exception_handler)
app.add_exception_handler(RequestValidationError, validation_exception_handler)

app.include_router(api_router)


@app.get("/health")
async def health():
    return {"status": "ok"}


# Mount frontend static files if they exist
frontend_dist = Path(__file__).parent.parent.parent / "frontend" / "dist"
if frontend_dist.exists():
    app.mount("/", StaticFiles(directory=str(frontend_dist), html=True), name="frontend")


# Mount Socket.IO as an ASGI sub-app
socket_app = socketio.ASGIApp(sio, other_asgi_app=app)
