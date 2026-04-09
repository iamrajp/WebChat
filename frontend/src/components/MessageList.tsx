import { useEffect, useRef } from "react";
import { Message } from "../store/sessionStore";
import { useAuthStore } from "../store/authStore";
import { emitReadReceipt } from "../services/socket";

interface Props {
  messages: Message[];
  sessionId: string;
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function MessageList({ messages, sessionId }: Props) {
  const currentUser = useAuthStore((s) => s.user);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    // Mark latest message as read
    const last = messages[messages.length - 1];
    if (last && last.sender.id !== currentUser?.id) {
      emitReadReceipt(sessionId, last.id);
    }
  }, [messages, sessionId, currentUser?.id]);

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-gray-400 text-sm">
        No messages yet. Say hello!
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-3">
      {messages.map((msg) => {
        const isOwn = msg.sender.id === currentUser?.id;
        return (
          <div key={msg.id} className={`flex ${isOwn ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-xs lg:max-w-md`}>
              {!isOwn && (
                <p className="text-xs text-gray-500 mb-1 ml-1">{msg.sender.display_name}</p>
              )}
              <div
                className={`px-4 py-2 rounded-2xl text-sm ${
                  isOwn
                    ? "bg-blue-600 text-white rounded-br-sm"
                    : "bg-white text-gray-900 shadow-sm rounded-bl-sm"
                }`}
              >
                {msg.content}
              </div>
              <div className={`flex items-center gap-1 mt-0.5 text-xs text-gray-400 ${isOwn ? "justify-end" : "justify-start"}`}>
                <span>{formatTime(msg.sent_at)}</span>
                {isOwn && (
                  <span>
                    {msg.read_at ? "✓✓" : msg.delivered_at ? "✓✓" : "✓"}
                  </span>
                )}
              </div>
            </div>
          </div>
        );
      })}
      <div ref={bottomRef} />
    </div>
  );
}
