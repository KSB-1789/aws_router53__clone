"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { api } from "@/lib/api";
import type {
  AWSConsoleContext,
  AuthSession,
  FlashNotification,
} from "@/types/route53";

interface ConsoleContextValue {
  session: AuthSession | null;
  authReady: boolean;
  awsContext: AWSConsoleContext | null;
  darkMode: boolean;
  sidebarOpen: boolean;
  notifications: FlashNotification[];
  signIn: (session: AuthSession) => void;
  signOut: () => void;
  toggleDarkMode: () => void;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  notify: (n: Omit<FlashNotification, "id">) => void;
  dismissNotification: (id: string) => void;
  refreshAwsContext: () => Promise<void>;
}

const SESSION_KEY = "aws_r53_clone_session_v1";
const THEME_KEY = "aws_r53_clone_theme_v1";

const ConsoleContext = createContext<ConsoleContextValue | null>(null);

export function ConsoleProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [awsContext, setAwsContext] = useState<AWSConsoleContext | null>(null);
  const [darkMode, setDarkMode] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [notifications, setNotifications] = useState<FlashNotification[]>([]);

  const refreshAwsContext = useCallback(async () => {
    try {
      const ctx = await api.getAwsContext();
      setAwsContext(ctx);
    } catch {
      // Backend might still be starting; shell gracefully falls back to session values
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const savedSession = window.localStorage.getItem(SESSION_KEY);
        if (savedSession) {
          setSession(JSON.parse(savedSession));
        }
        const savedTheme = window.localStorage.getItem(THEME_KEY);
        const isDark = savedTheme === "dark";
        setDarkMode(isDark);
        document.documentElement.classList.toggle("dark", isDark);
      } catch {
        // Ignore storage parse errors
      } finally {
        setAuthReady(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!session) return;
    let active = true;
    api
      .getAwsContext()
      .then((ctx) => {
        if (active) setAwsContext(ctx);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [session]);

  const signIn = useCallback((nextSession: AuthSession) => {
    setSession(nextSession);
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));
  }, []);

  const signOut = useCallback(() => {
    setSession(null);
    window.localStorage.removeItem(SESSION_KEY);
    setNotifications([]);
  }, []);

  const toggleDarkMode = useCallback(() => {
    setDarkMode((prev) => {
      const next = !prev;
      window.localStorage.setItem(THEME_KEY, next ? "dark" : "light");
      document.documentElement.classList.toggle("dark", next);
      return next;
    });
  }, []);

  const toggleSidebar = useCallback(() => {
    setSidebarOpen((prev) => !prev);
  }, []);

  const dismissNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback((n: Omit<FlashNotification, "id">) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setNotifications((prev) => [{ ...n, id }, ...prev].slice(0, 4));
    if (n.type !== "error") {
      setTimeout(() => {
        setNotifications((prev) => prev.filter((item) => item.id !== id));
      }, 6500);
    }
  }, []);

  return (
    <ConsoleContext.Provider
      value={{
        session,
        authReady,
        awsContext,
        darkMode,
        sidebarOpen,
        notifications,
        signIn,
        signOut,
        toggleDarkMode,
        toggleSidebar,
        setSidebarOpen,
        notify,
        dismissNotification,
        refreshAwsContext,
      }}
    >
      {children}
    </ConsoleContext.Provider>
  );
}

export function useConsole() {
  const ctx = useContext(ConsoleContext);
  if (!ctx) {
    throw new Error("useConsole must be used inside ConsoleProvider");
  }
  return ctx;
}
