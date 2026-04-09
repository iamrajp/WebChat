import { create } from "zustand";
import * as webrtc from "../services/webrtc";
import {
  emitCallAccept,
  emitCallDecline,
  emitCallEnd,
  emitCallInitiate,
  emitCameraToggle,
  emitMuteToggle,
} from "../services/socket";

export type CallPhase = "idle" | "ringing_out" | "ringing_in" | "connecting" | "active" | "ended";

interface CallerInfo {
  id: string;
  display_name: string;
}

interface CallState {
  phase: CallPhase;
  callId: string | null;
  sessionId: string | null;
  callType: "audio" | "video" | null;
  caller: CallerInfo | null;
  isMuted: boolean;
  cameraOn: boolean;
  remoteStream: MediaStream | null;
  localStream: MediaStream | null;
  remoteParticipantMuted: boolean;
  remoteParticipantCameraOn: boolean;

  // Actions
  initiateCall: (sessionId: string, callType: "audio" | "video") => Promise<void>;
  acceptCall: () => Promise<void>;
  declineCall: () => void;
  endCall: () => void;
  toggleMute: () => void;
  toggleCamera: () => void;

  // Socket event handlers
  onIncomingCall: (data: { call_id: string; session_id: string; call_type: string; caller: CallerInfo }) => void;
  onCallAccepted: (data: { call_id: string }) => void;
  onCallDeclined: (data: { call_id: string }) => void;
  onCallEnded: (data: { call_id: string; reason: string }) => void;
  onParticipantState: (data: { call_id: string; user_id: string; muted?: boolean; camera_on?: boolean }) => void;
  onWebRTCOffer: (data: { call_id: string; sdp: RTCSessionDescriptionInit }) => void;
  onWebRTCAnswer: (data: { call_id: string; sdp: RTCSessionDescriptionInit }) => void;
  onWebRTCIceCandidate: (data: { call_id: string; candidate: RTCIceCandidateInit }) => void;
}

function resetCallFields() {
  return {
    phase: "idle" as CallPhase,
    callId: null,
    sessionId: null,
    callType: null,
    caller: null,
    isMuted: false,
    cameraOn: true,
    remoteStream: null,
    localStream: null,
    remoteParticipantMuted: false,
    remoteParticipantCameraOn: true,
  };
}

export const useCallStore = create<CallState>((set, get) => ({
  ...resetCallFields(),

  initiateCall: async (sessionId, callType) => {
    const { stream, actuallyVideo } = await webrtc.startLocalStream(callType === "video");
    const res = await emitCallInitiate(sessionId, actuallyVideo ? "video" : "audio");
    if (!res || res.status !== "ok" || !res.call_id) {
      // Stop camera/mic if the call failed to initiate
      stream.getTracks().forEach((t) => t.stop());
      return;
    }

    set({
      phase: "ringing_out",
      callId: res.call_id,
      sessionId,
      callType: actuallyVideo ? "video" : "audio",
      localStream: stream,
    });
  },

  acceptCall: async () => {
    const { callId, callType } = get();
    if (!callId) return;

    const { stream, actuallyVideo } = await webrtc.startLocalStream(callType === "video");
    // Create peer connection BEFORE emitting accept so it's ready when the
    // caller's offer arrives (prevents MissingPeerConnection race condition).
    await webrtc.createPeerConnection(callId, (remoteStream) => {
      set({ remoteStream });
    });
    emitCallAccept(callId);

    set({ phase: "connecting", localStream: stream, cameraOn: actuallyVideo });
  },

  declineCall: () => {
    const { callId } = get();
    if (callId) emitCallDecline(callId);
    set(resetCallFields());
  },

  endCall: () => {
    const { callId } = get();
    if (callId) emitCallEnd(callId);
    webrtc.closeConnection();
    set(resetCallFields());
  },

  toggleMute: () => {
    const { isMuted, callId } = get();
    const newMuted = !isMuted;
    webrtc.toggleMute(newMuted);
    if (callId) emitMuteToggle(callId, newMuted);
    set({ isMuted: newMuted });
  },

  toggleCamera: () => {
    const { cameraOn, callId } = get();
    const newOn = !cameraOn;
    webrtc.toggleCamera(newOn);
    if (callId) emitCameraToggle(callId, newOn);
    set({ cameraOn: newOn });
  },

  onIncomingCall: ({ call_id, session_id, call_type, caller }) => {
    set({
      phase: "ringing_in",
      callId: call_id,
      sessionId: session_id,
      callType: call_type as "audio" | "video",
      caller,
    });
  },

  onCallAccepted: async ({ call_id }) => {
    const { callId } = get();
    if (callId !== call_id) return;
    // We're the caller — create peer connection and send offer
    const pc = await webrtc.createPeerConnection(call_id, (remoteStream) => {
      set({ remoteStream });
    });
    await webrtc.createOffer(call_id);
    set({ phase: "active" });
  },

  onCallDeclined: ({ call_id }) => {
    if (get().callId !== call_id) return;
    webrtc.closeConnection();
    set(resetCallFields());
  },

  onCallEnded: ({ call_id }) => {
    if (get().callId !== call_id) return;
    webrtc.closeConnection();
    set(resetCallFields());
  },

  onParticipantState: ({ user_id, muted, camera_on }) => {
    const currentUserId = user_id; // Already filtered by server (skip_sid)
    set((state) => ({
      remoteParticipantMuted: muted !== undefined ? muted : state.remoteParticipantMuted,
      remoteParticipantCameraOn: camera_on !== undefined ? camera_on : state.remoteParticipantCameraOn,
    }));
  },

  onWebRTCOffer: async ({ call_id, sdp }) => {
    const { callId } = get();
    if (callId !== call_id) return;
    await webrtc.handleOffer(call_id, sdp);
    set({ phase: "active" });
  },

  onWebRTCAnswer: async ({ sdp }) => {
    await webrtc.handleAnswer(sdp);
  },

  onWebRTCIceCandidate: async ({ candidate }) => {
    await webrtc.handleIceCandidate(candidate);
  },
}));
