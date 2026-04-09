# REST API Contract: WebChat Server

**Branch**: `001-webchat-server` | **Date**: 2026-04-07  
**Base path**: `/api/v1`  
**Auth**: All endpoints except `/auth/register` and `/auth/login` require `Authorization: Bearer <access_token>` header.

---

## Authentication

### POST /auth/register

Create a new user account.

**Request body**:
```json
{
  "email": "user@example.com",
  "username": "alice",
  "display_name": "Alice",
  "password": "minLength8chars"
}
```

**Success** `201 Created`:
```json
{
  "id": "uuid",
  "email": "user@example.com",
  "username": "alice",
  "display_name": "Alice",
  "created_at": "2026-04-07T12:00:00Z"
}
```

**Errors**: `400` invalid fields | `409` email or username already taken

---

### POST /auth/login

Authenticate and receive tokens.

**Request body**:
```json
{
  "email": "user@example.com",
  "password": "minLength8chars"
}
```

**Success** `200 OK`:
```json
{
  "access_token": "jwt.access.token",
  "token_type": "bearer",
  "expires_in": 900
}
```
Sets `HttpOnly` cookie: `refresh_token`

**Errors**: `401` invalid credentials | `403` account deactivated

---

### POST /auth/logout

Invalidate the current session.

**Success** `204 No Content`. Clears `refresh_token` cookie.

---

### POST /auth/refresh

Exchange a refresh token for a new access token.

**Request**: Sends `refresh_token` cookie automatically.

**Success** `200 OK`:
```json
{
  "access_token": "jwt.access.token",
  "token_type": "bearer",
  "expires_in": 900
}
```

**Errors**: `401` invalid or expired refresh token

---

### POST /auth/change-password

Change the authenticated user's password.

**Request body**:
```json
{
  "current_password": "oldPassword",
  "new_password": "newPassword"
}
```

**Success** `204 No Content`

**Errors**: `400` new password too weak | `401` current password incorrect

---

## Users

### GET /users/me

Get the authenticated user's profile.

**Success** `200 OK`:
```json
{
  "id": "uuid",
  "email": "user@example.com",
  "username": "alice",
  "display_name": "Alice",
  "created_at": "2026-04-07T12:00:00Z",
  "last_seen_at": "2026-04-07T13:00:00Z"
}
```

---

### PATCH /users/me

Update display name.

**Request body** (all fields optional):
```json
{
  "display_name": "Alice Smith"
}
```

**Success** `200 OK`: Updated user object.

**Errors**: `400` invalid fields

---

### GET /users/{username}

Look up a user by username (to start a new chat session).

**Success** `200 OK`:
```json
{
  "id": "uuid",
  "username": "bob",
  "display_name": "Bob"
}
```

**Errors**: `404` user not found

---

## Chat Sessions

### GET /sessions

List all chat sessions for the authenticated user, ordered by most recent activity.

**Success** `200 OK`:
```json
{
  "sessions": [
    {
      "id": "uuid",
      "participant": { "id": "uuid", "username": "bob", "display_name": "Bob" },
      "last_message": { "content": "Hey!", "sent_at": "2026-04-07T12:00:00Z" },
      "unread_count": 3
    }
  ]
}
```

---

### POST /sessions

Create a new 1-on-1 chat session. Returns existing session if one already exists with that user.

**Request body**:
```json
{
  "participant_id": "uuid"
}
```

**Success** `201 Created` (or `200 OK` if session exists):
```json
{
  "id": "uuid",
  "participant": { "id": "uuid", "username": "bob", "display_name": "Bob" },
  "created_at": "2026-04-07T12:00:00Z"
}
```

**Errors**: `400` cannot create session with yourself | `404` participant not found

---

### GET /sessions/{session_id}/messages

Retrieve message history for a session, paginated.

**Query params**: `limit` (default 50, max 200), `before` (message UUID cursor for pagination)

**Success** `200 OK`:
```json
{
  "messages": [
    {
      "id": "uuid",
      "sender": { "id": "uuid", "display_name": "Alice" },
      "content": "Hello!",
      "sent_at": "2026-04-07T12:00:00Z",
      "delivered_at": "2026-04-07T12:00:01Z",
      "read_at": null
    }
  ],
  "has_more": true,
  "next_cursor": "uuid"
}
```

**Errors**: `403` not a participant | `404` session not found

---

## Calls

### GET /sessions/{session_id}/calls/{call_id}

Get details of a specific call (for displaying call history).

**Success** `200 OK`:
```json
{
  "id": "uuid",
  "call_type": "video",
  "status": "ended",
  "initiated_by": { "id": "uuid", "display_name": "Alice" },
  "created_at": "2026-04-07T12:00:00Z",
  "accepted_at": "2026-04-07T12:00:05Z",
  "ended_at": "2026-04-07T12:10:00Z",
  "duration_seconds": 595
}
```

**Errors**: `403` not a participant | `404` call not found

---

## Common Error Format

All error responses follow this structure:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable description",
    "details": {}
  }
}
```
