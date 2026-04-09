import { useEffect, useState } from "react";
import { getSocket } from "../services/socket";
import { useAuthStore } from "../store/authStore";

export function ConnectionStatus() {
  const [connected, setConnected] = useState(true);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  useEffect(() => {
    if (!isAuthenticated) return;

    let socket: ReturnType<typeof getSocket> | null = null;
    try {
      socket = getSocket();
    } catch {
      return;
    }

    const onDisconnect = () => setConnected(false);
    const onConnect = () => setConnected(true);

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    setConnected(socket.connected);

    return () => {
      socket?.off("connect", onConnect);
      socket?.off("disconnect", onDisconnect);
    };
  }, [isAuthenticated]);

  if (connected) return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-50 bg-yellow-400 text-yellow-900 text-center py-1 text-sm font-medium">
      Reconnecting…
    </div>
  );
}
