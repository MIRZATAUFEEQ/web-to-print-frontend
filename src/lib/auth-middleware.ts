import type { AuthUserRole } from "@/types/auth";

export type MiddlewareRouteDecision =
  | { action: "allow" }
  | { action: "redirect_login"; location: string }
  | { action: "rewrite_forbidden"; status: 403; destination: "/forbidden" };

export function isAdminRoute(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

export function isProtectedRoute(pathname: string): boolean {
  return (
    pathname === "/dashboard" ||
    pathname.startsWith("/dashboard/") ||
    isAdminRoute(pathname)
  );
}

/**
 * Builds a `/login?next=...` redirect target for unauthenticated protected route requests.
 */
export function buildLoginRedirectPath(pathname: string, search = ""): string {
  const nextTarget = `${pathname}${search}`;
  return `/login?next=${encodeURIComponent(nextTarget)}`;
}

/**
 * Pure route-authorization decision helper for Next.js middleware and unit tests.
 */
export function decideProtectedRouteAccess(
  pathname: string,
  search: string,
  role: AuthUserRole | null
): MiddlewareRouteDecision {
  if (!isProtectedRoute(pathname)) {
    return { action: "allow" };
  }

  if (!role) {
    return {
      action: "redirect_login",
      location: buildLoginRedirectPath(pathname, search),
    };
  }

  if (isAdminRoute(pathname) && role !== "admin") {
    return {
      action: "rewrite_forbidden",
      status: 403,
      destination: "/forbidden",
    };
  }

  return { action: "allow" };
}
