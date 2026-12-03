"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { authApi } from "@/lib/api/auth";
import type {
  AuthOrganizationView,
  AuthProfileView,
  AuthSessionResponse,
  LoginWithPasswordInput,
  SignupCustomerInput,
} from "@/types/auth";

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

export interface AuthContextValue {
  status: AuthStatus;
  user: AuthProfileView | null;
  organization: AuthOrganizationView | null;
  accessToken: string | null;
  login: (input: LoginWithPasswordInput) => Promise<AuthSessionResponse>;
  signup: (input: SignupCustomerInput) => Promise<AuthSessionResponse>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<boolean>;
}

interface SessionRouteSuccessResponse {
  authenticated: true;
  accessToken: string;
  user: AuthProfileView;
  organization: AuthOrganizationView;
  expiresAt?: number | null | undefined;
}

interface SessionRouteFailureResponse {
  authenticated: false;
}

type SessionRouteResponse =
  | SessionRouteSuccessResponse
  | SessionRouteFailureResponse;

const REFRESH_LEAD_SECONDS = 60;
const MIN_REFRESH_DELAY_MS = 5_000;
const MAX_TIMEOUT_MS = 2_147_000_000;

const AuthContext = createContext<AuthContextValue | null>(null);

function parseJwtExpSeconds(token: string): number | null {
  const parts = token.split(".");
  const payloadSegment = parts[1];
  if (!payloadSegment) {
    return null;
  }

  try {
    const normalized = payloadSegment.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized.padEnd(
      normalized.length + ((4 - (normalized.length % 4)) % 4),
      "="
    );
    const decoded = atob(padded);
    const parsed = JSON.parse(decoded) as { exp?: unknown };
    return typeof parsed.exp === "number" && Number.isFinite(parsed.exp)
      ? parsed.exp
      : null;
  } catch {
    return null;
  }
}

async function persistSessionCookies(
  session: AuthSessionResponse["session"]
): Promise<void> {
  const response = await fetch("/api/auth/session", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      access_token: session.access_token,
      refresh_token: session.refresh_token,
      expires_in: session.expires_in,
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Failed to establish browser auth session");
  }
}

