"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Kanban,
  Layers3,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/context/auth-context";

interface AdminNavTab {
  href: string;
  label: string;
  icon: typeof Kanban;
  exact?: boolean;
}

const ADMIN_TABS: readonly AdminNavTab[] = [
  { href: "/admin", label: "Pipeline & Archive", icon: Kanban, exact: true },
  { href: "/admin/analytics", label: "Analytics & Xero", icon: BarChart3 },
  { href: "/admin/catalog", label: "Catalog & Templates", icon: Layers3 },
  { href: "/admin/users", label: "Users & Roles", icon: Users },
];

export interface AdminShellProps {
  title: string;
  subtitle: string;
  actions?: ReactNode;
  children: ReactNode;
}

/**
 * Shared Boutique-Industrial navigation frame for all `/admin` operations console routes.
 */
export function AdminShell({ title, subtitle, actions, children }: AdminShellProps) {
  const pathname = usePathname();
  const { user, organization } = useAuth();

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-10">
      <header className="space-y-4 border-b border-border pb-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="accent">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Admin Console</span>
              </Badge>
              {user ? (
                <Badge tone="neutral">
                  {user.full_name || user.email}
                  {organization?.name ? ` · ${organization.name}` : ""}
                </Badge>
              ) : null}
            </div>
            <h1 className="font-display text-2xl font-semibold text-ink sm:text-3xl">
              {title}
            </h1>
            <p className="max-w-3xl text-sm leading-relaxed text-muted">
              {subtitle}
            </p>
          </div>

          {actions ? (
            <div className="flex flex-wrap items-center gap-2.5">{actions}</div>
          ) : null}
        </div>

        <nav
          aria-label="Admin console sections"
          className="flex gap-1.5 overflow-x-auto pb-1"
        >
          {ADMIN_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = tab.exact
              ? pathname === tab.href || pathname.startsWith("/admin/orders/")
              : pathname === tab.href || pathname.startsWith(`${tab.href}/`);

            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={[
                  "inline-flex shrink-0 items-center gap-2 rounded-industrial border px-3.5 py-2 font-display text-xs font-medium tracking-tight transition-colors duration-150",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas",
                  active
                    ? "border-ink bg-ink text-surface"
                    : "border-border bg-surface text-ink hover:border-ink/40",
                ].join(" ")}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tab.label}</span>
              </Link>
            );
          })}
        </nav>
      </header>

      {children}
    </main>
  );
}
