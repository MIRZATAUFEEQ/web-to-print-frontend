import { NextResponse, type NextRequest } from "next/server";
import { getApiBaseUrl } from "@/lib/api-client";
import {
  ACCESS_TOKEN_COOKIE,
  DEFAULT_REFRESH_MAX_AGE_SECONDS,
  REFRESH_TOKEN_COOKIE,
  getSessionCookieOptions,
} from "@/lib/auth-cookies";
import { decideProtectedRouteAccess } from "@/lib/auth-middleware";
import type {
  AuthMeResponse,
  AuthSessionResponse,
  AuthSessionTokens,
  AuthUserRole,
} from "@/types/auth";

interface ResolvedMiddlewareAuth {
  role: AuthUserRole | null;
  refreshedTokens: AuthSessionTokens | null;
  shouldClearCookies: boolean;
}

function applyRefreshedCookies(
  response: NextResponse,
  tokens: AuthSessionTokens
): void {
  response.cookies.set(
    ACCESS_TOKEN_COOKIE,
    tokens.access_token,
    getSessionCookieOptions(tokens.expires_in)
  );
  response.cookies.set(
    REFRESH_TOKEN_COOKIE,
    tokens.refresh_token,
    getSessionCookieOptions(DEFAULT_REFRESH_MAX_AGE_SECONDS)
  );
}

function clearAuthCookies(response: NextResponse): void {
  response.cookies.set(ACCESS_TOKEN_COOKIE, "", getSessionCookieOptions(0));
  response.cookies.set(REFRESH_TOKEN_COOKIE, "", getSessionCookieOptions(0));
}

async function tryRefreshSession(
  apiBase: string,
  refreshToken: string
): Promise<AuthSessionResponse | null> {
  try {
    const refreshRes = await fetch(`${apiBase}/api/v1/auth/refresh`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ refresh_token: refreshToken }),
      cache: "no-store",
    });
    if (!refreshRes.ok) {
      return null;
    }
    return (await refreshRes.json()) as AuthSessionResponse;
  } catch {
    return null;
  }
}

async function resolveMiddlewareAuth(
  request: NextRequest
): Promise<ResolvedMiddlewareAuth> {
  const apiBase = getApiBaseUrl();
  const accessToken = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
  const refreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value;

  if (!accessToken && !refreshToken) {
    return { role: null, refreshedTokens: null, shouldClearCookies: false };
  }

  if (accessToken) {
    try {
      const meRes = await fetch(`${apiBase}/api/v1/me`, {
        method: "GET",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        cache: "no-store",
      });

      if (meRes.ok) {
        const meData = (await meRes.json()) as AuthMeResponse;
        return {
          role: meData.user.role,
          refreshedTokens: null,
          shouldClearCookies: false,
        };
      }

      if (meRes.status !== 401) {
        return { role: null, refreshedTokens: null, shouldClearCookies: false };
      }
    } catch {
      return { role: null, refreshedTokens: null, shouldClearCookies: false };
    }
  }

  if (!refreshToken) {
    return { role: null, refreshedTokens: null, shouldClearCookies: true };
  }

  const refreshed = await tryRefreshSession(apiBase, refreshToken);
  if (!refreshed) {
    return { role: null, refreshedTokens: null, shouldClearCookies: true };
  }

  return {
    role: refreshed.user.role,
    refreshedTokens: refreshed.session,
    shouldClearCookies: false,
  };
}

export async function middleware(request: NextRequest): Promise<NextResponse> {
  const { pathname, search } = request.nextUrl;
  const authResult = await resolveMiddlewareAuth(request);
  const decision = decideProtectedRouteAccess(
    pathname,
    search,
    authResult.role
  );

  if (decision.action === "redirect_login") {
    const loginUrl = new URL(decision.location, request.url);
    const response = NextResponse.redirect(loginUrl);
    if (authResult.shouldClearCookies) {
      clearAuthCookies(response);
    }
    return response;
  }

  if (decision.action === "rewrite_forbidden") {
    const forbiddenUrl = new URL(decision.destination, request.url);
    const response = NextResponse.rewrite(forbiddenUrl, {
      status: decision.status,
    });
    if (authResult.refreshedTokens) {
      applyRefreshedCookies(response, authResult.refreshedTokens);
    }
    return response;
  }

  const response = NextResponse.next();
  if (authResult.refreshedTokens) {
    applyRefreshedCookies(response, authResult.refreshedTokens);
  }
  return response;
}

export const config = {
  matcher: ["/dashboard/:path*", "/admin/:path*"],
};
