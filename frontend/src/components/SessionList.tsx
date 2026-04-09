import { useSessionStore } from "../store/sessionStore";

interface Props {
  activeChatId: string | null;
  onSelect: (sessionId: string) => void;
}

export function SessionList({ activeChatId, onSelect }: Props) {
  const sessions = useSessionStore((s) => s.sessions);
  const onlineUsers = useSessionStore((s) => s.onlineUsers);

  if (sessions.length === 0) {
    return (
      <div className="p-4 text-center text-gray-500 text-sm">
        No conversations yet. Search for a user to start chatting.
      </div>
    );
  }

  return (
    <ul className="divide-y divide-gray-100">
      {sessions.map((session) => {
        const isOnline = onlineUsers.has(session.participant.id);
        const isActive = session.id === activeChatId;

        return (
          <li key={session.id}>
            <button
              onClick={() => onSelect(session.id)}
              className={`w-full text-left px-4 py-3 hover:bg-gray-50 transition-colors ${
                isActive ? "bg-blue-50" : ""
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="relative flex-shrink-0">
                  <div className="w-10 h-10 rounded-full bg-blue-200 flex items-center justify-center text-blue-700 font-semibold text-sm">
                    {session.participant.display_name[0].toUpperCase()}
                  </div>
                  {isOnline && (
                    <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-green-500 rounded-full border-2 border-white" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-baseline">
                    <span className="font-medium text-gray-900 truncate">
                      {session.participant.display_name}
                    </span>
                    {session.unread_count > 0 && (
                      <span className="ml-2 flex-shrink-0 bg-blue-600 text-white text-xs rounded-full px-1.5 py-0.5">
                        {session.unread_count}
                      </span>
                    )}
                  </div>
                  {session.last_message && (
                    <p className="text-sm text-gray-500 truncate">{session.last_message.content}</p>
                  )}
                </div>
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
