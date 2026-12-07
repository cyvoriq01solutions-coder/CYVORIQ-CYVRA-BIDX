import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { AuthResult, CodeDeliveryResult, PublicUser, UserRole } from "@cyvra/shared";
import { API_URL, apiFetch, configureApiAuth } from "./api.js";

export interface StoredSession {
  user: PublicUser;
  accessToken: string;
  refreshToken: string;
}

export interface PortalAuthContextValue {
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
  resendOtp: () => Promise<CodeDeliveryResult>;
  refreshMe: () => Promise<PublicUser | null>;
  logout: () => Promise<void>;
  portalPathFor: (role: UserRole, adminKind?: string | null) => string;
}

/** Creates an origin-isolated AuthProvider and useAuth hook for a portal app. */
export function createPortalAuth(opts: {
  storageKey: string;
  otpStubKey?: string;
  portalPathFor: (role: UserRole, adminKind?: string | null) => string;
}) {
  const { storageKey, otpStubKey = `${storageKey}.otpStub`, portalPathFor } = opts;
  const AuthContext = createContext<PortalAuthContextValue | null>(null);

  function loadStored(): StoredSession | null {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? (JSON.parse(raw) as StoredSession) : null;
    } catch {
      return null;
    }
  }

  function saveStored(session: StoredSession | null): void {
    if (!session) {
      localStorage.removeItem(storageKey);
      return;
    }
    localStorage.setItem(storageKey, JSON.stringify(session));
  }

  function AuthProvider({ children }: { children: ReactNode }) {
    const [session, setSession] = useState<StoredSession | null>(null);
    const [ready, setReady] = useState(false);
    const [lastOtpStub, setLastOtpStub] = useState<string | null>(() =>
      sessionStorage.getItem(otpStubKey),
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
        sessionStorage.setItem(otpStubKey, result.otpStub);
        setLastOtpStub(result.otpStub);
      }
      return result.user;
    }, []);

    const clearSession = useCallback(() => {
      setSession(null);
      saveStored(null);
      sessionStorage.removeItem(otpStubKey);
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
      sessionStorage.removeItem(otpStubKey);
      setLastOtpStub(null);
      return user;
    }, []);

    const resendOtp = useCallback(async () => {
      const result = await apiFetch<CodeDeliveryResult>("/api/v1/auth/otp/resend", {
        method: "POST",
      });
      if (result.otpStub) {
        sessionStorage.setItem(otpStubKey, result.otpStub);
        setLastOtpStub(result.otpStub);
      }
      return result;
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
          // Clear client session even if server logout fails.
        }
      }
      clearSession();
    }, [clearSession]);

    const value = useMemo<PortalAuthContextValue>(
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
        resendOtp,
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
        resendOtp,
        refreshMe,
        logout,
      ],
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
  }

  function useAuth(): PortalAuthContextValue {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error("useAuth must be used within AuthProvider");
    return ctx;
  }

  return { AuthProvider, useAuth, portalPathFor };
}
