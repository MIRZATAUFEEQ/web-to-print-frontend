"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileCheck2,
  FileText,
  Loader2,
  Package,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ApiClientError, customerApi } from "@/lib/api-client";
import {
  formatInvoiceDate,
  resolveCheckoutRedirect,
} from "@/lib/checkout-helpers";
import { formatCurrency } from "@/lib/configurator-helpers";
import {
  formatDivisionLabel,
  getOrderStageDisplay,
  getPaymentStatusDisplay,
  validateReorderQuantity,
} from "@/lib/customer-helpers";
import { getProofStatusDisplay } from "@/lib/proof-helpers";
import type {
  CustomerOrderDetail,
  CustomerOrderSummary,
  ReorderOrderResult,
} from "@/types/customer";
import type { OrderStage } from "@/types/domain";
import { OrderPipelineStepper } from "./order-pipeline-stepper";

export interface OrderHistoryPanelProps {
  orders: CustomerOrderSummary[];
  accessToken: string;
  stageFilter: OrderStage | "all";
  loadingOrders: boolean;
  onStageFilterChange: (nextStage: OrderStage | "all") => void;
  onOrderReordered: (result: ReorderOrderResult) => Promise<void> | void;
}

const STAGE_FILTER_OPTIONS: ReadonlyArray<{
  value: OrderStage | "all";
  label: string;
}> = [
  { value: "all", label: "All Stages" },
  { value: "quote", label: "Quote" },
  { value: "order", label: "Order" },
  { value: "artwork", label: "Artwork" },
  { value: "proof", label: "Proof" },
  { value: "production", label: "Production" },
  { value: "completed", label: "Completed" },
];

/**
 * PRD §10 Modules #3 & #4: Order History with 6-stage pipeline progress, expandable item details,
 * and One-Click Reorder with live server repricing & optional quantity adjustment.
 */
