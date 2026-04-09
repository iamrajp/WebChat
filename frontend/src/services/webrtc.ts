import api from "./api";
import { emitWebRTCAnswer, emitWebRTCIceCandidate, emitWebRTCOffer } from "./socket";

let peerConnection: RTCPeerConnection | null = null;
let localStream: MediaStream | null = null;

async function getIceServers(): Promise<RTCIceServer[]> {
  try {
    const res = await api.get("/calls/ice-servers");
    return res.data.ice_servers;
  } catch {
    return [{ urls: "stun:stun.l.google.com:19302" }];
  }
}

export async function startLocalStream(video: boolean): Promise<{ stream: MediaStream; actuallyVideo: boolean }> {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video });
    localStream = stream;
    return { stream, actuallyVideo: video };
  } catch {
    if (video) {
      // Fallback to audio only
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      localStream = stream;
      return { stream, actuallyVideo: false };
    }
    throw new Error("Cannot access microphone");
  }
}

export async function createPeerConnection(
  callId: string,
  onRemoteStream: (stream: MediaStream) => void
): Promise<RTCPeerConnection> {
  const iceServers = await getIceServers();
  peerConnection = new RTCPeerConnection({ iceServers });

  peerConnection.onicecandidate = (event) => {
    if (event.candidate) {
      emitWebRTCIceCandidate(callId, event.candidate.toJSON());
    }
  };

  peerConnection.ontrack = (event) => {
    if (event.streams[0]) {
      onRemoteStream(event.streams[0]);
    }
  };

  if (localStream) {
    localStream.getTracks().forEach((track) => {
      peerConnection!.addTrack(track, localStream!);
    });
  }

  return peerConnection;
}

export async function createOffer(callId: string): Promise<void> {
  if (!peerConnection) throw new Error("No peer connection");
  const offer = await peerConnection.createOffer();
  await peerConnection.setLocalDescription(offer);
  emitWebRTCOffer(callId, offer);
}

export async function handleOffer(
  callId: string,
  sdp: RTCSessionDescriptionInit
): Promise<void> {
  if (!peerConnection) throw new Error("No peer connection");
  await peerConnection.setRemoteDescription(new RTCSessionDescription(sdp));
  const answer = await peerConnection.createAnswer();
  await peerConnection.setLocalDescription(answer);
  emitWebRTCAnswer(callId, answer);
}

export async function handleAnswer(sdp: RTCSessionDescriptionInit): Promise<void> {
  if (!peerConnection) throw new Error("No peer connection");
  await peerConnection.setRemoteDescription(new RTCSessionDescription(sdp));
}

export async function handleIceCandidate(candidate: RTCIceCandidateInit): Promise<void> {
  if (!peerConnection) return;
  await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
}

export function toggleCamera(enabled: boolean): void {
  localStream?.getVideoTracks().forEach((t) => {
    t.enabled = enabled;
  });
}

export function toggleMute(muted: boolean): void {
  localStream?.getAudioTracks().forEach((t) => {
    t.enabled = !muted;
  });
}

export function closeConnection(): void {
  localStream?.getTracks().forEach((t) => t.stop());
  localStream = null;
  peerConnection?.close();
  peerConnection = null;
}

export function getLocalStream(): MediaStream | null {
  return localStream;
}
