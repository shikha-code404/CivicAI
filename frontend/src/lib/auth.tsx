import React, { createContext, useContext, useState } from "react";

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
  login: (email: string, password: string, role?: UserRole) => Promise<AuthUser>;
  signup: (name: string, email: string, password: string, role: UserRole) => Promise<AuthUser>;
  requestPasswordReset: (email: string) => Promise<void>;
  loginAsDemoRole: (role: UserRole) => AuthUser;
  logout: () => void;
}

const STORAGE_KEY = "civicai_auth_user";

const DEMO_USERS: Record<UserRole, AuthUser> = {
  citizen: {
    id: "demo-citizen-1",
    name: "Aarav Sharma",
    email: "citizen@civicai.demo",
    role: "citizen",
  },
  officer: {
    id: "demo-officer-1",
    name: "Eng. Rajesh Verma",
    email: "officer@civicai.demo",
    role: "officer",
    department: "Roads & Highways",
  },
  admin: {
    id: "demo-admin-1",
    name: "Dr. Meera Iyer",
    email: "admin@civicai.demo",
    role: "admin",
    department: "Municipal Commissioner Office",
  },
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? (JSON.parse(saved) as AuthUser) : null;
    } catch {
      return null;
    }
  });

  const persistUser = (u: AuthUser | null) => {
    setUser(u);
    try {
      if (u) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(u));
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  };

  const login = async (email: string, password: string, role?: UserRole): Promise<AuthUser> => {
    if (!email.includes("@") || password.length < 6) {
      throw new Error("Please enter a valid email and a password of at least 6 characters.");
    }
    const inferredRole: UserRole =
      role ||
      (email.toLowerCase().includes("admin")
        ? "admin"
        : email.toLowerCase().includes("officer")
        ? "officer"
        : "citizen");

    const nextUser: AuthUser = {
      ...DEMO_USERS[inferredRole],
      email: email.trim(),
      name:
        email.toLowerCase() === DEMO_USERS[inferredRole].email
          ? DEMO_USERS[inferredRole].name
          : email.split("@")[0].replace(/[._-]/g, " ").replace(/\b\w/g, (l) => l.toUpperCase()),
    };
    persistUser(nextUser);
    return nextUser;
  };

  const signup = async (
    name: string,
    email: string,
    password: string,
    role: UserRole
  ): Promise<AuthUser> => {
    if (name.trim().length < 2) throw new Error("Name must be at least 2 characters.");
    if (!email.includes("@")) throw new Error("Please enter a valid email address.");
    if (password.length < 6) throw new Error("Password must be at least 6 characters.");

    const nextUser: AuthUser = {
      id: `user-${Date.now()}`,
      name: name.trim(),
      email: email.trim(),
      role,
      department: role === "officer" ? "Public Works" : undefined,
    };
    persistUser(nextUser);
    return nextUser;
  };

  const requestPasswordReset = async (email: string): Promise<void> => {
    if (!email.includes("@")) {
      throw new Error("Please enter a valid email address.");
    }
    // Demo mode confirmation
    await new Promise((r) => setTimeout(r, 400));
  };

  const loginAsDemoRole = (role: UserRole): AuthUser => {
    const demo = DEMO_USERS[role];
    persistUser(demo);
    return demo;
  };

  const logout = () => persistUser(null);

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
