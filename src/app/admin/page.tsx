"use client";

import Link from "next/link";
import {
  Activity,
  Lock,
  ShieldCheck,
  SlidersHorizontal,
  Terminal,
} from "lucide-react";
import { RoleGuard } from "@/components/auth/role-guard";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { SpecTable } from "@/components/ui/spec-table";
import { useAuth } from "@/context/auth-context";

const PHASE_8_CAPABILITIES = [
  "Pipeline queue (Quote → Order → Artwork → Proof → Production → Completed)",
  "Searchable job database with division, customer & status filters",
  "Hard proof-approval indicators & locked high-res PDF/PNG/CSV downloads",
  "Paid/refunded revenue analytics & Xero-ready export controls",
  "Completed job archive & repeat-event lookup",
  "Catalog, template placeholder & user management CRUD",
] as const;

function AdminConsoleContent() {
  const { user, organization } = useAuth();

  if (!user) {
    return null;
  }

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="accent">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Admin Role Verified</span>
            </Badge>
            <Badge tone="neutral">Internal Operations</Badge>
          </div>
          <h1 className="font-display text-2xl font-semibold text-ink sm:text-4xl">
            Admin Production Console
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted">
            Restricted operations boundary verified by server middleware and client
            role guard.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/dashboard"
            className="inline-flex h-10 items-center justify-center rounded-industrial border border-border bg-surface px-4 font-display text-xs font-medium tracking-tight text-ink transition-colors duration-150 hover:border-ink/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          >
            Customer Dashboard
          </Link>
          <Link
            href="/"
            className="inline-flex h-10 items-center justify-center rounded-industrial border border-border bg-surface px-4 font-display text-xs font-medium tracking-tight text-ink transition-colors duration-150 hover:border-ink/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          >
            Storefront
          </Link>
        </div>
      </header>

      <section className="grid gap-6 lg:grid-cols-12">
        <Card className="min-w-0 p-5 sm:p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-accent" aria-hidden="true" />
              <h2 className="text-base font-semibold text-ink">
                Authenticated Admin Identity
              </h2>
            </div>
            <Badge tone="success">Active</Badge>
          </div>

          <SpecTable
            rows={[
              {
                label: "Operator",
                value: user.full_name ?? "Administrator",
              },
              {
                label: "Email",
                value: user.email,
              },
              {
                label: "Role",
                value: user.role.toUpperCase(),
              },
              {
                label: "Organization",
                value: organization?.name ?? "Digital Heroes Operations",
              },
              {
                label: "User ID",
                value: user.id,
              },
            ]}
          />
        </Card>

        <Card className="min-w-0 p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4 text-accent" aria-hidden="true" />
                <h2 className="text-base font-semibold text-ink">
                  Production Pipeline Console
                </h2>
              </div>
              <p className="text-xs leading-relaxed text-muted sm:text-sm">
                The full Production Pipeline Console arrives in Phase 8 with live
                pipeline transitions, print-ready output downloads, and catalog CRUD.
              </p>
            </div>
            <Badge tone="warning">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Phase 8 Target</span>
            </Badge>
          </div>

          <ul className="mt-4 space-y-2.5">
            {PHASE_8_CAPABILITIES.map((item, index) => (
              <li
                key={item}
                className="flex items-start gap-2.5 rounded-industrial border border-border bg-canvas px-3.5 py-2.5 text-xs text-ink"
              >
                <Activity
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted"
                  aria-hidden="true"
                />
                <span>
                  <span className="mr-1.5 font-mono text-[11px] text-muted tabular-nums">
                    0{index + 1}
                  </span>
                  {item}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </section>
    </main>
  );
}

export default function AdminPage() {
  return (
    <RoleGuard
      allowedRoles={["admin"]}
      loadingTitle="Verifying Admin Console Access"
      loadingDescription="Confirming administrator role authorization..."
    >
      <AdminConsoleContent />
    </RoleGuard>
  );
}
