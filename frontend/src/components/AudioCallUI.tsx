import { useEffect, useState } from "react";
import { useCallStore } from "../store/callStore";

export function AudioCallUI() {
  const { phase, caller, isMuted, toggleMute, endCall } = useCallStore();
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    if (phase !== "active") return;
    const interval = setInterval(() => setDuration((d) => d + 1), 1000);
    return () => clearInterval(interval);
  }, [phase]);

  if (phase !== "active" && phase !== "connecting" && phase !== "ringing_out") return null;

  const formatDuration = (s: number) => {
    const m = Math.floor(s / 60).toString().padStart(2, "0");
    const sec = (s % 60).toString().padStart(2, "0");
    return `${m}:${sec}`;
  };

  return (
    <div className="fixed bottom-6 right-6 z-40 bg-white rounded-2xl shadow-2xl p-6 flex flex-col items-center gap-4 w-64">
      <div className="w-14 h-14 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 text-xl font-bold">
        {caller?.display_name[0]?.toUpperCase() ?? "?"}
      </div>
      <div className="text-center">
        <p className="font-semibold">{caller?.display_name ?? "Calling…"}</p>
        <p className="text-sm text-gray-500">
          {phase === "ringing_out"
            ? "Ringing…"
            : phase === "connecting"
            ? "Connecting…"
            : formatDuration(duration)}
        </p>
      </div>
      <div className="flex gap-3">
        <button
          onClick={toggleMute}
          className={`p-3 rounded-full transition-colors ${
            isMuted ? "bg-red-100 text-red-600" : "bg-gray-100 text-gray-700"
          } hover:opacity-80`}
          title={isMuted ? "Unmute" : "Mute"}
        >
          {isMuted ? "🔇" : "🎤"}
        </button>
        <button
          onClick={endCall}
          className="p-3 rounded-full bg-red-500 text-white hover:bg-red-600 transition-colors"
          title="End call"
        >
          📵
        </button>
      </div>
    </div>
  );
}
