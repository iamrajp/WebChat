import { useState } from "react";
import api from "../services/api";
import { useSessionStore } from "../store/sessionStore";

interface Props {
  onSessionCreated: (sessionId: string) => void;
}

interface UserResult {
  id: string;
  username: string;
  display_name: string;
}

export function UserSearch({ onSessionCreated }: Props) {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<UserResult | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [loading, setLoading] = useState(false);
  const createSession = useSessionStore((s) => s.createSession);

  const search = async () => {
    if (!query.trim()) return;
    setLoading(true);
    setNotFound(false);
    setResult(null);
    try {
      const res = await api.get(`/users/${query.trim()}`);
      setResult(res.data);
    } catch {
      setNotFound(true);
    } finally {
      setLoading(false);
    }
  };

  const startChat = async () => {
    if (!result) return;
    const session = await createSession(result.id);
    onSessionCreated(session.id);
  };

  return (
    <div className="p-4 border-b border-gray-200">
      <div className="flex gap-2 mb-3">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && search()}
          placeholder="Search username…"
          className="flex-1 border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          onClick={search}
          disabled={loading}
          className="px-3 py-1.5 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 disabled:opacity-50"
        >
          Find
        </button>
      </div>

      {notFound && <p className="text-sm text-red-500">User not found.</p>}

      {result && (
        <div className="flex items-center justify-between bg-gray-50 rounded-lg p-3">
          <div>
            <p className="font-medium text-sm">{result.display_name}</p>
            <p className="text-xs text-gray-500">@{result.username}</p>
          </div>
          <button
            onClick={startChat}
            className="px-3 py-1.5 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700"
          >
            Chat
          </button>
        </div>
      )}
    </div>
  );
}
