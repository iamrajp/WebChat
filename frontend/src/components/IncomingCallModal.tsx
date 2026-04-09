import { useCallStore } from "../store/callStore";

export function IncomingCallModal() {
  const { phase, caller, callType, acceptCall, declineCall } = useCallStore();

  if (phase !== "ringing_in" || !caller) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-white rounded-2xl shadow-2xl p-8 flex flex-col items-center gap-6 w-80">
        <div className="w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 text-2xl font-bold">
          {caller.display_name[0].toUpperCase()}
        </div>
        <div className="text-center">
          <p className="text-lg font-semibold">{caller.display_name}</p>
          <p className="text-sm text-gray-500 capitalize">{callType} call incoming…</p>
        </div>
        <div className="flex gap-4 w-full">
          <button
            onClick={declineCall}
            className="flex-1 py-3 rounded-xl bg-red-100 text-red-700 font-medium hover:bg-red-200 transition-colors"
          >
            Decline
          </button>
          <button
            onClick={acceptCall}
            className="flex-1 py-3 rounded-xl bg-green-500 text-white font-medium hover:bg-green-600 transition-colors"
          >
            Accept
          </button>
        </div>
      </div>
    </div>
  );
}
