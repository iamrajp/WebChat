import { useEffect, useRef, useState } from "react";
import { useCallStore } from "../store/callStore";
import { getLocalStream } from "../services/webrtc";

export function VideoCallUI() {
  const { phase, caller, isMuted, cameraOn, remoteStream, remoteParticipantCameraOn, toggleMute, toggleCamera, endCall } =
    useCallStore();
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    if (phase !== "active") return;
    const interval = setInterval(() => setDuration((d) => d + 1), 1000);
    return () => clearInterval(interval);
  }, [phase]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  useEffect(() => {
    const localStream = getLocalStream();
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [phase]);

  if (phase !== "active" && phase !== "connecting" && phase !== "ringing_out") return null;

  const formatDuration = (s: number) => {
    const m = Math.floor(s / 60).toString().padStart(2, "0");
    const sec = (s % 60).toString().padStart(2, "0");
    return `${m}:${sec}`;
  };

  return (
    <div className="fixed inset-0 z-50 bg-gray-900 flex flex-col">
      {/* Remote video (full screen) */}
      <div className="flex-1 relative">
        {remoteParticipantCameraOn ? (
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <div className="w-24 h-24 rounded-full bg-gray-600 flex items-center justify-center text-white text-4xl font-bold">
              {caller?.display_name[0]?.toUpperCase() ?? "?"}
            </div>
          </div>
        )}

        {/* Local video (picture-in-picture) */}
        <div className="absolute bottom-4 right-4 w-32 h-24 rounded-xl overflow-hidden border-2 border-white shadow-lg bg-gray-800">
          {cameraOn ? (
            <video ref={localVideoRef} autoPlay muted playsInline className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-white text-2xl">📷</div>
          )}
        </div>

        {/* Caller name + duration */}
        <div className="absolute top-4 left-4 text-white">
          <p className="font-semibold text-lg">{caller?.display_name ?? ""}</p>
          <p className="text-sm opacity-75">
            {phase === "ringing_out" ? "Ringing…" : phase === "connecting" ? "Connecting…" : formatDuration(duration)}
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="bg-black/70 py-6 flex justify-center gap-6">
        <button
          onClick={toggleMute}
          className={`p-4 rounded-full text-xl ${isMuted ? "bg-red-500 text-white" : "bg-gray-600 text-white"} hover:opacity-80 transition-opacity`}
          title={isMuted ? "Unmute" : "Mute"}
        >
          {isMuted ? "🔇" : "🎤"}
        </button>
        <button
          onClick={endCall}
          className="p-4 rounded-full bg-red-500 text-white text-xl hover:bg-red-600 transition-colors"
          title="End call"
        >
          📵
        </button>
        <button
          onClick={toggleCamera}
          className={`p-4 rounded-full text-xl ${!cameraOn ? "bg-red-500 text-white" : "bg-gray-600 text-white"} hover:opacity-80 transition-opacity`}
          title={cameraOn ? "Turn off camera" : "Turn on camera"}
        >
          {cameraOn ? "📷" : "🚫"}
        </button>
      </div>
    </div>
  );
}
