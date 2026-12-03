"use client";

import Link from "next/link";
import {
  Building2,
  FileCheck2,
  LayoutDashboard,
  Layers,
  ShieldCheck,
  User,
} from "lucide-react";
import { RoleGuard } from "@/components/auth/role-guard";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { SpecTable } from "@/components/ui/spec-table";
import { useAuth } from "@/context/auth-context";

const PHASE_7_MODULES = [
  "Account & profile status",
  "Active proofs & version state (v1, v2...)",
  "One-click reorder of past jobs",
  "Order history & pipeline status",
  "Saved design specifications",
  "Downloadable VAT invoices & receipts",
] as const;

function DashboardContent() {
  const { user, organization } = useAuth();

  if (!user) {
    return null;
  }

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={user.role === "admin" ? "accent" : "success"}>
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Role: {user.role}</span>
            </Badge>
            <Badge tone="neutral">Customer Workspace</Badge>
          </div>
          <h1 className="font-display text-2xl font-semibold text-ink sm:text-4xl">
            Customer Dashboard
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted">
            Authenticated account shell for Digital Heroes. Your active session and
            organization context are verified below.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {user.role === "admin" ? (
            <Link
              href="/admin"
              className="inline-flex h-10 items-center justify-center rounded-industrial border border-transparent bg-accent px-4 font-display text-xs font-medium tracking-tight text-white shadow-industrial transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
            >
              Open Admin Console
            </Link>
          ) : null}
          <Link
            href="/"
            className="inline-flex h-10 items-center justify-center rounded-industrial border border-border bg-surface px-4 font-display text-xs font-medium tracking-tight text-ink transition-colors duration-150 hover:border-ink/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          >
            Back to Storefront
          </Link>
        </div>
      </header>

      <section className="grid gap-6 lg:grid-cols-2">
        <Card className="min-w-0 p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <User className="h-4 w-4 text-accent" aria-hidden="true" />
              <h2 className="text-base font-semibold text-ink">
                Authenticated Profile
              </h2>
            </div>
            <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
              /api/v1/me
            </span>
          </div>

          <SpecTable
            rows={[
              {
                label: "Full Name",
                value: user.full_name ?? "Not set",
              },
              {
                label: "Email",
                value: user.email,
              },
              {
                label: "Phone",
                value: user.phone ?? "Not provided",
              },
              {
                label: "Role",
                value: user.role.toUpperCase(),
              },
              {
                label: "User ID",
                value: user.id,
              },
            ]}
          />
        </Card>

        <Card className="min-w-0 p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-accent" aria-hidden="true" />
              <h2 className="text-base font-semibold text-ink">
                Organization & Billing Account
              </h2>
            </div>
            <Badge tone="neutral">
              {organization?.org_role ?? "owner"}
            </Badge>
          </div>

          {organization ? (
            <SpecTable
              rows={[
                {
                  label: "Organization",
                  value: organization.name,
                },
                {
                  label: "Account Type",
                  value: organization.is_corporate ? "Corporate" : "Standard",
                },
                {
                  label: "Billing Email",
                  value: organization.billing_email ?? user.email,
                },
                {
                  label: "Tax / VAT No.",
                  value: organization.tax_number ?? "Not configured",
                },
                {
                  label: "Org ID",
                  value: organization.id,
                },
              ]}
            />
          ) : (
            <p className="text-sm text-muted">
              No organization record attached to this session.
            </p>
          )}
        </Card>
      </section>

      <section aria-labelledby="phase7-heading">
        <Card className="p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <LayoutDashboard className="h-4 w-4 text-accent" aria-hidden="true" />
                <h2 id="phase7-heading" className="text-base font-semibold text-ink">
                  Phase 7 Customer Dashboard Modules
                </h2>
              </div>
              <p className="text-xs leading-relaxed text-muted sm:text-sm">
                Full 6 Customer Dashboard modules arrive in Phase 7 once catalog,
                designer, proof versioning, and checkout endpoints are online.
              </p>
            </div>
            <Badge tone="warning">
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Phase 1.4 Shell · Phase 7 Target</span>
            </Badge>
          </div>

          <ul className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {PHASE_7_MODULES.map((moduleTitle, index) => (
              <li
                key={moduleTitle}
                className="flex items-start gap-2.5 rounded-industrial border border-border bg-canvas px-3.5 py-3 text-xs text-ink"
              >
                <FileCheck2
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted"
                  aria-hidden="true"
                />
                <span>
                  <span className="mr-1.5 font-mono text-[11px] text-muted tabular-nums">
                    0{index + 1}
                  </span>
                  {moduleTitle}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </section>
    </main>
  );
}

export default function DashboardPage() {
  return (
    <RoleGuard
      allowedRoles={["customer", "admin"]}
      loadingTitle="Loading Customer Dashboard"
      loadingDescription="Verifying your authenticated session and organization profile..."
    >
      <DashboardContent />
    </RoleGuard>
  );
}