/**
 * Provides global authenticated user/organization state, HttpOnly cookie hydration,
 * and proactive token refresh scheduling across the application.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<AuthProfileView | null>(null);
  const [organization, setOrganization] =
    useState<AuthOrganizationView | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);

  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshInFlightRef = useRef<Promise<boolean> | null>(null);
  const scheduleRefreshRef = useRef<
    (expiresAtSeconds: number | null) => void
  >(() => undefined);

  const clearRefreshTimer = useCallback((): void => {
    if (refreshTimerRef.current !== null) {
      clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }
  }, []);

  const clearAuthState = useCallback((): void => {
    clearRefreshTimer();
    setStatus("unauthenticated");
    setUser(null);
    setOrganization(null);
    setAccessToken(null);
  }, [clearRefreshTimer]);

  const applyAuthenticatedState = useCallback(
    (
      nextAccessToken: string,
      nextUser: AuthProfileView,
      nextOrganization: AuthOrganizationView,
      explicitExpiresAt?: number | null
    ): void => {
      setStatus("authenticated");
      setUser(nextUser);
      setOrganization(nextOrganization);
      setAccessToken(nextAccessToken);

      const resolvedExpiresAt =
        explicitExpiresAt ?? parseJwtExpSeconds(nextAccessToken);
      scheduleRefreshRef.current(resolvedExpiresAt);
    },
    []
  );

  const executeSessionFetch = useCallback(
    async (forceRefresh: boolean): Promise<boolean> => {
      const endpoint = forceRefresh
        ? "/api/auth/session?refresh=1"
        : "/api/auth/session";
      try {
        const response = await fetch(endpoint, {
          method: "GET",
          headers: { Accept: "application/json" },
          cache: "no-store",
        });

        if (!response.ok) {
          clearAuthState();
          return false;
        }

        const data = (await response.json()) as SessionRouteResponse;
        if (!data.authenticated) {
          clearAuthState();
          return false;
        }

        applyAuthenticatedState(
          data.accessToken,
          data.user,
          data.organization,
          data.expiresAt ?? null
        );
        return true;
      } catch {
        clearAuthState();
        return false;
      }
    },
    [applyAuthenticatedState, clearAuthState]
  );

  const refreshSession = useCallback((): Promise<boolean> => {
    if (refreshInFlightRef.current) {
      return refreshInFlightRef.current;
    }

    const promise = executeSessionFetch(true).finally(() => {
      refreshInFlightRef.current = null;
    });
    refreshInFlightRef.current = promise;
    return promise;
  }, [executeSessionFetch]);

  useEffect(() => {
    scheduleRefreshRef.current = (expiresAtSeconds: number | null): void => {
      clearRefreshTimer();
      if (expiresAtSeconds === null || !Number.isFinite(expiresAtSeconds)) {
        return;
      }

      const targetMs = (expiresAtSeconds - REFRESH_LEAD_SECONDS) * 1000;
      const rawDelayMs = targetMs - Date.now();
      const delayMs = Math.min(
        Math.max(rawDelayMs, MIN_REFRESH_DELAY_MS),
        MAX_TIMEOUT_MS
      );

      refreshTimerRef.current = setTimeout(() => {
        void refreshSession();
      }, delayMs);
    };
  }, [clearRefreshTimer, refreshSession]);

  useEffect(() => {
    let active = true;

    async function hydrate(): Promise<void> {
      try {
        const response = await fetch("/api/auth/session", {
          method: "GET",
          headers: { Accept: "application/json" },
          cache: "no-store",
        });

        if (!active) {
          return;
        }

        if (!response.ok) {
          clearAuthState();
          return;
        }

        const data = (await response.json()) as SessionRouteResponse;
        if (!active) {
          return;
        }

        if (!data.authenticated) {
          clearAuthState();
          return;
        }

        applyAuthenticatedState(
          data.accessToken,
          data.user,
          data.organization,
          data.expiresAt ?? null
        );
      } catch {
        if (active) {
          clearAuthState();
        }
      }
    }

    void hydrate();

    return () => {
      active = false;
      clearRefreshTimer();
    };
  }, [applyAuthenticatedState, clearAuthState, clearRefreshTimer]);

  const login = useCallback(
    async (input: LoginWithPasswordInput): Promise<AuthSessionResponse> => {
      const result = await authApi.login(input);
      await persistSessionCookies(result.session);
      const fallbackExpiresAt =
        result.session.expires_at ??
        Math.floor(Date.now() / 1000) + result.session.expires_in;
      applyAuthenticatedState(
        result.session.access_token,
        result.user,
        result.organization,
        fallbackExpiresAt
      );
      return result;
    },
    [applyAuthenticatedState]
  );

  const signup = useCallback(
    async (input: SignupCustomerInput): Promise<AuthSessionResponse> => {
      const result = await authApi.signup(input);
      await persistSessionCookies(result.session);
      const fallbackExpiresAt =
        result.session.expires_at ??
        Math.floor(Date.now() / 1000) + result.session.expires_in;
      applyAuthenticatedState(
        result.session.access_token,
        result.user,
        result.organization,
        fallbackExpiresAt
      );
      return result;
    },
    [applyAuthenticatedState]
  );

  const logout = useCallback(async (): Promise<void> => {
    try {
      await fetch("/api/auth/session", {
        method: "DELETE",
        cache: "no-store",
      });
    } finally {
      clearAuthState();
    }
  }, [clearAuthState]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      organization,
      accessToken,
      login,
      signup,
      logout,
      refreshSession,
    }),
    [
      status,
      user,
      organization,
      accessToken,
      login,
      signup,
      logout,
      refreshSession,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/**
 * Reads the current authentication state and session actions from AuthProvider.
 */
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