export function OrderHistoryPanel({
  orders,
  accessToken,
  stageFilter,
  loadingOrders,
  onStageFilterChange,
  onOrderReordered,
}: OrderHistoryPanelProps) {
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [detailCache, setDetailCache] = useState<Record<string, CustomerOrderDetail>>({});
  const [detailLoadingId, setDetailLoadingId] = useState<string | null>(null);
  const [detailError, setDetailError] = useState<Record<string, string>>({});

  const [qtyOpenOrderId, setQtyOpenOrderId] = useState<string | null>(null);
  const [qtyValues, setQtyValues] = useState<Record<string, string>>({});
  const [qtyErrors, setQtyErrors] = useState<Record<string, string>>({});
  const [reorderingId, setReorderingId] = useState<string | null>(null);
  const [reorderError, setReorderError] = useState<Record<string, string>>({});
  const [reorderSuccess, setReorderSuccess] = useState<{
    sourceOrderId: string;
    result: ReorderOrderResult;
    safeCheckoutHref: string | null;
  } | null>(null);

  async function toggleOrderDetail(orderId: string) {
    if (expandedOrderId === orderId) {
      setExpandedOrderId(null);
      return;
    }

    setExpandedOrderId(orderId);
    if (detailCache[orderId]) {
      return;
    }

    setDetailLoadingId(orderId);
    setDetailError((prev) => {
      const next = { ...prev };
      delete next[orderId];
      return next;
    });

    try {
      const detail = await customerApi.getOrderDetail(orderId, accessToken);
      setDetailCache((prev) => ({ ...prev, [orderId]: detail }));
    } catch (err: unknown) {
      setDetailError((prev) => ({
        ...prev,
        [orderId]:
          err instanceof ApiClientError
            ? err.message
            : "Unable to load line-item specifications.",
      }));
    } finally {
      setDetailLoadingId(null);
    }
  }

  async function handleReorder(order: CustomerOrderSummary) {
    const rawQty = qtyValues[order.id] ?? "";
    const qtyValidation = validateReorderQuantity(rawQty);
    if (!qtyValidation.valid) {
      setQtyErrors((prev) => ({ ...prev, [order.id]: qtyValidation.error }));
      return;
    }

    setQtyErrors((prev) => {
      const next = { ...prev };
      delete next[order.id];
      return next;
    });
    setReorderError((prev) => {
      const next = { ...prev };
      delete next[order.id];
      return next;
    });

    setReorderingId(order.id);
    try {
      const result = await customerApi.reorderOrder(
        order.id,
        qtyValidation.quantity !== undefined
          ? { quantity: qtyValidation.quantity }
          : {},
        accessToken
      );

      const safeHref = resolveCheckoutRedirect(
        result.checkoutUrl,
        typeof window !== "undefined" ? window.location.origin : undefined
      );

      setReorderSuccess({
        sourceOrderId: order.id,
        result,
        safeCheckoutHref: safeHref,
      });

      await onOrderReordered(result);
    } catch (err: unknown) {
      setReorderError((prev) => ({
        ...prev,
        [order.id]:
          err instanceof ApiClientError
            ? err.message
            : "Unable to clone order for reorder.",
      }));
    } finally {
      setReorderingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-ink sm:text-xl">
            Order History & One-Click Reorder
          </h2>
          <p className="text-xs text-muted sm:text-sm">
            Track job stages from Quote to Completed or re-order saved jobs at live catalog pricing.
          </p>
        </div>

        <div
          role="group"
          aria-label="Filter orders by pipeline stage"
          className="flex flex-wrap gap-1.5"
        >
          {STAGE_FILTER_OPTIONS.map((option) => {
            const active = stageFilter === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() => onStageFilterChange(option.value)}
                className={[
                  "rounded-industrial border px-2.5 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors",
                  active
                    ? "border-accent bg-accent text-white"
                    : "border-border bg-surface text-muted hover:border-ink/40 hover:text-ink",
                ].join(" ")}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {reorderSuccess ? (
        <Card className="border-emerald-300 bg-[var(--color-status-success-bg)] p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <CheckCircle2
                className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-status-success-ink)]"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="font-display text-sm font-semibold text-ink">
                  Reorder Created: {reorderSuccess.result.orderNumber}
                </p>
                <p className="text-xs text-ink/80">
                  Recalculated live VAT-inclusive total:{" "}
                  <strong className="font-mono tabular-nums">
                    {formatCurrency(
                      reorderSuccess.result.pricing.total_gross,
                      reorderSuccess.result.pricing.currency
                    )}
                  </strong>{" "}
                  ({reorderSuccess.result.pricing.quantity} units ·{" "}
                  {reorderSuccess.result.pricing.discount_percent}% volume discount).
                </p>
              </div>
            </div>

            {reorderSuccess.safeCheckoutHref ? (
              <a
                href={reorderSuccess.safeCheckoutHref}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-industrial bg-accent px-4 font-display text-xs font-medium tracking-tight text-white shadow-industrial transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
              >
                <span>Proceed to Checkout Payment</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            ) : null}
          </div>
        </Card>
      ) : null}

      {loadingOrders ? (
        <Card className="flex items-center justify-center gap-2 p-8 text-sm text-muted">
          <Loader2 className="h-4 w-4 animate-spin text-accent" aria-hidden="true" />
          <span>Loading order history...</span>
        </Card>
      ) : orders.length === 0 ? (
        <Card className="space-y-3 p-6 text-center sm:p-8">
          <Package className="mx-auto h-7 w-7 text-muted" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-display text-base font-semibold text-ink">
              {stageFilter === "all"
                ? "No orders placed yet"
                : `No orders in '${stageFilter}' stage`}
            </p>
            <p className="text-xs text-muted sm:text-sm">
              Configure a product with instant live pricing or launch the browser designer to start an order.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2.5 pt-1">
            <Link
              href="/calculator"
              className="inline-flex h-10 items-center justify-center rounded-industrial bg-accent px-4 font-display text-xs font-medium text-white shadow-industrial hover:bg-accent-hover"
            >
              Configure & Price Now
            </Link>
            {stageFilter !== "all" ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => onStageFilterChange("all")}
              >
                Show All Stages
              </Button>
            ) : null}
          </div>
        </Card>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const stageMeta = getOrderStageDisplay(order.stage);
            const paymentMeta = getPaymentStatusDisplay(order.payment_status);
            const proofMeta = order.latest_proof_status
              ? getProofStatusDisplay(order.latest_proof_status)
              : null;
            const isExpanded = expandedOrderId === order.id;
            const detail = detailCache[order.id];
            const isQtyOpen = qtyOpenOrderId === order.id;
            const isSingleItem = order.item_count === 1;

            return (
              <Card key={order.id} className="overflow-hidden p-4 sm:p-6">
                <div className="flex flex-col gap-4 border-b border-border pb-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-ink tabular-nums">
                        {order.order_number}
                      </span>
                      <Badge tone={stageMeta.tone}>{stageMeta.label}</Badge>
                      <Badge tone={paymentMeta.tone}>{paymentMeta.label}</Badge>
                      {order.latest_proof_version !== null && proofMeta ? (
                        <Badge tone={proofMeta.tone}>
                          v{order.latest_proof_version} · {proofMeta.label}
                        </Badge>
                      ) : null}
                      {order.reordered_from_order_id ? (
                        <Badge tone="neutral">
                          <RotateCcw className="h-3 w-3" aria-hidden="true" />
                          <span>Reorder</span>
                        </Badge>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                      <span className="font-medium text-ink">
                        {order.primary_product_name ?? "Configured Print Job"}
                      </span>
                      <span>
                        {formatDivisionLabel(order.primary_division_slug)}
                      </span>
                      <span className="font-mono tabular-nums">
                        Placed {formatInvoiceDate(order.created_at)}
                      </span>
                      <span className="font-mono tabular-nums">
                        {order.item_count} item{order.item_count === 1 ? "" : "s"}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 lg:flex-col lg:items-end lg:gap-1">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
                      Total (inc. VAT)
                    </span>
                    <span className="font-mono text-lg font-semibold text-ink tabular-nums">
                      {formatCurrency(order.total_gross, order.currency)}
                    </span>
                  </div>
                </div>

                <div className="mt-4">
                  <OrderPipelineStepper stage={order.stage} />
                </div>

                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/orders/${order.id}/proofs`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-industrial border border-border bg-surface px-3 font-display text-xs font-medium text-ink transition-colors hover:border-ink/40"
                    >
                      <FileCheck2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                      <span>
                        {order.latest_proof_version
                          ? `Proofs (v${order.latest_proof_version})`
                          : "Proofs"}
                      </span>
                    </Link>

                    <Link
                      href={`/orders/${order.id}/invoice`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-industrial border border-border bg-surface px-3 font-display text-xs font-medium text-ink transition-colors hover:border-ink/40"
                    >
                      <FileText className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                      <span>VAT Invoice</span>
                    </Link>

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => void toggleOrderDetail(order.id)}
                      aria-expanded={isExpanded}
                    >
                      <span>{isExpanded ? "Hide Specs" : "Specs & History"}</span>
                      {isExpanded ? (
                        <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </Button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {order.can_reorder && isSingleItem ? (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          setQtyOpenOrderId((prev) =>
                            prev === order.id ? null : order.id
                          )
                        }
                      >
                        Adjust Qty
                      </Button>
                    ) : null}

                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      disabled={!order.can_reorder}
                      loading={reorderingId === order.id}
                      onClick={() => void handleReorder(order)}
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>One-Click Reorder</span>
                    </Button>
                  </div>
                </div>

                {isQtyOpen ? (
                  <div className="mt-3 rounded-industrial border border-border bg-canvas p-3">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                      <div className="max-w-xs flex-1">
                        <Input
                          label="Reorder Quantity (Optional)"
                          type="number"
                          min={1}
                          max={1000000}
                          placeholder="Leave blank to keep original quantity"
                          value={qtyValues[order.id] ?? ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            setQtyValues((prev) => ({ ...prev, [order.id]: val }));
                          }}
                          error={qtyErrors[order.id]}
                        />
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        loading={reorderingId === order.id}
                        onClick={() => void handleReorder(order)}
                      >
                        <span>Reprice & Reorder</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                ) : null}

                {reorderError[order.id] ? (
                  <div
                    role="alert"
                    className="mt-3 flex items-start gap-2 rounded-industrial border border-red-200 bg-[var(--color-status-error-bg)] p-3 text-xs text-[var(--color-status-error-ink)]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{reorderError[order.id]}</span>
                  </div>
                ) : null}

                {isExpanded ? (
                  <div className="mt-4 space-y-3 border-t border-border pt-4">
                    {detailLoadingId === order.id ? (
                      <div className="flex items-center gap-2 text-xs text-muted">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        <span>Loading line-item specs...</span>
                      </div>
                    ) : detailError[order.id] ? (
                      <p className="text-xs text-[var(--color-status-error-ink)]">
                        {detailError[order.id]}
                      </p>
                    ) : detail ? (
                      <div className="space-y-3">
                        <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
                          Configured Line Items & Proof State
                        </p>
                        <div className="grid gap-3 md:grid-cols-2">
                          {detail.items.map((item) => (
                            <div
                              key={item.id}
                              className="rounded-industrial border border-border bg-canvas p-3 text-xs"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <span className="font-semibold text-ink">
                                  {item.product_name}
                                </span>
                                <span className="font-mono text-ink tabular-nums">
                                  {formatCurrency(item.line_total_gross, detail.currency)}
                                </span>
                              </div>
                              <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-muted">
                                <div>
                                  <dt className="inline">Size: </dt>
                                  <dd className="inline font-mono text-ink tabular-nums">
                                    {item.configuration.width_mm}×{item.configuration.height_mm}mm
                                  </dd>
                                </div>
                                <div>
                                  <dt className="inline">Qty: </dt>
                                  <dd className="inline font-mono text-ink tabular-nums">
                                    {item.quantity}
                                  </dd>
                                </div>
                                <div>
                                  <dt className="inline">Material: </dt>
                                  <dd className="inline font-mono text-ink">
                                    {item.configuration.material_key}
                                  </dd>
                                </div>
                                <div>
                                  <dt className="inline">Orientation: </dt>
                                  <dd className="inline font-mono text-ink">
                                    {item.configuration.orientation}
                                  </dd>
                                </div>
                              </dl>
                              {item.has_csv_variable_data ? (
                                <p className="mt-2 font-mono text-[11px] text-ink">
                                  CSV variable data: {item.csv_row_count ?? 0} rows merged
                                </p>
                              ) : null}
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
