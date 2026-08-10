import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { AuthResult, PublicUser, UserRole } from "@cyvra/shared";
import { apiFetch, configureApiAuth, API_URL } from "../lib/api.js";

const STORAGE_KEY = "cyvoriq.auth.v1";
const OTP_STUB_KEY = "cyvoriq.otpStub.v1";

interface StoredSession {
  user: PublicUser;
  accessToken: string;
  refreshToken: string;
}

interface AuthContextValue {
  user: PublicUser | null;
  accessToken: string | null;
  ready: boolean;
  lastOtpStub: string | null;
  login: (email: string, password: string) => Promise<PublicUser>;
  loginAdmin: (email: string, password: string) => Promise<PublicUser>;
  register: (input: {
    email: string;
    password: string;
    role: "INDIVIDUAL" | "BUYER" | "SELLER" | "CORPORATE";
    phone?: string;
  }) => Promise<AuthResult>;
  registerAdmin: (email: string, password: string) => Promise<AuthResult>;
  verifyOtp: (code: string) => Promise<PublicUser>;
  refreshMe: () => Promise<PublicUser | null>;
  logout: () => Promise<void>;
  portalPathFor: (role: UserRole, adminKind?: string | null) => string;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function loadStored(): StoredSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredSession;
  } catch {
    return null;
  }
}

function saveStored(session: StoredSession | null) {
  if (!session) {
    localStorage.removeItem(STORAGE_KEY);
    return;
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

export function portalPathFor(role: UserRole, _adminKind?: string | null): string {
  switch (role) {
    case "ADMIN":
    case "ACCOUNTS":
      return "/admin";
    case "CORPORATE":
      return "/corporate";
    case "INDIVIDUAL":
    case "BUYER":
    case "SELLER":
    default:
      return "/app";
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<StoredSession | null>(null);
  const [ready, setReady] = useState(false);
  const [lastOtpStub, setLastOtpStub] = useState<string | null>(() =>
    sessionStorage.getItem(OTP_STUB_KEY),
  );

  const applySession = useCallback((result: AuthResult) => {
    const next: StoredSession = {
      user: result.user,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    };
    setSession(next);
    saveStored(next);
    if (result.otpStub) {
      sessionStorage.setItem(OTP_STUB_KEY, result.otpStub);
      setLastOtpStub(result.otpStub);
    }
    return result.user;
  }, []);

  const clearSession = useCallback(() => {
    setSession(null);
    saveStored(null);
    sessionStorage.removeItem(OTP_STUB_KEY);
    setLastOtpStub(null);
  }, []);

  const refreshAccessToken = useCallback(async () => {
    const current = loadStored();
    if (!current?.refreshToken) {
      clearSession();
      return null;
    }
    try {
      const res = await fetch(`${API_URL}/api/v1/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: current.refreshToken }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        clearSession();
        return null;
      }
      const data = json.data as AuthResult;
      applySession(data);
      return data.accessToken;
    } catch {
      clearSession();
      return null;
    }
  }, [applySession, clearSession]);

  useEffect(() => {
    configureApiAuth({
      getAccessToken: () => loadStored()?.accessToken ?? null,
      refreshAccessToken,
    });
  }, [refreshAccessToken]);

  useEffect(() => {
    const stored = loadStored();
    if (!stored) {
      setReady(true);
      return;
    }
    setSession(stored);
    (async () => {
      try {
        const me = await apiFetch<PublicUser>("/api/v1/auth/me");
        setSession((prev) => (prev ? { ...prev, user: me } : prev));
        saveStored({ ...stored, user: me });
      } catch {
        const token = await refreshAccessToken();
        if (!token) clearSession();
      } finally {
        setReady(true);
      }
    })();
  }, [clearSession, refreshAccessToken]);

  const login = useCallback(
    async (email: string, password: string) => {
      const result = await apiFetch<AuthResult>(
        "/api/v1/auth/login",
        { method: "POST", body: JSON.stringify({ email, password }) },
        { auth: false },
      );
      return applySession(result);
    },
    [applySession],
  );

  const loginAdmin = useCallback(
    async (email: string, password: string) => {
      const result = await apiFetch<AuthResult>(
        "/api/v1/auth/admin/login",
        { method: "POST", body: JSON.stringify({ email, password }) },
        { auth: false },
      );
      return applySession(result);
    },
    [applySession],
  );

  const register = useCallback(
    async (input: {
      email: string;
      password: string;
      role: "INDIVIDUAL" | "BUYER" | "SELLER" | "CORPORATE";
      phone?: string;
    }) => {
      const result = await apiFetch<AuthResult>(
        "/api/v1/auth/register",
        { method: "POST", body: JSON.stringify(input) },
        { auth: false },
      );
      applySession(result);
      return result;
    },
    [applySession],
  );

  const registerAdmin = useCallback(
    async (email: string, password: string) => {
      const result = await apiFetch<AuthResult>(
        "/api/v1/auth/admin/register",
        { method: "POST", body: JSON.stringify({ email, password }) },
        { auth: false },
      );
      applySession(result);
      return result;
    },
    [applySession],
  );

  const verifyOtp = useCallback(async (code: string) => {
    const user = await apiFetch<PublicUser>("/api/v1/auth/otp/verify", {
      method: "POST",
      body: JSON.stringify({ code }),
    });
    setSession((prev) => {
      if (!prev) return prev;
      const next = { ...prev, user };
      saveStored(next);
      return next;
    });
    sessionStorage.removeItem(OTP_STUB_KEY);
    setLastOtpStub(null);
    return user;
  }, []);

  const refreshMe = useCallback(async () => {
    try {
      const me = await apiFetch<PublicUser>("/api/v1/auth/me");
      setSession((prev) => {
        if (!prev) return prev;
        const next = { ...prev, user: me };
        saveStored(next);
        return next;
      });
      return me;
    } catch {
      return null;
    }
  }, []);

  const logout = useCallback(async () => {
    const current = loadStored();
    if (current?.refreshToken) {
      try {
        await apiFetch(
          "/api/v1/auth/logout",
          {
            method: "POST",
            body: JSON.stringify({ refreshToken: current.refreshToken }),
          },
          { auth: false },
        );
      } catch {
        // still clear local session
      }
    }
    clearSession();
  }, [clearSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      accessToken: session?.accessToken ?? null,
      ready,
      lastOtpStub,
      login,
      loginAdmin,
      register,
      registerAdmin,
      verifyOtp,
      refreshMe,
      logout,
      portalPathFor,
    }),
    [
      session,
      ready,
      lastOtpStub,
      login,
      loginAdmin,
      register,
      registerAdmin,
      verifyOtp,
      refreshMe,
      logout,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
