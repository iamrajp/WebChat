import { useEffect, useState } from "react";
import { useAuthStore } from "../store/authStore";
import { useSessionStore } from "../store/sessionStore";
import { useCallStore } from "../store/callStore";
import { SessionList } from "../components/SessionList";
import { MessageList } from "../components/MessageList";
import { MessageInput } from "../components/MessageInput";
import { UserSearch } from "../components/UserSearch";
import { IncomingCallModal } from "../components/IncomingCallModal";
import { AudioCallUI } from "../components/AudioCallUI";
import { VideoCallUI } from "../components/VideoCallUI";

export function ChatPage() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const sessions = useSessionStore((s) => s.sessions);
  const loadSessions = useSessionStore((s) => s.loadSessions);
  const messages = useSessionStore((s) => s.messages);
  const loadMessages = useSessionStore((s) => s.loadMessages);
  const sendMessage = useSessionStore((s) => s.sendMessage);
  const setActiveChat = useSessionStore((s) => s.setActiveChat);
  const activeChatId = useSessionStore((s) => s.activeChatId);

  const callPhase = useCallStore((s) => s.phase);
  const callType = useCallStore((s) => s.callType);
  const initiateCall = useCallStore((s) => s.initiateCall);

  const [showSearch, setShowSearch] = useState(false);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const handleSelectChat = (sessionId: string) => {
    setActiveChat(sessionId);
    if (!messages[sessionId]) {
      loadMessages(sessionId);
    }
  };

  const activeSession = sessions.find((s) => s.id === activeChatId);
  const activeMessages = activeChatId ? messages[activeChatId] || [] : [];

  const showVideoCall = callPhase !== "idle" && callType === "video";
  const showAudioCall = callPhase !== "idle" && callType === "audio";

  return (
    <div className="h-screen flex flex-col bg-gray-100">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between flex-shrink-0">
        <h1 className="text-lg font-bold text-blue-600">WebChat</h1>
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-600">{user?.display_name}</span>
          <button
            onClick={() => logout()}
            className="text-sm text-gray-500 hover:text-gray-700"
          >
            Sign out
          </button>
        </div>
      </header>

      <div className="flex flex-1 min-h-0">
        {/* Sidebar */}
        <aside className="w-80 bg-white border-r border-gray-200 flex flex-col flex-shrink-0">
          <div className="p-3 border-b border-gray-200">
            <button
              onClick={() => setShowSearch(!showSearch)}
              className="w-full text-left text-sm text-blue-600 hover:text-blue-700 font-medium"
            >
              {showSearch ? "← Back to chats" : "+ New conversation"}
            </button>
          </div>
          {showSearch ? (
            <UserSearch
              onSessionCreated={(id) => {
                setShowSearch(false);
                handleSelectChat(id);
              }}
            />
          ) : (
            <div className="flex-1 overflow-y-auto">
              <SessionList activeChatId={activeChatId} onSelect={handleSelectChat} />
            </div>
          )}
        </aside>

        {/* Chat area */}
        <main className="flex-1 flex flex-col min-w-0">
          {activeSession ? (
            <>
              {/* Chat header */}
              <div className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between flex-shrink-0">
                <div>
                  <p className="font-semibold text-gray-900">{activeSession.participant.display_name}</p>
                  <p className="text-xs text-gray-500">@{activeSession.participant.username}</p>
                </div>
                {callPhase === "idle" && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => initiateCall(activeSession.id, "audio")}
                      className="p-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm transition-colors"
                      title="Audio call"
                    >
                      📞
                    </button>
                    <button
                      onClick={() => initiateCall(activeSession.id, "video")}
                      className="p-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm transition-colors"
                      title="Video call"
                    >
                      📹
                    </button>
                  </div>
                )}
              </div>

              <MessageList messages={activeMessages} sessionId={activeSession.id} />
              <MessageInput onSend={(content) => sendMessage(activeSession.id, content)} />
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-gray-400">
              <div className="text-center">
                <p className="text-4xl mb-3">💬</p>
                <p className="font-medium">Select a conversation to start chatting</p>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Call overlays */}
      <IncomingCallModal />
      {showVideoCall && <VideoCallUI />}
      {showAudioCall && <AudioCallUI />}
    </div>
  );
}
