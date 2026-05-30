"use client";

import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";

interface AuthUser {
  id: number;
  username: string;
  points: number;
  role?: string;
}

interface AuthState {
  token: string | null;
  user: AuthUser | null;
  loggedIn: boolean;
  loading: boolean;
  isAdmin: boolean;
}

interface AuthContextType extends AuthState {
  loginAction: (token: string, user: AuthUser) => void;
  logoutAction: () => void;
  refreshPoints: (points: number) => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    token: null,
    user: null,
    loggedIn: false,
    loading: true,
    isAdmin: false,
  });

  // Restore session on mount & sync latest points from server
  useEffect(() => {
    const token = localStorage.getItem("token");
    const userStr = localStorage.getItem("user");
    if (token && userStr) {
      try {
        const cached = JSON.parse(userStr) as AuthUser;
        setState({ token, user: cached, loggedIn: true, loading: true, isAdmin: cached.role === "admin" });
        // 异步从服务端同步最新积分
        const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:8000";
        fetch(`${API_BASE}/api/user/info`, {
          headers: { Authorization: `Bearer ${token}` },
          credentials: "include",
        }).then((r) => r.json()).then((data) => {
          if (data.code === 0 && data.data) {
            const fresh: AuthUser = {
              id: data.data.id,
              username: data.data.username,
              points: data.data.points,
              role: data.data.role,
            };
            localStorage.setItem("user", JSON.stringify(fresh));
            setState({ token, user: fresh, loggedIn: true, loading: false, isAdmin: fresh.role === "admin" });
          } else {
            setState((s) => ({ ...s, loading: false }));
          }
        }).catch(() => {
          setState((s) => ({ ...s, loading: false }));
        });
      } catch {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        setState((s) => ({ ...s, loading: false }));
      }
    } else {
      setState((s) => ({ ...s, loading: false }));
    }
  }, []);

  const loginAction = useCallback((token: string, user: AuthUser) => {
    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(user));
    setState({ token, user, loggedIn: true, loading: false, isAdmin: user.role === "admin" });
  }, []);

  const logoutAction = useCallback(() => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setState({ token: null, user: null, loggedIn: false, loading: false, isAdmin: false });
  }, []);

  const refreshPoints = useCallback((points: number) => {
    setState((prev) => {
      if (!prev.user) return prev;
      const newUser = { ...prev.user, points };
      localStorage.setItem("user", JSON.stringify(newUser));
      return { ...prev, user: newUser };
    });
  }, []);

  return (
    <AuthContext value={{ ...state, loginAction, logoutAction, refreshPoints }}>
      {children}
    </AuthContext>
  );
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
