# Tasks: WebChat Server with Text, Audio, and Video Communication

**Input**: Design documents from `/specs/001-webchat-server/`  
**Prerequisites**: plan.md ✓ | spec.md ✓ | research.md ✓ | data-model.md ✓ | contracts/ ✓ | quickstart.md ✓

**Stack**: Python 3.11 + FastAPI + python-socketio + SQLAlchemy/PostgreSQL (backend) · React 18 + TypeScript + Vite (frontend)

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no shared dependencies)
- **[Story]**: Which user story this task belongs to (US1, US2, US3)
- All file paths are absolute from repository root

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and directory structure

- [x] T001 Create backend directory structure: `backend/src/{models,services,api,realtime/handlers}` and `backend/tests/{unit,integration}`
- [x] T002 Create frontend directory structure: `frontend/src/{components,pages,services,store}` and `frontend/tests`
- [x] T003 [P] Initialize Python backend: create `backend/pyproject.toml` and `backend/requirements.txt` with FastAPI, uvicorn, python-socketio, sqlalchemy[asyncio], asyncpg, alembic, python-jose[cryptography], passlib[bcrypt], pydantic-settings
- [x] T004 [P] Initialize React frontend: scaffold Vite + React + TypeScript project in `frontend/`, install tailwindcss, socket.io-client, zustand, react-router-dom, axios
- [x] T005 [P] Create `backend/.env.example` with DATABASE_URL, SECRET_KEY, ACCESS_TOKEN_EXPIRE_MINUTES, REFRESH_TOKEN_EXPIRE_DAYS, CORS_ORIGINS, TURN_URLS, TURN_USERNAME, TURN_CREDENTIAL
- [x] T006 [P] Create `frontend/.env.example` with VITE_API_BASE_URL and VITE_WS_URL; configure Tailwind CSS in `frontend/tailwind.config.ts` and `frontend/src/index.css`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before ANY user story can be implemented

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [x] T007 Configure async SQLAlchemy engine, session factory, and `get_db` dependency in `backend/src/database.py` using DATABASE_URL from environment
- [x] T008 Initialize Alembic: create `backend/alembic.ini` and `backend/alembic/env.py` configured for async SQLAlchemy with auto-import of all models
- [x] T009 [P] Create SQLAlchemy declarative base with UUID primary key mixin and timestamp mixin (created_at, updated_at) in `backend/src/models/base.py`
- [x] T010 [P] Create FastAPI application with CORS middleware, health check endpoint (`GET /health`), and include all API routers in `backend/src/main.py`
- [x] T011 Configure python-socketio AsyncServer and mount as ASGI sub-application on FastAPI in `backend/src/main.py` and `backend/src/realtime/socket_manager.py`
- [x] T012 [P] Create global error response format and exception handlers (validation errors, 404, 403, 500) in `backend/src/api/errors.py`
- [x] T013 [P] Create JWT utility functions: `create_access_token`, `create_refresh_token`, `verify_token`, `decode_token` in `backend/src/services/jwt_service.py`
- [x] T014 [P] Set up Zustand store entry point and React Router with placeholder routes (Login, Register, Chat) in `frontend/src/App.tsx` and `frontend/src/store/index.ts`

**Checkpoint**: Foundation ready — user story implementation can now begin

---

## Phase 3: User Story 1 — Real-Time Text Chat (Priority: P1) 🎯 MVP

**Goal**: Two authenticated users can register, log in, find each other, and exchange text messages in real time with persistent history.

**Independent Test**: Open two browser sessions, register two users, start a chat session, send messages back and forth. Messages appear in real time and persist on page reload. No audio/video features needed.

### Backend — Models & Migrations

- [x] T015 [P] [US1] Create `User` SQLAlchemy model (id, email, username, display_name, password_hash, is_active, created_at, last_seen_at) in `backend/src/models/user.py`
- [x] T016 [P] [US1] Create `ChatSession` and `SessionParticipant` SQLAlchemy models with relationship to User in `backend/src/models/session.py`
- [x] T017 [P] [US1] Create `Message` SQLAlchemy model (id, session_id, sender_id, content, sent_at, delivered_at, read_at) in `backend/src/models/message.py`
- [x] T018 [US1] Generate Alembic migration for User, ChatSession, SessionParticipant, and Message tables in `backend/alembic/versions/001_initial_schema.py` (depends on T015, T016, T017)

