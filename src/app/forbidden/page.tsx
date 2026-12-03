import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, LayoutDashboard, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "403 Forbidden — Digital Heroes",
  description: "Access restricted for the current account role.",
};

export default function ForbiddenPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-4 py-12 sm:px-6 sm:py-16">
      <Card className="w-full p-6 sm:p-8">
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Badge tone="error">
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              <span>HTTP 403 · Forbidden</span>
            </Badge>
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted tabular-nums">
              RBAC GUARD
            </span>
          </div>

          <div className="space-y-2">
            <h1 className="font-display text-2xl font-semibold text-ink sm:text-3xl">
              You do not have access to this workspace.
            </h1>
            <p className="text-sm leading-relaxed text-muted sm:text-base">
              This route is restricted by role permissions. Customer accounts cannot
              open internal production or administration consoles.
            </p>
          </div>

          <div className="rounded-industrial border border-border bg-canvas px-4 py-3 font-mono text-xs text-muted">
            If you believe you need elevated production access, sign in with an
            authorized administrator account.
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-industrial border border-transparent bg-accent px-4 font-display text-sm font-medium tracking-tight text-white shadow-industrial transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
            >
              <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
              <span>Go to Dashboard</span>
            </Link>
            <Link
              href="/"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-industrial border border-border bg-surface px-4 font-display text-sm font-medium tracking-tight text-ink transition-colors duration-150 hover:border-ink/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Storefront</span>
            </Link>
          </div>
        </div>
      </Card>
    </main>
  );
}
