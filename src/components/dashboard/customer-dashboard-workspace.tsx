"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  FileCheck2,
  FileText,
  Layers,
  LayoutDashboard,
  Package,
  RefreshCw,
  User as UserIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/context/auth-context";
import { ApiClientError, customerApi } from "@/lib/api-client";
import type { AuthMeResponse } from "@/types/auth";
import type {
  CustomerDashboardSummary,
  CustomerOrderSummary,
  ReorderOrderResult,
} from "@/types/customer";
import type { OrderStage } from "@/types/domain";
import { AccountProfilePanel } from "./account-profile-panel";
import {
  ActiveProofsModule,
  InvoicesModule,
  SavedDesignsModule,
} from "./customer-dashboard-modules";
import { OrderHistoryPanel } from "./order-history-panel";

type DashboardTabKey =
  | "overview"
  | "proofs"
  | "orders"
  | "designs"
  | "invoices"
  | "account";

interface TabDefinition {
  key: DashboardTabKey;
  label: string;
}

const DASHBOARD_TABS: readonly TabDefinition[] = [
  { key: "overview", label: "Overview" },
  { key: "proofs", label: "Active Proofs" },
  { key: "orders", label: "Orders & Reorder" },
  { key: "designs", label: "Saved Designs" },
  { key: "invoices", label: "Invoices" },
  { key: "account", label: "Account" },
];

function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard data">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, idx) => (
          <Card key={idx} className="h-24 animate-pulse bg-surface p-4">
            <div className="h-3 w-20 rounded bg-border/60" />
            <div className="mt-4 h-6 w-12 rounded bg-border/80" />
          </Card>
        ))}
      </div>
      <Card className="h-56 animate-pulse bg-surface p-6">
        <div className="h-4 w-44 rounded bg-border/70" />
        <div className="mt-4 h-24 rounded bg-border/40" />
      </Card>
    </div>
  );
}

/**
 * Interactive Boutique-Industrial Customer Dashboard covering all 6 mandatory PRD §10 modules:
 * 1) Account & profile status, 2) Active proofs (`v1, v2...`), 3) One-click reorder,
 * 4) Order history with pipeline stepper, 5) Saved designs & specs, 6) Downloadable VAT invoices.
 * Explicitly contains zero `production_files` links or `/admin` controls.
 */
