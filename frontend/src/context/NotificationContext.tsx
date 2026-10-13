"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { AlertItem, api } from "@/lib/api";

interface NotificationContextType {
  alerts: AlertItem[];
  unreadCount: number;
  toast: AlertItem | null;
  clearToast: () => void;
  markAsRead: (id: number) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  refreshAlerts: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType>({
  alerts: [],
  unreadCount: 0,
  toast: null,
  clearToast: () => {},
  markAsRead: async () => {},
  markAllAsRead: async () => {},
  refreshAlerts: async () => {},
});

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [toast, setToast] = useState<AlertItem | null>(null);

  const refreshAlerts = useCallback(async () => {
    try {
      const data = await api.getAlerts(false);
      setAlerts(data);
    } catch {
      // Fallback silently if offline or initializing
    }
  }, []);

  const markAsRead = async (id: number) => {
    try {
      await api.markAlertRead(id);
      setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, is_read: true } : a)));
    } catch (e) {
      console.error(e);
    }
  };

  const markAllAsRead = async () => {
    try {
      await api.markAllAlertsRead();
      setAlerts((prev) => prev.map((a) => ({ ...a, is_read: true })));
    } catch (e) {
      console.error(e);
    }
  };

  const clearToast = () => setToast(null);

  useEffect(() => {
    refreshAlerts();

    // Setup Server-Sent Events (SSE) for live push alerts
    const apiBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";
    let eventSource: EventSource | null = null;

    try {
      eventSource = new EventSource(`${apiBase}/alerts/stream`);
      
      eventSource.addEventListener("alert", (event) => {
        try {
          const newAlert: AlertItem = JSON.parse(event.data);
          setAlerts((prev) => [newAlert, ...prev]);
          setToast(newAlert);
        } catch (err) {
          console.error("Failed to parse incoming SSE alert", err);
        }
      });

      eventSource.onerror = () => {
        // SSE disconnected, fallback gracefully to periodic polling
        if (eventSource) {
          eventSource.close();
        }
      };
    } catch {
      // EventSource not supported or blocked
    }

    // Backup polling every 60 seconds
    const interval = setInterval(refreshAlerts, 60000);

    return () => {
      clearInterval(interval);
      if (eventSource) eventSource.close();
    };
  }, [refreshAlerts]);

  const unreadCount = alerts.filter((a) => !a.is_read).length;

  return (
    <NotificationContext.Provider
      value={{
        alerts,
        unreadCount,
        toast,
        clearToast,
        markAsRead,
        markAllAsRead,
        refreshAlerts,
      }}
    >
      {children}
      {/* Toast Notification Banner */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 max-w-md w-full bg-slate-900 border border-amber-500/50 shadow-2xl rounded-xl p-4 flex items-start space-x-3 animate-bounce">
          <div className="w-3 h-3 rounded-full bg-amber-400 mt-1 flex-shrink-0 animate-pulse" />
          <div className="flex-1">
            <h4 className="text-sm font-semibold text-slate-100">{toast.title}</h4>
            <p className="text-xs text-slate-300 mt-1">{toast.message}</p>
          </div>
          <button
            onClick={clearToast}
            className="text-slate-400 hover:text-slate-100 text-xs px-2 py-1 rounded bg-slate-800"
          >
            Dismiss
          </button>
        </div>
      )}
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => useContext(NotificationContext);

