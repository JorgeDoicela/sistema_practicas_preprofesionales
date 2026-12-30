"use client";

import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";
import { API_URL } from "@/lib/api-base";
import { AUTH_TOKEN_UPDATED_EVENT } from "@/services/auth.service";
import { toast } from "sonner";
import { Bell } from "lucide-react";

interface SocketContextType {
  socket: Socket | null;
  connected: boolean;
}

const SocketContext = createContext<SocketContextType>({
  socket: null,
  connected: false,
});

export const useSocket = () => useContext(SocketContext);

export const SocketProvider = ({ children }: { children: React.ReactNode }) => {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const activeTokenRef = useRef<string | null>(null);

  useEffect(() => {
    const teardown = () => {
      if (socketRef.current) {
        socketRef.current.off("connect");
        socketRef.current.off("disconnect");
        socketRef.current.off("newNotification");
        socketRef.current.close();
        socketRef.current = null;
      }
      activeTokenRef.current = null;
      setSocket(null);
      setConnected(false);
    };

    const handleAuthChange = () => {
      const token = localStorage.getItem("token");
      if (!token) {
        teardown();
        return;
      }

      if (socketRef.current && activeTokenRef.current === token) {
        setSocket(socketRef.current);
        setConnected(socketRef.current.connected);
        return;
      }

      if (socketRef.current) {
        teardown();
      }

      const socketUrl = API_URL.replace("/api", "");
      const newSocket = io(`${socketUrl}/notifications`, {
        auth: { token },
        transports: ["polling", "websocket"],
        reconnectionAttempts: 5,
        reconnectionDelay: 2000,
      });

      newSocket.on("connect", () => {
        setConnected(true);
      });

      newSocket.on("disconnect", () => {
        setConnected(false);
      });

      newSocket.on("newNotification", (data: any) => {
        toast(data.title || "Nueva notificación", {
          description: data.message,
          icon: <Bell className="w-4 h-4 text-[#C5A059]" />,
          duration: 8000,
          action: data.link ? {
            label: "Ver",
            onClick: () => window.location.href = data.link
          } : undefined
        });
      });

      activeTokenRef.current = token;
      socketRef.current = newSocket;
      setSocket(newSocket);
    };

    window.addEventListener(AUTH_TOKEN_UPDATED_EVENT, handleAuthChange);
    window.addEventListener("storage", handleAuthChange);
    handleAuthChange();

    return () => {
      window.removeEventListener(AUTH_TOKEN_UPDATED_EVENT, handleAuthChange);
      window.removeEventListener("storage", handleAuthChange);
      teardown();
    };
  }, []);

  return (
    <SocketContext.Provider value={{ socket, connected }}>
      {children}
    </SocketContext.Provider>
  );
};
