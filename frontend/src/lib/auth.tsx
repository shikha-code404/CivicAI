import React, { createContext, useContext, useState } from "react";
import { api, AuthProfile, TOKEN_STORAGE_KEY } from "@/lib/api";

export type UserRole = "citizen" | "officer" | "admin";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  department?: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  login: (email: string, password: string) => Promise<AuthUser>;
  signup: (name: string, email: string, password: string, role?: UserRole) => Promise<AuthUser>;
  requestPasswordReset: (email: string) => Promise<void>;
  loginAsDemoRole: (role: UserRole) => Promise<AuthUser>;
  logout: () => void;
}

const STORAGE_KEY = "civicai_auth_user";

export const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === "true" ||
  (import.meta.env.DEV && import.meta.env.VITE_DEMO_MODE === undefined);

const DEMO_CREDENTIALS: Record<UserRole, { email: string; password: string }> | null = DEMO_MODE ? {
  citizen: { email: "citizen@civicai.demo", password: "CivicAI123!" },
  officer: { email: "officer@civicai.demo", password: "CivicAI123!" },
  admin: { email: "admin@civicai.demo", password: "CivicAI123!" },
} : null;

const AuthContext = createContext<AuthContextValue | null>(null);

function toAuthUser(profile: AuthProfile): AuthUser {
  return {
    id: profile.id,
    name: profile.full_name,
    email: profile.email,
    role: profile.role,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? (JSON.parse(saved) as AuthUser) : null;
    } catch {
      return null;
    }
  });

  const persistSession = (u: AuthUser | null, token?: string | null) => {
    setUser(u);
    try {
      if (u && token) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(u));
        localStorage.setItem(TOKEN_STORAGE_KEY, token);
      } else {
        localStorage.removeItem(STORAGE_KEY);
        localStorage.removeItem(TOKEN_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  };

  const login = async (email: string, password: string): Promise<AuthUser> => {
    const res = await api.login(email.trim(), password);
    const nextUser = toAuthUser(res.user);
    persistSession(nextUser, res.access_token);
    return nextUser;
  };

  const signup = async (
    name: string,
    email: string,
    password: string
  ): Promise<AuthUser> => {
    const res = await api.signup({
      full_name: name.trim(),
      email: email.trim(),
      password,
    });
    const nextUser = toAuthUser(res.user);
    persistSession(nextUser, res.access_token);
    return nextUser;
  };

  const requestPasswordReset = async (email: string): Promise<void> => {
    if (!email.includes("@")) {
      throw new Error("Please enter a valid email address.");
    }
    await new Promise((r) => setTimeout(r, 400));
  };

  const loginAsDemoRole = async (role: UserRole): Promise<AuthUser> => {
    if (!DEMO_CREDENTIALS) throw new Error("Demo sign-in is disabled.");
    const creds = DEMO_CREDENTIALS[role];
    return login(creds.email, creds.password);
  };

  const logout = () => persistSession(null, null);

  return (
    <AuthContext.Provider
      value={{ user, login, signup, requestPasswordReset, loginAsDemoRole, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}

export function getDefaultRouteForRole(role: UserRole): string {
  if (role === "officer") return "/officer";
  if (role === "admin") return "/analytics";
  return "/dashboard";
}
