"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Loader2, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/context/auth-context";
import type { AuthUserRole } from "@/types/auth";

export interface RoleGuardProps {
  allowedRoles: readonly AuthUserRole[];
  children: ReactNode;
  loadingTitle?: string;
  loadingDescription?: string;
}

/**
 * Client-side defense-in-depth route guard backed by AuthProvider.
 * Redirects unauthenticated visitors to `/login?next=<pathname>` and blocks unauthorized roles with a 403 card.
 */
export function RoleGuard({
  allowedRoles,
  children,
  loadingTitle = "Verifying session",
  loadingDescription = "Confirming your account credentials and role permissions...",
}: RoleGuardProps) {
  const { status, user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const nextTarget = pathname && pathname.startsWith("/") ? pathname : "/dashboard";
  const loginHref = `/login?next=${encodeURIComponent(nextTarget)}`;

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace(loginHref);
    }
  }, [loginHref, router, status]);

  if (status === "loading" || status === "unauthenticated") {
    const heading =
      status === "unauthenticated" ? "Redirecting to sign in" : loadingTitle;
    const description =
      status === "unauthenticated"
        ? "An active account session is required to view this workspace."
        : loadingDescription;

    return (
      <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-4 py-12 sm:px-6 sm:py-16">
        <Card
          role="status"
          aria-live="polite"
          aria-busy="true"
          className="w-full p-6 sm:p-8"
        >
          <div className="flex items-start gap-4">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-industrial border border-border bg-canvas text-ink"
              aria-hidden="true"
            >
              <Loader2 className="h-5 w-5 animate-spin text-accent" />
            </span>
            <div className="min-w-0 space-y-2">
              <Badge tone="neutral">Session Check</Badge>
              <h1 className="font-display text-lg font-semibold text-ink sm:text-xl">
                {heading}
              </h1>
              <p className="text-sm leading-relaxed text-muted">{description}</p>
            </div>
          </div>
        </Card>
      </main>
    );
  }

  if (!user || !allowedRoles.includes(user.role)) {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-4 py-12 sm:px-6 sm:py-16">
        <Card role="alert" className="w-full p-6 sm:p-8">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Badge tone="error">
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                <span>403 Forbidden</span>
              </Badge>
              {user ? (
                <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
                  Role: {user.role}
                </span>
              ) : null}
            </div>

            <div className="space-y-2">
              <h1 className="font-display text-2xl font-semibold text-ink sm:text-3xl">
                Access restricted
              </h1>
              <p className="text-sm leading-relaxed text-muted">
                Your signed-in account does not have permission to view this section.
                Required role:{" "}
                <span className="font-mono text-xs font-medium text-ink">
                  {allowedRoles.join(" or ")}
                </span>
                .
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/dashboard"
                className="inline-flex h-11 items-center justify-center rounded-industrial border border-transparent bg-accent px-4 font-display text-sm font-medium tracking-tight text-white shadow-industrial transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
              >
                Go to Dashboard
              </Link>
              <Link
                href="/"
                className="inline-flex h-11 items-center justify-center rounded-industrial border border-border bg-surface px-4 font-display text-sm font-medium tracking-tight text-ink transition-colors duration-150 hover:border-ink/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
              >
                Return to Storefront
              </Link>
            </div>
          </div>
        </Card>
      </main>
    );
  }

  return <>{children}</>;
}
