# WebSocket Event Contract: WebChat Server

**Branch**: `001-webchat-server` | **Date**: 2026-04-07  
**Protocol**: Socket.IO (over WebSocket)  
**Connection URL**: `wss://{host}/socket.io/`  
**Auth**: Access token passed as `auth.token` in Socket.IO handshake options.

---

## Connection

### Handshake

Client connects with:
```json
{
  "auth": { "token": "jwt.access.token" }
}
```

Server emits on successful connection:
```json
{
  "event": "connected",
  "data": {
    "user_id": "uuid",
    "active_sessions": ["session_uuid_1", "session_uuid_2"]
  }
}
```

On auth failure: connection is rejected with `error` event.

---

## Text Chat Events

### Client → Server: `message:send`

Send a text message to a session.

```json
{
  "session_id": "uuid",
  "content": "Hello, Bob!",
  "client_message_id": "client-generated-uuid"
}
```

**Server acknowledgement** (callback):
```json
{
  "status": "ok",
  "message_id": "server-uuid",
  "sent_at": "2026-04-07T12:00:00Z"
}
```
Or on failure:
```json
{
  "status": "error",
  "code": "NOT_PARTICIPANT"
}
```

---

### Server → Client: `message:received`

Delivered to all participants in the session when a new message arrives.

```json
{
  "session_id": "uuid",
  "message": {
    "id": "uuid",
    "sender": { "id": "uuid", "display_name": "Alice" },
    "content": "Hello, Bob!",
    "sent_at": "2026-04-07T12:00:00Z"
  }
}
```

---

### Client → Server: `message:read`

Notify server that the user has read messages up to a given message.

```json
{
  "session_id": "uuid",
  "last_read_message_id": "uuid"
}
```

---

### Server → Client: `message:status`

Notify sender of delivery and read status updates.

```json
{
  "session_id": "uuid",
  "message_id": "uuid",
  "status": "delivered",
  "at": "2026-04-07T12:00:01Z"
}
```
`status` values: `delivered` | `read`

---

## Audio / Video Call Events (Signaling)

These events relay WebRTC signaling messages between peers. The server does not interpret media content.

### Client → Server: `call:initiate`

Start a call with the other participant in a session.

```json
{
  "session_id": "uuid",
  "call_type": "audio"
}
```

**Server acknowledgement**:
```json
{
  "status": "ok",
  "call_id": "uuid"
}
```

---

### Server → Client: `call:incoming`

Delivered to the recipient when they are being called.

```json
{
  "call_id": "uuid",
  "session_id": "uuid",
  "call_type": "video",
  "caller": { "id": "uuid", "display_name": "Alice" }
}
```

---

### Client → Server: `call:accept`

Recipient accepts the call.

```json
{
  "call_id": "uuid"
}
```

---

### Client → Server: `call:decline`

Recipient declines the call.

```json
{
  "call_id": "uuid"
}
```

---

### Server → Client: `call:declined`

Delivered to the caller when recipient declines.

```json
{
  "call_id": "uuid"
}
```

---

### Client → Server: `call:end`

Either participant terminates an active call.

```json
{
  "call_id": "uuid"
}
```

---

### Server → Client: `call:ended`

Delivered to both participants when a call is terminated (by either side or due to timeout).

```json
{
  "call_id": "uuid",
  "reason": "ended_by_participant"
}
```
`reason` values: `ended_by_participant` | `missed` | `connection_lost`

---

### WebRTC Signaling: `call:offer`

Caller sends SDP offer after call is accepted.

**Client → Server**:
```json
{
  "call_id": "uuid",
  "sdp": { "type": "offer", "sdp": "..." }
}
```

Server relays to the other participant:
**Server → Client**: same payload

---

### WebRTC Signaling: `call:answer`

Recipient sends SDP answer.

**Client → Server**:
```json
{
  "call_id": "uuid",
  "sdp": { "type": "answer", "sdp": "..." }
}
```

Server relays to the other participant:
**Server → Client**: same payload

---

### WebRTC Signaling: `call:ice-candidate`

Either participant sends ICE candidates during negotiation.

**Client → Server**:
```json
{
  "call_id": "uuid",
  "candidate": {
    "candidate": "...",
    "sdpMid": "...",
    "sdpMLineIndex": 0
  }
}
```

Server relays to the other participant:
**Server → Client**: same payload

---

## Participant State Events

### Client → Server: `participant:mute`

Toggle microphone mute state.

```json
{
  "call_id": "uuid",
  "muted": true
}
```

---

### Server → Client: `participant:state`

Notify the other participant of a state change.

```json
{
  "call_id": "uuid",
  "user_id": "uuid",
  "muted": true,
  "camera_on": false
}
```

---

### Client → Server: `participant:camera`

Toggle camera on/off during a video call.

```json
{
  "call_id": "uuid",
  "camera_on": false
}
```

---

## Presence Events

### Server → Client: `user:online`

Delivered to participants when the other user connects.

```json
{
  "user_id": "uuid"
}
```

### Server → Client: `user:offline`

Delivered to participants when the other user disconnects.

```json
{
  "user_id": "uuid"
}
```

---

## Error Event

### Server → Client: `error`

Sent for protocol-level errors (not per-event acknowledgement errors).

```json
{
  "code": "AUTH_EXPIRED",
  "message": "Access token has expired. Please refresh."
}
```

`code` values: `AUTH_EXPIRED` | `RATE_LIMITED` | `SESSION_NOT_FOUND` | `CALL_CONFLICT`
