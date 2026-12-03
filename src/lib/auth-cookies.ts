import type { AuthUserRole } from "@/types/auth";

export const ACCESS_TOKEN_COOKIE = "dh_access_token";
export const REFRESH_TOKEN_COOKIE = "dh_refresh_token";

/** Default refresh cookie lifetime (30 days in seconds) when expires_in only governs access JWT. */
export const DEFAULT_REFRESH_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export interface SessionCookieOptions {
  httpOnly: true;
  sameSite: "lax";
  path: "/";
  secure: boolean;
  maxAge?: number;
}

/**
 * Returns standard HttpOnly SameSite=Lax cookie attributes for auth session cookies.
 */
export function getSessionCookieOptions(maxAgeSeconds?: number): SessionCookieOptions {
  const options: SessionCookieOptions = {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
  };

  if (typeof maxAgeSeconds === "number" && Number.isFinite(maxAgeSeconds) && maxAgeSeconds >= 0) {
    options.maxAge = Math.floor(maxAgeSeconds);
  }

  return options;
}

/**
 * Returns the default landing route for a given authenticated role.
 */
export function getDefaultRouteForRole(role: AuthUserRole): "/admin" | "/dashboard" {
  return role === "admin" ? "/admin" : "/dashboard";
}

function isSafeInternalPath(candidate: string): boolean {
  if (!candidate.startsWith("/") || candidate.startsWith("//")) {
    return false;
  }
  if (candidate.includes("\\") || /[\u0000-\u001F\u007F]/.test(candidate)) {
    return false;
  }
  try {
    const parsed = new URL(candidate, "http://localhost");
    return parsed.origin === "http://localhost" && parsed.pathname.startsWith("/");
  } catch {
    return false;
  }
}

/**
 * Resolves a safe post-login redirect destination, blocking open redirects
 * and preventing non-admin users from redirecting into `/admin` routes.
 */
export function resolvePostLoginRoute(
  role: AuthUserRole,
  nextParam?: string | null
): string {
  const fallback = getDefaultRouteForRole(role);
  if (!nextParam) {
    return fallback;
  }

  const trimmed = nextParam.trim();
  if (trimmed.length === 0 || !isSafeInternalPath(trimmed)) {
    return fallback;
  }

  const parsed = new URL(trimmed, "http://localhost");
  const pathname = parsed.pathname;

  if (
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/forgot-password" ||
    pathname === "/forbidden"
  ) {
    return fallback;
  }

  if (role !== "admin" && (pathname === "/admin" || pathname.startsWith("/admin/"))) {
    return "/dashboard";
  }

  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}
