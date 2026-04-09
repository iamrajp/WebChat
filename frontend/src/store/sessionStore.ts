import { create } from "zustand";
import api from "../services/api";

export interface Message {
  id: string;
  sender: { id: string; username: string; display_name: string };
  content: string;
  sent_at: string;
  delivered_at?: string;
  read_at?: string;
}

export interface Session {
  id: string;
  participant: { id: string; username: string; display_name: string };
  last_message?: Message;
  unread_count: number;
  created_at: string;
}

interface SessionState {
  sessions: Session[];
  messages: Record<string, Message[]>; // session_id → messages
  onlineUsers: Set<string>;
  activeChatId: string | null;
  loadSessions: () => Promise<void>;
  setActiveChat: (sessionId: string | null) => void;
  loadMessages: (sessionId: string) => Promise<void>;
  sendMessage: (sessionId: string, content: string) => Promise<void>;
  onMessageReceived: (data: { session_id: string; message: Message }) => void;
  onMessageStatus: (data: { session_id: string; message_id: string; status: string; at: string }) => void;
  setUserOnline: (userId: string, online: boolean) => void;
  createSession: (participantId: string) => Promise<Session>;
}

export const useSessionStore = create<SessionState>((set, get) => ({
  sessions: [],
  messages: {},
  onlineUsers: new Set(),
  activeChatId: null,

  loadSessions: async () => {
    const res = await api.get("/sessions");
    set({ sessions: res.data });
  },

  setActiveChat: (sessionId) => set({ activeChatId: sessionId }),

  loadMessages: async (sessionId) => {
    const res = await api.get(`/sessions/${sessionId}/messages`);
    set((state) => ({
      messages: { ...state.messages, [sessionId]: res.data.messages },
    }));
  },

  sendMessage: async (sessionId, content) => {
    const clientMessageId = crypto.randomUUID();
    const { emitMessage } = await import("../services/socket");
    await emitMessage(sessionId, content, clientMessageId);
  },

  onMessageReceived: ({ session_id, message }) => {
    set((state) => {
      const msgs = state.messages[session_id] || [];
      // Avoid duplicates
      if (msgs.find((m) => m.id === message.id)) return state;
      return {
        messages: { ...state.messages, [session_id]: [...msgs, message] },
        sessions: state.sessions.map((s) =>
          s.id === session_id
            ? {
                ...s,
                last_message: message,
                unread_count: s.id === state.activeChatId ? 0 : s.unread_count + 1,
              }
            : s
        ),
      };
    });
  },

  onMessageStatus: ({ session_id, message_id, status, at }) => {
    set((state) => ({
      messages: {
        ...state.messages,
        [session_id]: (state.messages[session_id] || []).map((m) =>
          m.id === message_id
            ? {
                ...m,
                delivered_at: status === "delivered" ? at : m.delivered_at,
                read_at: status === "read" ? at : m.read_at,
              }
            : m
        ),
      },
    }));
  },

  setUserOnline: (userId, online) => {
    set((state) => {
      const updated = new Set(state.onlineUsers);
      online ? updated.add(userId) : updated.delete(userId);
      return { onlineUsers: updated };
    });
  },

  createSession: async (participantId) => {
    const res = await api.post("/sessions", { participant_id: participantId });
    const session: Session = { ...res.data, unread_count: 0 };
    set((state) => ({
      sessions: state.sessions.find((s) => s.id === session.id)
        ? state.sessions
        : [session, ...state.sessions],
    }));
    return session;
  },
}));
