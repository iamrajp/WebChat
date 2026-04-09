# Research: WebChat Server

**Branch**: `001-webchat-server` | **Date**: 2026-04-07  
**Phase**: 0 — Resolves all NEEDS CLARIFICATION items and key technology decisions

---

## Decision 1: Backend Framework

**Decision**: FastAPI (Python 3.11+)  
**Rationale**: FastAPI is async-native, has first-class WebSocket support, automatic OpenAPI documentation, and strong typing via Pydantic. It is the leading Python framework for high-concurrency I/O-bound workloads like real-time chat.  
**Alternatives considered**:
- Django Channels: More complex setup; heavier; better for Django-native projects.
- aiohttp: Lower-level; more boilerplate; less ecosystem.
- Flask + gevent: Not async-native; requires workarounds for WebSocket.

---

## Decision 2: Real-Time Messaging (Text Chat)

**Decision**: python-socketio with FastAPI integration (ASGI app composition)  
**Rationale**: Socket.IO provides rooms, namespaces, auto-reconnect on disconnect, and acknowledgement callbacks out of the box. These map directly to chat session semantics (rooms) and reliability requirements (delivery confirmation). It handles the reconnect edge case (constitution §III: sessions persist across reloads) natively.  
**Alternatives considered**:
- FastAPI native WebSocket: Works but requires manual implementation of rooms, reconnect, and delivery tracking.
- django-channels: Not applicable (not using Django).

---

## Decision 3: Audio & Video (WebRTC Architecture)

**Decision**: Signaling-only server — Python backend handles SDP/ICE signaling via Socket.IO; browser-to-browser WebRTC peer connections carry the actual media  
**Rationale**: Media processing in Python (e.g., via aiortc) is complex and CPU-intensive. Browser-native WebRTC is mature, handles codec negotiation, adaptive bitrate, and hardware acceleration automatically. The Python server only needs to relay offer/answer/ICE messages — it never touches media bytes.  
**TURN server**: For production NAT traversal, a TURN server is required (e.g., coturn). For development, public STUN servers (stun.l.google.com:19302) suffice. TURN setup is a deployment concern, not a code concern.  
**Alternatives considered**:
- mediasoup / Janus (SFU): Overkill for 1-on-1; adds significant infrastructure complexity.
- aiortc: Python handles media — adds CPU load, complexity, and no benefit for 1-on-1 browser-to-browser calls.

---

## Decision 4: Authentication

**Decision**: JWT (JSON Web Tokens) with access token + refresh token pattern  
**Rationale**: JWT is stateless, works naturally with React SPA (no server-side sessions to maintain), and integrates cleanly with FastAPI's dependency injection for route protection. Refresh tokens allow long-lived sessions (constitution §III: sessions persist across reloads) without storing state server-side.  
**Token storage**: Access token in memory (React state); refresh token in an HttpOnly cookie. This balances usability and XSS resistance.  
**Alternatives considered**:
- Server-side sessions (Redis): Requires additional infrastructure; more complex horizontal scaling.
- OAuth2 (third-party): Adds external dependency; not warranted for this scope.

---

## Decision 5: Database

**Decision**: PostgreSQL with SQLAlchemy (async) via asyncpg driver  
**Rationale**: PostgreSQL is battle-tested for relational data with strong JSON support. SQLAlchemy's async mode integrates naturally with FastAPI's async request handlers. Message history, user accounts, and call records all have relational structure that benefits from SQL.  
**Alternatives considered**:
- MongoDB: Flexible schema, but messages and users are well-structured — SQL is more appropriate.
- SQLite: Not suitable for concurrent async access or production deployments.

---

## Decision 6: Frontend Stack

**Decision**: React 18 with TypeScript, Vite (build tool), Tailwind CSS (styling)  
**Rationale**: React is specified by the user. TypeScript adds type safety for WebSocket event payloads and WebRTC signaling messages (complex, error-prone without types). Vite is fast and modern; Tailwind provides rapid UI composition without custom CSS overhead.  
**State management**: React Context + useReducer for simple cases; Zustand for shared real-time state (call status, active session). Avoids Redux overhead for this scale.  
**Alternatives considered**:
- Next.js: SSR not needed for a real-time SPA; adds complexity without benefit here.
- Plain JavaScript: TypeScript is strongly preferred for WebRTC signaling message types.

---

## Decision 7: User Identity (FR-016 Resolution)

**Decision**: Full account registration with email address and password  
**Rationale**: Specified directly by the user. Users create an account with email/password, log in to receive a JWT, and are identified across sessions. Password reset via email is in scope for user management.  
**Password security**: Passwords hashed with bcrypt (argon2 preferred; bcrypt is universally available and well-understood).

---

## Decision 8: Deployment Target

**Decision**: Single Linux server for v1 (backend + frontend served via nginx reverse proxy)  
**Rationale**: Simplest deployment that meets v1 requirements. Backend runs behind nginx; frontend is a static build served by nginx. HTTPS/WSS enforced at nginx.  
**Assumptions**: Docker Compose for local development; bare server or VPS for production.

---

## All NEEDS CLARIFICATION Items — Resolved

| Item | Resolution |
|------|------------|
| FR-016: Authentication method | Full email/password registration with JWT. User provided this input explicitly. |
