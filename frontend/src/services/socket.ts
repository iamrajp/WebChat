import { io, Socket } from "socket.io-client";
import { useAuthStore } from "../store/authStore";
import { useCallStore } from "../store/callStore";
import { useSessionStore } from "../store/sessionStore";

const WS_URL = import.meta.env.VITE_WS_URL || "http://localhost:8000";

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    throw new Error("Socket not initialized. Call connectSocket() first.");
  }
  return socket;
}

export function connectSocket(accessToken: string): Socket {
  if (socket?.connected) return socket;

  socket = io(WS_URL, {
    auth: { token: accessToken },
    transports: ["websocket"],
    autoConnect: true,
  });

  socket.on("connect", () => {
    console.log("[socket] connected");
  });

  socket.on("disconnect", (reason) => {
    console.log("[socket] disconnected:", reason);
  });

  socket.on("connect_error", (err) => {
    console.error("[socket] connection error:", err.message);
  });

  // ── Message events ──────────────────────────────────────────────────────────
  socket.on("message:received", (data) => {
    useSessionStore.getState().onMessageReceived(data);
  });

  socket.on("message:status", (data) => {
    useSessionStore.getState().onMessageStatus(data);
  });

  // ── Presence ────────────────────────────────────────────────────────────────
  socket.on("user:online", ({ user_id }: { user_id: string }) => {
    useSessionStore.getState().setUserOnline(user_id, true);
  });

  socket.on("user:offline", ({ user_id }: { user_id: string }) => {
    useSessionStore.getState().setUserOnline(user_id, false);
  });

  // ── Call events ─────────────────────────────────────────────────────────────
  socket.on("call:incoming", (data) => {
    useCallStore.getState().onIncomingCall(data);
  });

  socket.on("call:accepted", (data) => {
    useCallStore.getState().onCallAccepted(data);
  });

  socket.on("call:declined", (data) => {
    useCallStore.getState().onCallDeclined(data);
  });

  socket.on("call:ended", (data) => {
    useCallStore.getState().onCallEnded(data);
  });

  socket.on("participant:state", (data) => {
    useCallStore.getState().onParticipantState(data);
  });

  // ── WebRTC signaling ────────────────────────────────────────────────────────
  socket.on("call:offer", (data) => {
    useCallStore.getState().onWebRTCOffer(data);
  });

  socket.on("call:answer", (data) => {
    useCallStore.getState().onWebRTCAnswer(data);
  });

  socket.on("call:ice-candidate", (data) => {
    useCallStore.getState().onWebRTCIceCandidate(data);
  });

  return socket;
}

export function disconnectSocket(): void {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

export function emitMessage(
  sessionId: string,
  content: string,
  clientMessageId: string
): Promise<{ status: string; message_id?: string; sent_at?: string }> {
  return new Promise((resolve) => {
    getSocket().emit(
      "message_send",
      { session_id: sessionId, content, client_message_id: clientMessageId },
      resolve
    );
  });
}

export function emitReadReceipt(sessionId: string, lastMessageId: string): void {
  getSocket().emit("message_read", {
    session_id: sessionId,
    last_read_message_id: lastMessageId,
  });
}

export function emitCallInitiate(sessionId: string, callType: "audio" | "video"): Promise<{ status: string; call_id?: string }> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve({ status: "error" }), 10000);
    getSocket().emit("call_initiate", { session_id: sessionId, call_type: callType }, (res: { status: string; call_id?: string }) => {
      clearTimeout(timer);
      resolve(res);
    });
  });
}

export function emitCallAccept(callId: string): void {
  getSocket().emit("call_accept", { call_id: callId });
}

export function emitCallDecline(callId: string): void {
  getSocket().emit("call_decline", { call_id: callId });
}

export function emitCallEnd(callId: string): void {
  getSocket().emit("call_end", { call_id: callId });
}

export function emitMuteToggle(callId: string, muted: boolean): void {
  getSocket().emit("participant_mute", { call_id: callId, muted });
}

export function emitCameraToggle(callId: string, cameraOn: boolean): void {
  getSocket().emit("participant_camera", { call_id: callId, camera_on: cameraOn });
}

export function emitWebRTCOffer(callId: string, sdp: RTCSessionDescriptionInit): void {
  getSocket().emit("call_offer", { call_id: callId, sdp });
}

export function emitWebRTCAnswer(callId: string, sdp: RTCSessionDescriptionInit): void {
  getSocket().emit("call_answer", { call_id: callId, sdp });
}

export function emitWebRTCIceCandidate(callId: string, candidate: RTCIceCandidateInit): void {
  getSocket().emit("call_ice_candidate", { call_id: callId, candidate });
}
