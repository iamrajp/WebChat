import { create } from "zustand";
import api from "../services/api";

interface UserProfile {
  id: string;
  email: string;
  username: string;
  display_name: string;
}

interface AuthState {
  accessToken: string | null;
  user: UserProfile | null;
  isAuthenticated: boolean;
  setAccessToken: (token: string) => void;
  setUser: (user: UserProfile) => void;
  login: (email: string, password: string) => Promise<void>;
  register: (
    email: string,
    username: string,
    display_name: string,
    password: string
  ) => Promise<void>;
  logout: () => Promise<void>;
  loadProfile: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  accessToken: null,
  user: null,
  isAuthenticated: false,

  setAccessToken: (token) => set({ accessToken: token, isAuthenticated: !!token }),
  setUser: (user) => set({ user }),

  login: async (email, password) => {
    const res = await api.post("/auth/login", { email, password });
    const token: string = res.data.access_token;
    set({ accessToken: token, isAuthenticated: true });
    await get().loadProfile();
  },

  register: async (email, username, display_name, password) => {
    await api.post("/auth/register", { email, username, display_name, password });
    await get().login(email, password);
  },

  logout: async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      // ignore
    }
    set({ accessToken: null, user: null, isAuthenticated: false });
    const { disconnectSocket } = await import("../services/socket");
    disconnectSocket();
  },

  loadProfile: async () => {
    const res = await api.get("/users/me");
    set({ user: res.data });
  },
}));
