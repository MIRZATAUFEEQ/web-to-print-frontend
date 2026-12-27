"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  Filter,
  Kanban,
  LayoutList,
  RefreshCw,
  Search,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/context/auth-context";
import { adminApi, ApiClientError, catalogApi } from "@/lib/api-client";
import {
  formatUtcTimestamp,
  getReadyForProductionBadge,
} from "@/lib/admin-helpers";
import { formatCurrency } from "@/lib/configurator-helpers";
import {
  formatDivisionLabel,
  getOrderStageDisplay,
  getPaymentStatusDisplay,
  ORDER_PIPELINE_STEPS,
} from "@/lib/customer-helpers";
import type { AdminOrderSummary, ListAdminOrdersQuery } from "@/types/admin";
import type { CatalogDivision } from "@/types/catalog";
import {
  ORDER_STAGES,
  PAYMENT_STATUSES,
  type OrderStage,
  type PaymentStatus,
} from "@/types/domain";
import { AdminShell } from "./admin-shell";

const PAGE_LIMIT = 25;

type ArchivedFilter = "active" | "archived" | "all";
type ViewMode = "table" | "board";

/**
 * Searchable, filterable Admin Production Pipeline & Archive workspace rendered at `/admin`.
 */
export function AdminPipelineWorkspace() {
  const { accessToken } = useAuth();

  const [divisions, setDivisions] = useState<CatalogDivision[]>([]);
  const [orders, setOrders] = useState<AdminOrderSummary[]>([]);
  const [totalOrders, setTotalOrders] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [archivingOrderId, setArchivingOrderId] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [stageFilter, setStageFilter] = useState<OrderStage | "all">("all");
  const [paymentFilter, setPaymentFilter] = useState<PaymentStatus | "all">("all");
  const [divisionFilter, setDivisionFilter] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [archivedFilter, setArchivedFilter] = useState<ArchivedFilter>("active");
  const [offset, setOffset] = useState(0);
  const [viewMode, setViewMode] = useState<ViewMode>("table");
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    catalogApi
      .listDivisions({ signal: controller.signal })
      .then((res) => {
        setDivisions(res.items);
      })
      .catch(() => {
        // Non-blocking: division filter still accepts seeded canonical slugs.
      });
    return () => controller.abort();
  }, []);

  const currentQuery = useMemo<ListAdminOrdersQuery>(
    () => ({
      ...(stageFilter !== "all" ? { stage: stageFilter } : {}),
      ...(paymentFilter !== "all" ? { payment_status: paymentFilter } : {}),
      ...(searchInput.trim().length > 0 ? { customer: searchInput.trim() } : {}),
      ...(divisionFilter !== "all" ? { division: divisionFilter } : {}),
      ...(dateFrom ? { dateFrom } : {}),
      ...(dateTo ? { dateTo } : {}),
      ...(archivedFilter === "active"
        ? { archived: false }
        : archivedFilter === "archived"
          ? { archived: true }
          : {}),
      limit: PAGE_LIMIT,
      offset,
    }),
    [
      archivedFilter,
      dateFrom,
      dateTo,
      divisionFilter,
      offset,
      paymentFilter,
      searchInput,
      stageFilter,
    ]
  );

  const fetchOrders = useCallback(
    async (signal?: AbortSignal) => {
      if (!accessToken) {
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const res = await adminApi.listOrders(accessToken, currentQuery, {
          ...(signal ? { signal } : {}),
        });
        setOrders(res.orders);
        setTotalOrders(res.total);
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
        setError(
          err instanceof ApiClientError
            ? err.message
            : "Unable to load production orders queue."
        );
      } finally {
        setLoading(false);
      }
    },
    [accessToken, currentQuery]
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchOrders(controller.signal);
    return () => controller.abort();
  }, [fetchOrders, reloadTick]);

  const handleResetFilters = (): void => {
    setSearchInput("");
    setStageFilter("all");
    setPaymentFilter("all");
    setDivisionFilter("all");
    setDateFrom("");
    setDateTo("");
    setArchivedFilter("active");
    setOffset(0);
  };

  const handleToggleArchive = async (order: AdminOrderSummary): Promise<void> => {
    if (!accessToken) {
      return;
    }
    setArchivingOrderId(order.id);
    setActionMessage(null);
    setError(null);
    try {
      const nextArchived = !order.is_archived;
      await adminApi.archiveOrder(order.id, nextArchived, accessToken);
      setActionMessage(
        `${order.order_number} ${nextArchived ? "moved to Completed Archive" : "restored to Active Queue"}.`
      );
      setReloadTick((v) => v + 1);
    } catch (err: unknown) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Failed updating archive state."
      );
    } finally {
      setArchivingOrderId(null);
    }
  };

  const queueMetrics = useMemo(() => {
    let readyCount = 0;
    let awaitingProofCount = 0;
    let inProductionCount = 0;

    for (const order of orders) {
      if (order.ready_for_production) {
        readyCount += 1;
      } else if (order.payment_status === "paid" && order.stage === "proof") {
        awaitingProofCount += 1;
      }
      if (order.stage === "production") {
        inProductionCount += 1;
      }
    }

    return {
      readyCount,
      awaitingProofCount,
      inProductionCount,
    };
  }, [orders]);

  return (
    <AdminShell
      title="Production Pipeline & Job Queue"
      subtitle="Search orders, verify Ready-for-Production proof approval gates, advance Quote → Completed transitions, download print-ready files, and retrieve archived repeat jobs."
      actions={
        <>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setReloadTick((v) => v + 1)}
            disabled={loading}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Refresh</span>
          </Button>
          <Link
            href="/admin/analytics"
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-industrial bg-accent px-3.5 font-display text-xs font-medium text-white shadow-industrial transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
          >
            <span>Reports & Xero Export</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </>
      }
    >
      {/* Pipeline summary KPI strip */}
      <section aria-label="Queue summary metrics" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
            Matching Jobs
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold text-ink tabular-nums">
            {totalOrders}
          </p>
        </Card>
        <Card className="p-4">
          <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
            Ready for Production
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {queueMetrics.readyCount}
          </p>
        </Card>
        <Card className="p-4">
          <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
            Awaiting Proof Approval
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold text-amber-700 tabular-nums">
            {queueMetrics.awaitingProofCount}
          </p>
        </Card>
        <Card className="p-4">
          <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
            Active on Press
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold text-accent tabular-nums">
            {queueMetrics.inProductionCount}
          </p>
        </Card>
      </section>

      {/* Search & multi-criteria filter panel */}
      <Card className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-accent" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-ink">
              Searchable Job Database Filters
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Queue archive filter"
              className="inline-flex rounded-industrial border border-border bg-canvas p-0.5"
            >
              {(
                [
                  { id: "active", label: "Active Queue" },
                  { id: "archived", label: "Archive" },
                  { id: "all", label: "All" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setArchivedFilter(opt.id);
                    setOffset(0);
                  }}
                  className={[
                    "rounded-industrial px-2.5 py-1 font-mono text-[11px] uppercase tracking-wider transition-colors",
                    archivedFilter === opt.id
                      ? "bg-ink text-surface"
                      : "text-muted hover:text-ink",
                  ].join(" ")}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div
              role="group"
              aria-label="Layout view switch"
              className="hidden items-center rounded-industrial border border-border bg-canvas p-0.5 lg:inline-flex"
            >
              <button
                type="button"
                onClick={() => setViewMode("table")}
                aria-pressed={viewMode === "table"}
                className={[
                  "inline-flex items-center gap-1 rounded-industrial px-2.5 py-1 font-mono text-[11px] uppercase",
                  viewMode === "table" ? "bg-surface text-ink shadow-sm" : "text-muted",
                ].join(" ")}
              >
                <LayoutList className="h-3 w-3" aria-hidden="true" />
                <span>Table</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("board")}
                aria-pressed={viewMode === "board"}
                className={[
                  "inline-flex items-center gap-1 rounded-industrial px-2.5 py-1 font-mono text-[11px] uppercase",
                  viewMode === "board" ? "bg-surface text-ink shadow-sm" : "text-muted",
                ].join(" ")}
              >
                <Kanban className="h-3 w-3" aria-hidden="true" />
                <span>Board</span>
              </button>
            </div>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <label
              htmlFor="admin-orders-search"
              className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted"
            >
              Order # / Customer / Org
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                id="admin-orders-search"
                type="search"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setOffset(0);
                }}
                placeholder="Search ORD-, email, org..."
                className="h-10 w-full rounded-industrial border border-border bg-surface pl-8 pr-3 text-sm text-ink placeholder:text-muted/70 focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/25"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="admin-stage-filter"
              className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted"
            >
              Stage
            </label>
            <select
              id="admin-stage-filter"
              value={stageFilter}
              onChange={(e) => {
                setStageFilter(e.target.value as OrderStage | "all");
                setOffset(0);
              }}
              className="h-10 w-full rounded-industrial border border-border bg-surface px-2.5 text-sm text-ink focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/25"
            >
              <option value="all">All Stages</option>
              {ORDER_STAGES.map((s) => (
                <option key={s} value={s}>
                  {getOrderStageDisplay(s).label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="admin-payment-filter"
              className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted"
            >
              Payment
            </label>
            <select
              id="admin-payment-filter"
              value={paymentFilter}
              onChange={(e) => {
                setPaymentFilter(e.target.value as PaymentStatus | "all");
                setOffset(0);
              }}
              className="h-10 w-full rounded-industrial border border-border bg-surface px-2.5 text-sm text-ink focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/25"
            >
              <option value="all">All Statuses</option>
              {PAYMENT_STATUSES.map((p) => (
                <option key={p} value={p}>
                  {getPaymentStatusDisplay(p).label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="admin-division-filter"
              className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted"
            >
              Division
            </label>
            <select
              id="admin-division-filter"
              value={divisionFilter}
              onChange={(e) => {
                setDivisionFilter(e.target.value);
                setOffset(0);
              }}
              className="h-10 w-full rounded-industrial border border-border bg-surface px-2.5 text-sm text-ink focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/25"
            >
              <option value="all">All Divisions</option>
              {divisions.map((div) => (
                <option key={div.id} value={div.slug}>
                  {div.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <Button
              variant="secondary"
              size="sm"
              className="h-10 w-full"
              onClick={handleResetFilters}
            >
              Reset Filters
            </Button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="admin-date-from"
              className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted"
            >
              Date From
            </label>
            <input
              id="admin-date-from"
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setOffset(0);
              }}
              className="h-10 w-full rounded-industrial border border-border bg-surface px-2.5 font-mono text-xs text-ink focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/25"
            />
          </div>
          <div>
            <label
              htmlFor="admin-date-to"
              className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted"
            >
              Date To
            </label>
            <input
              id="admin-date-to"
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setOffset(0);
              }}
              className="h-10 w-full rounded-industrial border border-border bg-surface px-2.5 font-mono text-xs text-ink focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/25"
            />
          </div>
        </div>
      </Card>

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-industrial border border-red-200 bg-[var(--color-status-error-bg)] px-4 py-3 text-sm text-[var(--color-status-error-ink)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      {actionMessage ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-industrial border border-emerald-200 bg-[var(--color-status-success-bg)] px-4 py-3 text-sm text-[var(--color-status-success-ink)]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{actionMessage}</span>
        </div>
      ) : null}

      {/* Loading skeleton */}
      {loading ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading jobs">
          {[1, 2, 3].map((row) => (
            <Card key={row} className="h-24 animate-pulse bg-surface/70 p-4" >
              <div className="h-4 w-1/3 rounded bg-border/70" />
              <div className="mt-3 h-3 w-2/3 rounded bg-border/50" />
            </Card>
          ))}
        </div>
      ) : orders.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="font-display text-base font-semibold text-ink">
            No matching print jobs
          </p>
          <p className="mt-1 text-sm text-muted">
            Adjust search terms, date bounds, division filters, or switch between
            Active Queue and Archive.
          </p>
          <Button
            variant="secondary"
            size="sm"
            className="mt-4"
            onClick={handleResetFilters}
          >
            Clear All Filters
          </Button>
        </Card>
      ) : (
        <>
          {/* Board mode (desktop multi-column) */}
          {viewMode === "board" ? (
            <div className="hidden gap-3 overflow-x-auto pb-2 lg:grid lg:grid-cols-6">
              {ORDER_PIPELINE_STEPS.map((col) => {
                const colOrders = orders.filter((o) => o.stage === col.stage);
                return (
                  <div
                    key={col.stage}
                    className="flex min-w-0 flex-col gap-2.5 rounded-industrial border border-border bg-canvas p-3"
                  >
                    <div className="flex items-center justify-between border-b border-border pb-2">
                      <span className="font-display text-xs font-semibold uppercase tracking-wide text-ink">
                        {col.label}
                      </span>
                      <Badge tone="neutral">{colOrders.length}</Badge>
                    </div>
                    {colOrders.length === 0 ? (
                      <p className="py-4 text-center font-mono text-[11px] text-muted">
                        Empty
                      </p>
                    ) : (
                      colOrders.map((order) => {
                        const readyBadge = getReadyForProductionBadge(order);
                        return (
                          <Link
                            key={order.id}
                            href={`/admin/orders/${order.id}`}
                            className="block rounded-industrial border border-border bg-surface p-2.5 transition-colors hover:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="truncate font-mono text-xs font-semibold text-ink">
                                {order.order_number}
                              </span>
                            </div>
                            <p className="mt-1 truncate text-xs font-medium text-ink">
                              {order.organization.name}
                            </p>
                            <p className="truncate text-[11px] text-muted">
                              {order.primary_product_name ??
                                formatDivisionLabel(order.divisions[0])}
                            </p>
                            <div className="mt-2 flex flex-wrap items-center gap-1">
                              <Badge tone={readyBadge.tone} className="text-[10px]">
                                {readyBadge.label}
                              </Badge>
                            </div>
                            <p className="mt-2 font-mono text-xs font-semibold text-ink tabular-nums">
                              {formatCurrency(order.total_gross, order.currency)}
                            </p>
                          </Link>
                        );
                      })
                    )}
                  </div>
                );
              })}
            </div>
          ) : null}

          {/* Mobile card list (always visible < lg; also shown when table mode is active on desktop via table below) */}
          <div
            className={
              viewMode === "board" ? "space-y-3 lg:hidden" : "space-y-3 lg:hidden"
            }
          >
            {orders.map((order) => {
              const stageMeta = getOrderStageDisplay(order.stage);
              const payMeta = getPaymentStatusDisplay(order.payment_status);
              const readyMeta = getReadyForProductionBadge(order);

              return (
                <Card key={order.id} className="space-y-3 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className="font-mono text-sm font-semibold text-ink underline-offset-4 hover:underline"
                      >
                        {order.order_number}
                      </Link>
                      <p className="text-xs text-muted">
                        {order.customer.full_name || order.customer.email} ·{" "}
                        {order.organization.name}
                      </p>
                    </div>
                    <p className="font-mono text-sm font-semibold text-ink tabular-nums">
                      {formatCurrency(order.total_gross, order.currency)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={stageMeta.tone}>{stageMeta.label}</Badge>
                    <Badge tone={payMeta.tone}>{payMeta.label}</Badge>
                    <Badge tone={readyMeta.tone}>
                      {order.ready_for_production ? (
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <Clock className="h-3 w-3" aria-hidden="true" />
                      )}
                      <span>{readyMeta.label}</span>
                    </Badge>
                    {order.is_archived ? <Badge tone="neutral">Archived</Badge> : null}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-xs text-muted">
                    <span>
                      {order.primary_product_name ??
                        formatDivisionLabel(order.divisions[0])}
                      {order.has_csv_variable_data
                        ? ` · CSV (${order.csv_row_count ?? 0})`
                        : ""}
                    </span>
                    <div className="flex items-center gap-2">
                      {order.stage === "completed" ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          loading={archivingOrderId === order.id}
                          onClick={() => void handleToggleArchive(order)}
                        >
                          {order.is_archived ? "Unarchive" : "Archive"}
                        </Button>
                      ) : null}
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className="inline-flex h-9 items-center justify-center rounded-industrial bg-accent px-3 font-display text-xs font-medium text-white"
                      >
                        Inspect Job
                      </Link>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Desktop structured industrial queue table */}
          {viewMode === "table" ? (
            <Card className="hidden overflow-hidden lg:block">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="border-b border-border bg-canvas font-mono text-[11px] uppercase tracking-wider text-muted">
                    <tr>
                      <th className="px-4 py-3">Order / Date</th>
                      <th className="px-4 py-3">Customer & Org</th>
                      <th className="px-4 py-3">Division & Spec</th>
                      <th className="px-4 py-3">Stage & Proof</th>
                      <th className="px-4 py-3">Ready Indicator</th>
                      <th className="px-4 py-3 text-right">Total (Inc. VAT)</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border bg-surface">
                    {orders.map((order) => {
                      const stageMeta = getOrderStageDisplay(order.stage);
                      const payMeta = getPaymentStatusDisplay(order.payment_status);
                      const readyMeta = getReadyForProductionBadge(order);

                      return (
                        <tr
                          key={order.id}
                          className="align-top transition-colors hover:bg-canvas/60"
                        >
                          <td className="px-4 py-3.5">
                            <Link
                              href={`/admin/orders/${order.id}`}
                              className="font-mono text-xs font-semibold text-ink hover:text-accent hover:underline"
                            >
                              {order.order_number}
                            </Link>
                            <div className="mt-0.5 font-mono text-[11px] text-muted">
                              {order.invoice_number}
                            </div>
                            <div className="mt-1 font-mono text-[10px] text-muted">
                              {formatUtcTimestamp(order.created_at)}
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="text-xs font-semibold text-ink">
                              {order.customer.full_name || "Customer"}
                            </div>
                            <div className="text-xs text-muted">
                              {order.customer.email}
                            </div>
                            <div className="mt-0.5 text-[11px] text-muted">
                              {order.organization.name}
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="text-xs font-medium text-ink">
                              {order.primary_product_name ??
                                formatDivisionLabel(order.divisions[0])}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1">
                              {order.divisions.map((slug) => (
                                <Badge key={slug} tone="neutral">
                                  {formatDivisionLabel(slug)}
                                </Badge>
                              ))}
                              {order.has_csv_variable_data ? (
                                <Badge tone="accent">
                                  <FileSpreadsheet
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                  <span>CSV · {order.csv_row_count ?? 0}</span>
                                </Badge>
                              ) : null}
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge tone={stageMeta.tone}>{stageMeta.label}</Badge>
                              <Badge tone={payMeta.tone}>{payMeta.label}</Badge>
                            </div>
                            <div className="mt-1 font-mono text-[11px] text-muted">
                              {order.latest_proof_version !== null
                                ? `Proof v${order.latest_proof_version} · ${order.latest_proof_status ?? "—"}`
                                : "No proof generated yet"}
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <Badge tone={readyMeta.tone}>
                              {order.ready_for_production ? (
                                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              ) : (
                                <Clock className="h-3 w-3" aria-hidden="true" />
                              )}
                              <span>{readyMeta.label}</span>
                            </Badge>
                            <div className="mt-1 font-mono text-[11px] text-muted">
                              {order.production_file_count} print file
                              {order.production_file_count === 1 ? "" : "s"}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-xs font-semibold text-ink tabular-nums">
                            <div>
                              {formatCurrency(order.total_gross, order.currency)}
                            </div>
                            {order.is_archived ? (
                              <Badge tone="neutral" className="mt-1">
                                Archived
                              </Badge>
                            ) : null}
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <div className="flex justify-end gap-2">
                              {order.stage === "completed" ? (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  loading={archivingOrderId === order.id}
                                  onClick={() => void handleToggleArchive(order)}
                                >
                                  {order.is_archived ? (
                                    <ArchiveRestore
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                                  )}
                                  <span>
                                    {order.is_archived ? "Unarchive" : "Archive"}
                                  </span>
                                </Button>
                              ) : null}
                              <Link
                                href={`/admin/orders/${order.id}`}
                                className="inline-flex h-9 items-center justify-center rounded-industrial bg-ink px-3 font-display text-xs font-medium text-surface transition-colors hover:bg-ink/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                              >
                                Open Dossier
                              </Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          ) : null}

          {/* Pagination */}
          {totalOrders > PAGE_LIMIT ? (
            <div className="flex items-center justify-between border-t border-border pt-4">
              <p className="font-mono text-xs text-muted tabular-nums">
                Showing {offset + 1}–{Math.min(offset + PAGE_LIMIT, totalOrders)} of{" "}
                {totalOrders}
              </p>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={offset === 0}
                  onClick={() => setOffset(Math.max(0, offset - PAGE_LIMIT))}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={offset + PAGE_LIMIT >= totalOrders}
                  onClick={() => setOffset(offset + PAGE_LIMIT)}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </AdminShell>
  );
}
