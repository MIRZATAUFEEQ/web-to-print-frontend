import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getApiBaseUrl } from "@/lib/api-client";
import {
  ACCESS_TOKEN_COOKIE,
  DEFAULT_REFRESH_MAX_AGE_SECONDS,
  REFRESH_TOKEN_COOKIE,
  getSessionCookieOptions,
} from "@/lib/auth-cookies";
import type {
  AuthMeResponse,
  AuthSessionResponse,
  AuthSessionTokens,
} from "@/types/auth";

const setSessionSchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
  expires_in: z.number().int().positive().optional(),
});

function applySessionCookies(
  response: NextResponse,
  tokens: Pick<AuthSessionTokens, "access_token" | "refresh_token"> & {
    expires_in?: number | undefined;
  }
): void {
  const accessMaxAge = tokens.expires_in ?? 3600;
  response.cookies.set(
    ACCESS_TOKEN_COOKIE,
    tokens.access_token,
    getSessionCookieOptions(accessMaxAge)
  );
  response.cookies.set(
    REFRESH_TOKEN_COOKIE,
    tokens.refresh_token,
    getSessionCookieOptions(DEFAULT_REFRESH_MAX_AGE_SECONDS)
  );
}

function clearSessionCookies(response: NextResponse): void {
  response.cookies.set(ACCESS_TOKEN_COOKIE, "", getSessionCookieOptions(0));
  response.cookies.set(REFRESH_TOKEN_COOKIE, "", getSessionCookieOptions(0));
}

async function fetchBackendMe(
  apiBase: string,
  accessToken: string
): Promise<Response> {
  return fetch(`${apiBase}/api/v1/me`, {
    method: "GET",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
  });
}

async function fetchBackendRefresh(
  apiBase: string,
  refreshToken: string
): Promise<Response> {
  return fetch(`${apiBase}/api/v1/auth/refresh`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ refresh_token: refreshToken }),
    cache: "no-store",
  });
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  let rawBody: unknown;
  try {
    rawBody = (await request.json()) as unknown;
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_JSON",
          message: "Request body must be valid JSON",
        },
      },
      { status: 400 }
    );
  }

  const parsed = setSessionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid session token payload",
        },
      },
      { status: 400 }
    );
  }

  const response = NextResponse.json({ authenticated: true }, { status: 200 });
  applySessionCookies(response, parsed.data);
  return response;
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const apiBase = getApiBaseUrl();
  const accessToken = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
  const refreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value;
  const forceRefresh = request.nextUrl.searchParams.get("refresh") === "1";

  if (!accessToken && !refreshToken) {
    return NextResponse.json({ authenticated: false }, { status: 200 });
  }

  if (accessToken && !forceRefresh) {
    try {
      const meResponse = await fetchBackendMe(apiBase, accessToken);
      if (meResponse.ok) {
        const meData = (await meResponse.json()) as AuthMeResponse;
        return NextResponse.json(
          {
            authenticated: true,
            accessToken,
            user: meData.user,
            organization: meData.organization,
          },
          { status: 200 }
        );
      }

      if (meResponse.status !== 401) {
        return NextResponse.json({ authenticated: false }, { status: 502 });
      }
    } catch {
      return NextResponse.json({ authenticated: false }, { status: 503 });
    }
  }

  if (!refreshToken) {
    const response = NextResponse.json(
      { authenticated: false },
      { status: 401 }
    );
    clearSessionCookies(response);
    return response;
  }

  try {
    const refreshResponse = await fetchBackendRefresh(apiBase, refreshToken);
    if (!refreshResponse.ok) {
      const response = NextResponse.json(
        { authenticated: false },
        { status: 401 }
      );
      if (refreshResponse.status === 400 || refreshResponse.status === 401) {
        clearSessionCookies(response);
      }
      return response;
    }

    const sessionData = (await refreshResponse.json()) as AuthSessionResponse;
    const response = NextResponse.json(
      {
        authenticated: true,
        accessToken: sessionData.session.access_token,
        user: sessionData.user,
        organization: sessionData.organization,
        expiresAt: sessionData.session.expires_at,
      },
      { status: 200 }
    );
    applySessionCookies(response, sessionData.session);
    return response;
  } catch {
    return NextResponse.json({ authenticated: false }, { status: 503 });
  }
}

export async function DELETE(request: NextRequest): Promise<NextResponse> {
  const apiBase = getApiBaseUrl();
  const accessToken = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;

  if (accessToken) {
    try {
      await fetch(`${apiBase}/api/v1/auth/logout`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        cache: "no-store",
      });
    } catch {
      // Best-effort revocation; cookies must still be cleared locally.
    }
  }

  const response = NextResponse.json({ authenticated: false }, { status: 200 });
  clearSessionCookies(response);
  return response;
}