export function CustomerDashboardWorkspace() {
  const { accessToken, user, organization, refreshSession } = useAuth();

  const [activeTab, setActiveTab] = useState<DashboardTabKey>("overview");
  const [dashboard, setDashboard] = useState<CustomerDashboardSummary | null>(null);
  const [filteredOrders, setFilteredOrders] = useState<CustomerOrderSummary[] | null>(
    null
  );
  const [stageFilter, setStageFilter] = useState<OrderStage | "all">("all");
  const [loadingDashboard, setLoadingDashboard] = useState(true);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    if (!accessToken) {
      return;
    }

    setLoadingDashboard(true);
    setLoadError(null);
    try {
      const summary = await customerApi.getDashboard(accessToken);
      setDashboard(summary);
      if (stageFilter === "all") {
        setFilteredOrders(summary.recent_orders);
      }
    } catch (err: unknown) {
      setLoadError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to load your customer dashboard right now."
      );
    } finally {
      setLoadingDashboard(false);
    }
  }, [accessToken, stageFilter]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleStageFilterChange = useCallback(
    async (nextStage: OrderStage | "all") => {
      setStageFilter(nextStage);
      if (!accessToken) {
        return;
      }

      setLoadingOrders(true);
      try {
        const listRes = await customerApi.listOrders(
          accessToken,
          nextStage === "all" ? { limit: 50 } : { stage: nextStage, limit: 50 }
        );
        setFilteredOrders(listRes.orders);
      } catch (err: unknown) {
        setLoadError(
          err instanceof ApiClientError
            ? err.message
            : "Unable to filter order history."
        );
      } finally {
        setLoadingOrders(false);
      }
    },
    [accessToken]
  );

  const handleProfileUpdated = useCallback(
    async (nextAccount: AuthMeResponse) => {
      setDashboard((prev) =>
        prev
          ? {
              ...prev,
              account: nextAccount,
            }
          : prev
      );
      await refreshSession();
    },
    [refreshSession]
  );

  const handleOrderReordered = useCallback(
    async (_result: ReorderOrderResult) => {
      await loadDashboard();
      if (stageFilter !== "all" && accessToken) {
        const listRes = await customerApi.listOrders(accessToken, {
          stage: stageFilter,
          limit: 50,
        });
        setFilteredOrders(listRes.orders);
      }
    },
    [accessToken, loadDashboard, stageFilter]
  );

  const resolvedOrders = filteredOrders ?? dashboard?.recent_orders ?? [];
  const activeUser = dashboard?.account.user ?? user;
  const activeOrganization = dashboard?.account.organization ?? organization;

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="accent">
              <LayoutDashboard className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Customer Workspace</span>
            </Badge>
            {activeOrganization ? (
              <Badge tone="neutral">{activeOrganization.name}</Badge>
            ) : null}
          </div>
          <h1 className="font-display text-2xl font-semibold text-ink sm:text-4xl">
            {activeUser?.full_name
              ? `Welcome back, ${activeUser.full_name}`
              : "Customer Dashboard"}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted">
            Manage proofs, track orders through production, reorder saved jobs in one click, and download VAT receipts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => void loadDashboard()}
            loading={loadingDashboard}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Refresh</span>
          </Button>
          <Link
            href="/calculator"
            className="inline-flex h-9 items-center justify-center rounded-industrial bg-accent px-4 font-display text-xs font-medium tracking-tight text-white shadow-industrial transition-colors hover:bg-accent-hover"
          >
            New Print Order
          </Link>
        </div>
      </header>

      {loadError ? (
        <Card className="flex flex-col gap-3 border-red-200 bg-[var(--color-status-error-bg)] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-xs text-[var(--color-status-error-ink)]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{loadError}</span>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => void loadDashboard()}
          >
            Retry
          </Button>
        </Card>
      ) : null}

      {loadingDashboard && !dashboard ? (
        <DashboardSkeleton />
      ) : dashboard && activeUser && activeOrganization && accessToken ? (
        <>
          <section aria-label="Dashboard summary metrics">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              <button
                type="button"
                onClick={() => setActiveTab("proofs")}
                className="rounded-industrial border border-border bg-surface p-4 text-left transition-colors hover:border-accent"
              >
                <div className="flex items-center justify-between text-muted">
                  <span className="font-mono text-[10px] uppercase tracking-wider">
                    Active Proofs
                  </span>
                  <FileCheck2 className="h-4 w-4 text-accent" aria-hidden="true" />
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold text-ink tabular-nums">
                  {dashboard.stats.active_proofs_needing_review}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("orders")}
                className="rounded-industrial border border-border bg-surface p-4 text-left transition-colors hover:border-accent"
              >
                <div className="flex items-center justify-between text-muted">
                  <span className="font-mono text-[10px] uppercase tracking-wider">
                    Orders
                  </span>
                  <Package className="h-4 w-4 text-ink" aria-hidden="true" />
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold text-ink tabular-nums">
                  {dashboard.stats.total_orders}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("orders")}
                className="rounded-industrial border border-border bg-surface p-4 text-left transition-colors hover:border-accent"
              >
                <div className="flex items-center justify-between text-muted">
                  <span className="font-mono text-[10px] uppercase tracking-wider">
                    Reorderable
                  </span>
                  <RefreshCw className="h-4 w-4 text-accent" aria-hidden="true" />
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold text-ink tabular-nums">
                  {dashboard.stats.reorderable_orders_count}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("designs")}
                className="rounded-industrial border border-border bg-surface p-4 text-left transition-colors hover:border-accent"
              >
                <div className="flex items-center justify-between text-muted">
                  <span className="font-mono text-[10px] uppercase tracking-wider">
                    Saved Designs
                  </span>
                  <Layers className="h-4 w-4 text-ink" aria-hidden="true" />
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold text-ink tabular-nums">
                  {dashboard.stats.saved_designs_count}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("invoices")}
                className="col-span-2 rounded-industrial border border-border bg-surface p-4 text-left transition-colors hover:border-accent sm:col-span-1"
              >
                <div className="flex items-center justify-between text-muted">
                  <span className="font-mono text-[10px] uppercase tracking-wider">
                    VAT Invoices
                  </span>
                  <FileText className="h-4 w-4 text-ink" aria-hidden="true" />
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold text-ink tabular-nums">
                  {dashboard.stats.paid_invoices_count}
                </p>
              </button>
            </div>
          </section>

          <nav
            aria-label="Customer dashboard modules"
            className="flex flex-wrap gap-1.5 border-b border-border pb-3"
          >
            {DASHBOARD_TABS.map((tab) => {
              const selected = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  aria-current={selected ? "page" : undefined}
                  onClick={() => setActiveTab(tab.key)}
                  className={[
                    "inline-flex h-9 items-center gap-1.5 rounded-industrial border px-3 font-display text-xs font-medium transition-colors",
                    selected
                      ? "border-ink bg-ink text-surface"
                      : "border-border bg-surface text-ink hover:border-ink/40",
                  ].join(" ")}
                >
                  <span>{tab.label}</span>
                  {tab.key === "proofs" &&
                  dashboard.stats.active_proofs_needing_review > 0 ? (
                    <span className="rounded-full bg-accent px-1.5 py-0.5 font-mono text-[10px] leading-none text-white tabular-nums">
                      {dashboard.stats.active_proofs_needing_review}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          {activeTab === "overview" ? (
            <div className="space-y-8">
              <ActiveProofsModule proofs={dashboard.active_proofs} />

              <OrderHistoryPanel
                orders={resolvedOrders}
                accessToken={accessToken}
                stageFilter={stageFilter}
                loadingOrders={loadingOrders}
                onStageFilterChange={(nextStage) => {
                  void handleStageFilterChange(nextStage);
                }}
                onOrderReordered={handleOrderReordered}
              />

              <SavedDesignsModule designs={dashboard.saved_designs} />

              <InvoicesModule invoices={dashboard.recent_invoices} />

              <section aria-labelledby="overview-account-heading" className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <UserIcon className="h-4 w-4 text-accent" aria-hidden="true" />
                    <h2
                      id="overview-account-heading"
                      className="font-display text-lg font-semibold text-ink sm:text-xl"
                    >
                      Account & Profile Status
                    </h2>
                  </div>
                </div>
                <AccountProfilePanel
                  user={activeUser}
                  organization={activeOrganization}
                  accessToken={accessToken}
                  onUpdated={handleProfileUpdated}
                />
              </section>
            </div>
          ) : null}

          {activeTab === "proofs" ? (
            <ActiveProofsModule proofs={dashboard.active_proofs} />
          ) : null}

          {activeTab === "orders" ? (
            <OrderHistoryPanel
              orders={resolvedOrders}
              accessToken={accessToken}
              stageFilter={stageFilter}
              loadingOrders={loadingOrders}
              onStageFilterChange={(nextStage) => {
                void handleStageFilterChange(nextStage);
              }}
              onOrderReordered={handleOrderReordered}
            />
          ) : null}

          {activeTab === "designs" ? (
            <SavedDesignsModule designs={dashboard.saved_designs} />
          ) : null}

          {activeTab === "invoices" ? (
            <InvoicesModule invoices={dashboard.recent_invoices} />
          ) : null}

          {activeTab === "account" ? (
            <AccountProfilePanel
              user={activeUser}
              organization={activeOrganization}
              accessToken={accessToken}
              onUpdated={handleProfileUpdated}
            />
          ) : null}
        </>
      ) : null}
    </main>
  );
}