### Backend — Services & API

- [x] T019 [US1] Implement `UserService` (create_user, get_by_email, get_by_username, update_last_seen) in `backend/src/services/user_service.py` (depends on T015)
- [x] T020 [US1] Implement auth endpoints: `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `POST /auth/refresh`, `POST /auth/change-password` in `backend/src/api/auth.py` per `contracts/rest-api.md` (depends on T013, T019)
- [x] T021 [US1] Implement `get_current_user` FastAPI dependency using Bearer token in `backend/src/api/deps.py` (depends on T013, T015)
- [x] T022 [US1] Implement user endpoints: `GET /users/me`, `PATCH /users/me`, `GET /users/{username}` in `backend/src/api/users.py` per `contracts/rest-api.md` (depends on T021)
- [x] T023 [US1] Implement `SessionService` (create_or_get_session, get_user_sessions, get_messages_paginated, mark_messages_delivered) in `backend/src/services/session_service.py` (depends on T016, T017)
- [x] T024 [US1] Implement session endpoints: `GET /sessions`, `POST /sessions`, `GET /sessions/{session_id}/messages` in `backend/src/api/sessions.py` per `contracts/rest-api.md` (depends on T023, T021)

### Backend — Real-Time Messaging

- [x] T025 [US1] Implement Socket.IO connection handler: authenticate via token in handshake auth, join user to personal room, emit `connected` event in `backend/src/realtime/handlers/connection.py` (depends on T021, T011)
- [x] T026 [US1] Implement `message:send` handler: validate sender is session participant, persist message, emit `message:received` to session room in `backend/src/realtime/handlers/messaging.py` (depends on T023, T025)
- [x] T027 [US1] Implement `message:read` handler: update `read_at` on messages, emit `message:status` to sender in `backend/src/realtime/handlers/messaging.py` (depends on T026)

### Frontend — Auth & Routing

- [x] T028 [P] [US1] Create HTTP API service module with axios instance, auth token injection via interceptor, and auto-refresh on 401 in `frontend/src/services/api.ts`
- [x] T029 [P] [US1] Create Socket.IO client service: connect with JWT auth, expose `on`/`emit`/`off` wrappers, handle reconnection in `frontend/src/services/socket.ts`
- [x] T030 [P] [US1] Create `RegisterPage` component with email, username, display name, password fields and form validation in `frontend/src/pages/RegisterPage.tsx`
- [x] T031 [P] [US1] Create `LoginPage` component with email/password form; store access token in Zustand on success in `frontend/src/pages/LoginPage.tsx`
- [x] T032 [US1] Create auth Zustand store: user state, access token, login/logout/register actions, and token refresh scheduling in `frontend/src/store/authStore.ts` (depends on T028)
- [x] T033 [US1] Create `ProtectedRoute` component and configure React Router routes (/, /login, /register, /chat) in `frontend/src/App.tsx` (depends on T032)

### Frontend — Chat UI

- [x] T034 [P] [US1] Create `SessionList` component: list sessions with other user's display name, last message preview, unread badge in `frontend/src/components/SessionList.tsx`
- [x] T035 [P] [US1] Create `MessageList` component: chronological messages with sender name, timestamp, delivery/read indicators, and scroll-to-bottom on new message in `frontend/src/components/MessageList.tsx`
- [x] T036 [P] [US1] Create `MessageInput` component: textarea with send on Enter (Shift+Enter for newline), disabled state during send, and retry button on failure in `frontend/src/components/MessageInput.tsx`
- [x] T037 [P] [US1] Create `UserSearch` component: debounced username lookup via `GET /users/{username}`, start session button in `frontend/src/components/UserSearch.tsx`
- [x] T038 [US1] Create `ChatPage`: integrate SessionList, UserSearch, MessageList, MessageInput; subscribe to `message:received` and `message:status` Socket.IO events; emit `message:read` when conversation is focused in `frontend/src/pages/ChatPage.tsx` (depends on T034, T035, T036, T037, T029, T032)

**Checkpoint**: User Story 1 complete — register, login, find users, real-time text chat with persistence all work independently

---

## Phase 4: User Story 2 — Audio Call (Priority: P2)

**Goal**: Users can initiate and receive audio-only calls from within a chat session, with mute/unmute and clean call end flows.

**Independent Test**: With two logged-in users in a chat session, user A clicks "Audio Call". User B sees an incoming call notification, accepts, and both can hear each other. Mute button silences outgoing audio. End call clears all state. Text chat is unaffected throughout.

### Backend — Call Models & Services

- [x] T039 [P] [US2] Create `Call` and `CallParticipant` SQLAlchemy models with status enum (ringing, active, declined, ended, missed) in `backend/src/models/call.py`
- [x] T040 [US2] Generate Alembic migration for Call and CallParticipant tables in `backend/alembic/versions/002_add_calls.py` (depends on T039)
- [x] T041 [US2] Implement `CallService` (create_call, update_call_status, get_call, get_call_participants, set_missed_after_timeout) in `backend/src/services/call_service.py` (depends on T039)
- [x] T042 [US2] Implement call REST endpoint: `GET /sessions/{session_id}/calls/{call_id}` in `backend/src/api/calls.py` per `contracts/rest-api.md` (depends on T041, T021)

### Backend — Call Signaling

- [x] T043 [US2] Implement `call:initiate` handler: create Call record (status=ringing), emit `call:incoming` to recipient's room in `backend/src/realtime/handlers/calls.py` (depends on T041, T025)
- [x] T044 [US2] Implement `call:accept` handler: update Call status to active, notify caller; implement `call:decline` handler: update status to declined, emit `call:declined` to caller in `backend/src/realtime/handlers/calls.py` (depends on T043)
- [x] T045 [US2] Implement `call:end` handler: update status to ended, emit `call:ended` to both participants, clean up participant records in `backend/src/realtime/handlers/calls.py` (depends on T044)
- [x] T046 [US2] Implement call timeout: schedule asyncio task on `call:initiate` to set status=missed and emit `call:ended` if no response within 30 seconds in `backend/src/services/call_service.py` (depends on T041, T045)
- [x] T047 [US2] Implement `participant:mute` handler: update `CallParticipant.is_muted`, emit `participant:state` to other participant in `backend/src/realtime/handlers/calls.py` (depends on T043)

### Frontend — Audio Call UI

- [x] T048 [P] [US2] Create call Zustand store: call state machine (idle → ringing_in → ringing_out → active → ended), call_id, call_type, participant info in `frontend/src/store/callStore.ts`
- [x] T049 [P] [US2] Create `IncomingCallModal` component: displays caller name, call type, Accept and Decline buttons in `frontend/src/components/IncomingCallModal.tsx`
- [x] T050 [P] [US2] Create `AudioCallUI` component: active call overlay with participant name, duration timer, mute toggle button, end call button in `frontend/src/components/AudioCallUI.tsx`
- [x] T051 [US2] Wire call Socket.IO events (`call:incoming`, `call:declined`, `call:ended`, `participant:state`) into call store in `frontend/src/services/socket.ts` (depends on T048, T029)
- [x] T052 [US2] Implement initiate-call and end-call actions in call store: emit `call:initiate`/`call:accept`/`call:decline`/`call:end` via Socket.IO service in `frontend/src/store/callStore.ts` (depends on T048, T051)
- [x] T053 [US2] Add "Audio Call" button to chat UI; integrate `IncomingCallModal` and `AudioCallUI` into `ChatPage` rendering based on call store state in `frontend/src/pages/ChatPage.tsx` (depends on T049, T050, T052, T038)

**Checkpoint**: User Story 2 complete — audio calls work end-to-end; text chat remains unaffected

---

## Phase 5: User Story 3 — Video Call (Priority: P3)

**Goal**: Users can initiate video calls with live two-way video and audio. Camera can be toggled without dropping the call. If video is unavailable, the call falls back to audio-only.

**Independent Test**: With two users in a chat session and webcams available, user A initiates a video call. Both see each other's live video. Toggling camera removes that participant's video tile while audio continues. Ending the call stops camera and microphone completely. If camera is denied, call continues as audio-only.

### Backend — WebRTC Signaling

- [x] T054 [US3] Implement WebRTC SDP relay: `call:offer` and `call:answer` handlers that relay SDP payloads to the other call participant's room in `backend/src/realtime/handlers/webrtc.py` (depends on T043)
- [x] T055 [US3] Implement `call:ice-candidate` relay handler: forward ICE candidate to the other participant's room in `backend/src/realtime/handlers/webrtc.py` (depends on T054)
- [x] T056 [US3] Implement `participant:camera` handler: update `CallParticipant.camera_on`, emit `participant:state` to other participant in `backend/src/realtime/handlers/calls.py` (depends on T047)
- [x] T057 [US3] Add TURN server configuration endpoint: `GET /api/v1/calls/ice-servers` returning STUN/TURN URLs from environment variables in `backend/src/api/calls.py` (depends on T042)

### Frontend — WebRTC & Video UI

- [x] T058 [P] [US3] Create WebRTC service module: `createPeerConnection` (with STUN/TURN config), `getUserMedia`, `addTracksToConnection`, `handleOffer`, `handleAnswer`, `handleIceCandidate`, `closeConnection` in `frontend/src/services/webrtc.ts`
- [x] T059 [P] [US3] Create `VideoCallUI` component: local video tile (bottom-right), remote video tile (full screen), camera toggle button, mute button, end call button in `frontend/src/components/VideoCallUI.tsx`
- [x] T060 [US3] Extend call store to manage WebRTC peer connection lifecycle: on accept → create offer → send via Socket.IO; handle incoming offer → create answer; handle ICE candidates in `frontend/src/store/callStore.ts` (depends on T058, T052)
- [x] T061 [US3] Implement video→audio graceful fallback in WebRTC service: if `getUserMedia` fails for video, retry with audio-only and notify call store to update call type in `frontend/src/services/webrtc.ts` (depends on T058)
- [x] T062 [US3] Wire WebRTC Socket.IO events (`call:offer`, `call:answer`, `call:ice-candidate`, `participant:state`) into call store and WebRTC service in `frontend/src/services/socket.ts` (depends on T060, T029)
- [x] T063 [US3] Implement media cleanup on call end: stop all local MediaStreamTracks and close RTCPeerConnection in `frontend/src/services/webrtc.ts` (depends on T058)
- [x] T064 [US3] Integrate `VideoCallUI` into `ChatPage`: show VideoCallUI for video calls, AudioCallUI for audio calls, add "Video Call" button alongside audio call button in `frontend/src/pages/ChatPage.tsx` (depends on T059, T060, T053)

**Checkpoint**: All three user stories complete — text chat, audio calls, and video calls all work independently and together

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Stability, presence, security, and final validation

- [x] T065 [P] Implement user presence: `user:online` / `user:offline` Socket.IO broadcast on connect/disconnect in `backend/src/realtime/handlers/presence.py`; show online indicator in `frontend/src/components/SessionList.tsx`
- [x] T066 [P] Handle browser tab close mid-call: on Socket.IO disconnect, detect active calls and emit `call:ended` with reason `connection_lost` in `backend/src/realtime/handlers/connection.py`
- [x] T067 [P] Add request logging middleware (method, path, status, duration) in `backend/src/api/middleware.py`
- [x] T068 [P] Add rate limiting on auth endpoints (max 10 requests/minute per IP) in `backend/src/api/auth.py`
- [x] T069 [P] Add React `ErrorBoundary` component wrapping `ChatPage` and call UIs in `frontend/src/components/ErrorBoundary.tsx`
- [x] T070 [P] Add connection lost banner to frontend: detect Socket.IO disconnect, show reconnecting indicator, dismiss on reconnect in `frontend/src/components/ConnectionStatus.tsx`
- [x] T071 [P] Update `CLAUDE.md` and `specs/001-webchat-server/quickstart.md` with final verified setup instructions
- [x] T072 Smoke test per quickstart.md: register two users, send messages, make audio call, make video call, verify camera/mic release after call ends

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately; T003, T004, T005, T006 run in parallel
- **Foundational (Phase 2)**: Requires Phase 1 complete — BLOCKS all user stories; T009, T010, T012, T013, T014 run in parallel after T007/T008
- **User Story 1 — Phase 3**: Requires Phase 2 complete — all model tasks (T015–T017) run in parallel; frontend auth tasks (T028–T031) run in parallel with backend work
- **User Story 2 — Phase 4**: Requires Phase 2 complete; can start independently of US1 but shares auth infrastructure — T039, T048, T049, T050 run in parallel
- **User Story 3 — Phase 5**: Requires Phase 2 complete and call signaling (T043) from US2 — T058, T059 run in parallel; T060 requires T058 and T052
- **Polish (Phase 6)**: Requires all desired user stories complete; all tasks run in parallel

### User Story Dependencies

- **US1 (P1)**: No story dependencies — can start after Foundational
- **US2 (P2)**: No story dependencies — can start after Foundational; shares User and Session models from US1
- **US3 (P3)**: Depends on call signaling established in US2 (T043 needed for T054/T055)

### Within Each User Story

- Models before services before API endpoints
- Backend auth (T020, T021) before any protected endpoint
- Socket.IO connection handler (T025) before any Socket.IO message handler
- Frontend auth store (T032) before ProtectedRoute (T033) before ChatPage (T038)

---

## Parallel Execution Examples

### Phase 1 — Run all together

```
T003: Initialize Python backend (requirements.txt, pyproject.toml)
T004: Initialize React frontend (Vite scaffold, npm install)
T005: Create backend .env.example
T006: Create frontend .env.example + Tailwind config
```

### Phase 2 — Run in parallel after T007/T008

```
T009: SQLAlchemy base models
T010: FastAPI application setup
T012: Error handlers
T013: JWT utilities
T014: Zustand + React Router scaffold
```

### Phase 3 — Models run in parallel

```
T015: User model
T016: ChatSession + SessionParticipant models
T017: Message model
T028: API service (frontend)
T029: Socket.IO client service (frontend)
T030: RegisterPage
T031: LoginPage
```

### Phase 4 — Start in parallel with Phase 3 if team capacity allows

```
T039: Call + CallParticipant models
T048: Call Zustand store
T049: IncomingCallModal
T050: AudioCallUI
```

### Phase 5 — WebRTC scaffolding in parallel

```
T058: WebRTC service module
T059: VideoCallUI component
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL — blocks all stories)
3. Complete Phase 3: User Story 1 (text chat + auth)
4. **STOP and VALIDATE**: Register two users, chat in real time, verify persistence
5. Deploy/demo

### Incremental Delivery

1. Setup + Foundational → Foundation ready
2. User Story 1 → Working text chat with auth → **MVP deployed**
3. User Story 2 → Add audio calls → **Demo to stakeholders**
4. User Story 3 → Add video calls → **Full feature complete**
5. Polish → Production-ready

### Parallel Team Strategy (3 developers)

1. All: Complete Setup + Foundational together
2. Dev A: User Story 1 (text chat + auth)
3. Dev B: User Story 2 (audio calls) — starts after Foundational
4. Dev C: User Story 3 (video/WebRTC scaffolding) — joins US2 signaling when T043 is done
5. Integrate: Wire all three modes into ChatPage together

---

## Notes

- `[P]` tasks operate on different files with no shared dependencies — safe to parallelize
- `[Story]` label maps each task to its user story for traceability
- Each user story phase is independently completable and testable — stop at any checkpoint to demo
- Commit after each logical group (e.g., after models, after service, after endpoint)
- US2 and US3 audio/video never touch message persistence code — no cross-mode regressions possible by design
