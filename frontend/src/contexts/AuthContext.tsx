// ── Authentication context: Manages user state and auth functions
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export interface AuthUser {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  studentId?: string;
  program?: string;
  role: "student" | "admin";
}

interface AuthContextType {
  user: AuthUser | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: RegisterData) => Promise<void>;
  logout: () => void;
}

export interface RegisterData {
  firstName: string;
  lastName: string;
  email: string;
  studentId?: string;
  program?: string;
  adminCode?: string;
  password: string;
  confirmPassword: string;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(
    localStorage.getItem("usiu_token")
  );
  const [isLoading, setIsLoading] = useState(true);

  // On mount, verify stored token
  useEffect(() => {
    const storedToken = localStorage.getItem("usiu_token");
    if (!storedToken) {
      setIsLoading(false);
      return;
    }
    fetch("/api/auth/me", {
      headers: { Authorization: `Bearer ${storedToken}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setUser(data);
        else {
          localStorage.removeItem("usiu_token");
          setToken(null);
        }
      })
      .catch(() => {
        localStorage.removeItem("usiu_token");
        setToken(null);
      })
      .finally(() => setIsLoading(false));
  }, []);

  const login = async (email: string, password: string) => {
  const res = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Login failed");

  localStorage.setItem("usiu_token", data.token);
  setToken(data.token);
  setUser(data.user);

  // Redirect based on role
  if (data.user.role === "admin") {
    window.location.href = "/admin";
  } else {
    window.location.href = "/";
    // Students go straight to the chatbot
  }
};

  const register = async (formData: RegisterData) => {
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(formData),
    });

    const data = await res.json();
    if (!res.ok) {
      // Return field-specific errors if available
      if (data.details) {
        const firstError = Object.values(data.details)[0] as string[];
        throw new Error(firstError[0] || data.error);
      }
      throw new Error(data.error || "Registration failed");
    }

    localStorage.setItem("usiu_token", data.token);
    setToken(data.token);
    setUser(data.user);
    if (data.user.role === "admin") {
    window.location.href = "/admin";
  } else {
    window.location.href = "/";
    // Students go straight to the chatbot
  }
      };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    localStorage.removeItem("usiu_token");
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, isLoading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
