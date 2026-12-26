import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiFetch, getStoredToken, setStoredToken } from "@/lib/api";
import type { UserProfile, UserRole } from "@/types";

interface AuthResponse {
  access_token: string;
  token_type: string;
  user: UserProfile;
}

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  backendOnline: boolean;
  authError: string | null;
  login: (email: string, password: string) => Promise<UserProfile>;
  register: (params: {
    email: string;
    password: string;
    full_name: string;
    role: "traveller" | "provider";
    service_name?: string;
  }) => Promise<UserProfile>;
  demoLogin: (role: UserRole) => Promise<UserProfile>;
  logout: () => void;
  checkBackend: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [backendOnline, setBackendOnline] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const checkBackend = useCallback(async () => {
    try {
      await apiFetch("/health");
      setBackendOnline(true);
      return true;
    } catch {
      setBackendOnline(false);
      return false;
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const online = await checkBackend();
      const token = getStoredToken();
      if (online && token) {
        try {
          const data = await apiFetch<{ user: UserProfile }>("/api/auth/me");
          if (active) setUser(data.user);
        } catch {
          setStoredToken(null);
          if (active) setUser(null);
        }
      }
      if (active) setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [checkBackend]);

  const login = async (email: string, password: string) => {
    setAuthError(null);
    const data = await apiFetch<AuthResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    setStoredToken(data.access_token);
    setUser(data.user);
    setBackendOnline(true);
    return data.user;
  };

  const register = async (params: {
    email: string;
    password: string;
    full_name: string;
    role: "traveller" | "provider";
    service_name?: string;
  }) => {
    setAuthError(null);
    const data = await apiFetch<AuthResponse>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(params),
    });
    setStoredToken(data.access_token);
    setUser(data.user);
    setBackendOnline(true);
    return data.user;
  };

  const demoLogin = async (role: UserRole) => {
    setAuthError(null);
    const data = await apiFetch<AuthResponse>("/api/auth/demo-login", {
      method: "POST",
      body: JSON.stringify({ role }),
    });
    setStoredToken(data.access_token);
    setUser(data.user);
    setBackendOnline(true);
    return data.user;
  };

  const logout = () => {
    setStoredToken(null);
    setUser(null);
    setAuthError(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        backendOnline,
        authError,
        login,
        register,
        demoLogin,
        logout,
        checkBackend,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
