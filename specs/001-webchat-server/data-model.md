# Data Model: WebChat Server

**Branch**: `001-webchat-server` | **Date**: 2026-04-07  
**Phase**: 1 — Derived from spec entities and research decisions

---

## Entities

### User

Represents an authenticated account on the platform.

| Field | Type | Constraints | Notes |
|-------|------|-------------|-------|
| id | UUID | Primary key, auto-generated | |
| email | string | Unique, not null, max 254 chars | Validated format |
| username | string | Unique, not null, max 50 chars | Display identifier |
| display_name | string | Not null, max 100 chars | Shown in chat UI |
| password_hash | string | Not null | bcrypt hash; never stored in plain text |
| is_active | boolean | Default true | False = account deactivated |
| created_at | timestamp | Not null, auto-set | UTC |
| last_seen_at | timestamp | Nullable | Updated on login and periodic heartbeat |

**Validation rules**:
- Email must pass RFC 5321 format validation
- Password minimum 8 characters (enforced at application layer, not stored)
- Username: alphanumeric + underscores only

---

### ChatSession

A 1-on-1 communication context shared between exactly two users.

| Field | Type | Constraints | Notes |
|-------|------|-------------|-------|
| id | UUID | Primary key, auto-generated | |
| created_at | timestamp | Not null, auto-set | UTC |
| last_message_at | timestamp | Nullable | Updated when a message is sent |

**Relationships**:
- Has exactly 2 participants via `SessionParticipant` join table
- Has many `Message` records
- Has many `Call` records

---

### SessionParticipant

Join table linking users to chat sessions.

| Field | Type | Constraints | Notes |
|-------|------|-------------|-------|
| session_id | UUID | FK → ChatSession.id, not null | |
| user_id | UUID | FK → User.id, not null | |
| joined_at | timestamp | Not null, auto-set | |

**Constraints**: `(session_id, user_id)` is unique. A session has exactly 2 participants.

---

### Message

A unit of text communication within a chat session.

| Field | Type | Constraints | Notes |
|-------|------|-------------|-------|
| id | UUID | Primary key, auto-generated | |
| session_id | UUID | FK → ChatSession.id, not null | |
| sender_id | UUID | FK → User.id, not null | |
| content | text | Not null, max 10,000 chars | Plain text for v1 |
| sent_at | timestamp | Not null, auto-set | UTC; when server received the message |
| delivered_at | timestamp | Nullable | Set when recipient's client acknowledges |
| read_at | timestamp | Nullable | Set when recipient opens the conversation |

**Retention**: Messages are retained for a minimum of 30 days. Older records may be archived.

**Validation rules**:
- Content must not be empty after trimming whitespace
- Sender must be a participant in the session

---

### Call

A real-time audio or video connection initiated within a chat session.

| Field | Type | Constraints | Notes |
|-------|------|-------------|-------|
| id | UUID | Primary key, auto-generated | |
| session_id | UUID | FK → ChatSession.id, not null | |
| initiated_by | UUID | FK → User.id, not null | User who started the call |
| call_type | enum | `audio` or `video`, not null | Set at initiation; can degrade to audio |
| status | enum | `ringing`, `active`, `declined`, `ended`, `missed` | |
| created_at | timestamp | Not null, auto-set | When call was initiated |
| accepted_at | timestamp | Nullable | When recipient accepted |
| ended_at | timestamp | Nullable | When call was terminated |

**State transitions**:
```
ringing → active    (recipient accepts)
ringing → declined  (recipient declines)
ringing → missed    (no response within timeout, default 30s)
active  → ended     (either participant ends the call)
```

---

### CallParticipant

Tracks each user's state within an active call.

| Field | Type | Constraints | Notes |
|-------|------|-------------|-------|
| call_id | UUID | FK → Call.id, not null | |
| user_id | UUID | FK → User.id, not null | |
| joined_at | timestamp | Nullable | When they connected media |
| left_at | timestamp | Nullable | When they disconnected |
| is_muted | boolean | Default false | Microphone state |
| camera_on | boolean | Default true | Camera state (video calls only) |

**Constraints**: `(call_id, user_id)` is unique.

---

## Entity Relationships

```
User ──< SessionParticipant >── ChatSession
                                    │
                                    ├──< Message
                                    └──< Call ──< CallParticipant >── User
```

- A **User** participates in many **ChatSessions** via **SessionParticipant**
- A **ChatSession** contains many **Messages** (sent by its participants)
- A **ChatSession** has many **Calls** (one active call at a time)
- A **Call** has 2 **CallParticipants** (both users in the session)

---

## Key Invariants

1. A `ChatSession` always has exactly 2 `SessionParticipant` records.
2. A `Message.sender_id` must be a participant in `Message.session_id`.
3. Only one `Call` per session may be in `ringing` or `active` status at a time.
4. `CallParticipant.camera_on` is only meaningful when `Call.call_type = 'video'`.
5. `Call.ended_at` is set when status transitions to `ended`, `declined`, or `missed`.
