"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileJson,
  RefreshCw,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/context/auth-context";
import { adminApi, ApiClientError, catalogApi } from "@/lib/api-client";
import { formatUtcTimestamp } from "@/lib/admin-helpers";
import { formatCurrency } from "@/lib/configurator-helpers";
import { getOrderStageDisplay, ORDER_PIPELINE_STEPS } from "@/lib/customer-helpers";
import type { AdminAnalyticsReport, XeroExportResult } from "@/types/admin";
import type { CatalogDivision } from "@/types/catalog";
import { AdminShell } from "./admin-shell";

/**
 * Admin Revenue Analytics, Division Throughput & Xero Export view (`/admin/analytics`).
 */
export function AdminAnalyticsView() {
  const { accessToken } = useAuth();

  const [divisions, setDivisions] = useState<CatalogDivision[]>([]);
  const [report, setReport] = useState<AdminAnalyticsReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [division, setDivision] = useState("all");
  const [includeRefunded, setIncludeRefunded] = useState(true);
  const [markExported, setMarkExported] = useState(false);

  const [exportingCsv, setExportingCsv] = useState(false);
  const [loadingXeroJson, setLoadingXeroJson] = useState(false);
  const [xeroPreview, setXeroPreview] = useState<XeroExportResult | null>(null);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    catalogApi
      .listDivisions({ signal: controller.signal })
      .then((res) => setDivisions(res.items))
      .catch(() => {
        // Non-blocking fallback.
      });
    return () => controller.abort();
  }, []);

  const loadAnalytics = useCallback(
    async (signal?: AbortSignal) => {
      if (!accessToken) {
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const res = await adminApi.getAnalytics(
          accessToken,
          {
            ...(dateFrom ? { dateFrom } : {}),
            ...(dateTo ? { dateTo } : {}),
            ...(division !== "all" ? { division } : {}),
          },
          { ...(signal ? { signal } : {}) }
        );
        setReport(res);
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
        setError(
          err instanceof ApiClientError
            ? err.message
            : "Failed loading analytics report."
        );
      } finally {
        setLoading(false);
      }
    },
    [accessToken, dateFrom, dateTo, division]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadAnalytics(controller.signal);
    return () => controller.abort();
  }, [loadAnalytics, reloadTick]);

  const handleDownloadXeroCsv = async (): Promise<void> => {
    if (!accessToken) {
      return;
    }
    setExportingCsv(true);
    setError(null);
    setExportMessage(null);
    try {
      const { csvText, filename } = await adminApi.exportXeroCsv(accessToken, {
        ...(dateFrom ? { dateFrom } : {}),
        ...(dateTo ? { dateTo } : {}),
        includeRefunded,
        markExported,
      });

      const blob = new Blob([csvText], { type: "text/csv;charset=utf-8;" });
      const blobUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = blobUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(blobUrl);

      setExportMessage(`Downloaded Xero CSV export (${filename}).`);
    } catch (err: unknown) {
      setError(
        err instanceof ApiClientError ? err.message : "Xero CSV export failed."
      );
    } finally {
      setExportingCsv(false);
    }
  };

  const handlePreviewXeroJson = async (): Promise<void> => {
    if (!accessToken) {
      return;
    }
    setLoadingXeroJson(true);
    setError(null);
    setExportMessage(null);
    try {
      const res = await adminApi.exportXeroJson(accessToken, {
        ...(dateFrom ? { dateFrom } : {}),
        ...(dateTo ? { dateTo } : {}),
        includeRefunded,
        markExported: false,
      });
      setXeroPreview(res);
      setExportMessage(
        `Loaded Xero JSON batch (${res.invoice_count} invoices, ${res.row_count} lines).`
      );
    } catch (err: unknown) {
      setError(
        err instanceof ApiClientError ? err.message : "Xero JSON preview failed."
      );
    } finally {
      setLoadingXeroJson(false);
    }
  };

  return (
    <AdminShell
      title="Reports, Division Throughput & Xero Export"
      subtitle="Payment-status-verified analytics excluding unpaid/failed checkouts, tracking refunded adjustments explicitly alongside Xero ACCREC exports."
      actions={
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setReloadTick((v) => v + 1)}
          disabled={loading}
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Refresh Report</span>
        </Button>
      }
    >
      {/* Filters */}
      <Card className="grid gap-3 p-4 sm:grid-cols-3">
        <div>
          <label
            htmlFor="analytics-date-from"
            className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted"
          >
            Date From
          </label>
          <input
            id="analytics-date-from"
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="h-10 w-full rounded-industrial border border-border bg-surface px-2.5 font-mono text-xs text-ink"
          />
        </div>
        <div>
          <label
            htmlFor="analytics-date-to"
            className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted"
          >
            Date To
          </label>
          <input
            id="analytics-date-to"
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="h-10 w-full rounded-industrial border border-border bg-surface px-2.5 font-mono text-xs text-ink"
          />
        </div>
        <div>
          <label
            htmlFor="analytics-division"
            className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted"
          >
            Division Filter
          </label>
          <select
            id="analytics-division"
            value={division}
            onChange={(e) => setDivision(e.target.value)}
            className="h-10 w-full rounded-industrial border border-border bg-surface px-2.5 text-sm text-ink"
          >
            <option value="all">All Divisions</option>
            {divisions.map((div) => (
              <option key={div.id} value={div.slug}>
                {div.name}
              </option>
            ))}
          </select>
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

      {exportMessage ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-industrial border border-emerald-200 bg-[var(--color-status-success-bg)] px-4 py-3 text-sm text-[var(--color-status-success-ink)]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{exportMessage}</span>
        </div>
      ) : null}

      {loading || !report ? (
        <Card className="p-8 text-center text-sm text-muted">
          {loading ? "Aggregating paid revenue & throughput..." : "No analytics available."}
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Revenue & Order KPIs */}
          <section aria-label="Revenue totals" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="p-4">
              <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
                Recognized Gross (Paid)
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold text-ink tabular-nums">
                {formatCurrency(
                  report.revenue.recognized_gross_revenue,
                  report.revenue.currency
                )}
              </p>
              <p className="mt-1 font-mono text-[11px] text-muted tabular-nums">
                Net {formatCurrency(report.revenue.recognized_net_revenue, report.revenue.currency)} · VAT{" "}
                {formatCurrency(report.revenue.recognized_vat_total, report.revenue.currency)}
              </p>
            </Card>

            <Card className="p-4">
              <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
                Net Settled After Refunds
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
                {formatCurrency(
                  report.revenue.net_settled_after_refunds_gross,
                  report.revenue.currency
                )}
              </p>
              <p className="mt-1 font-mono text-[11px] text-muted tabular-nums">
                Refunded:{" "}
                {formatCurrency(report.revenue.refunded_gross_total, report.revenue.currency)} (
                {report.totals.refunded_orders_count})
              </p>
            </Card>

            <Card className="p-4">
              <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
                Paid Orders & AOV
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold text-ink tabular-nums">
                {report.totals.paid_orders_count} paid
              </p>
              <p className="mt-1 font-mono text-[11px] text-muted tabular-nums">
                AOV:{" "}
                {formatCurrency(
                  report.revenue.average_paid_order_value_gross,
                  report.revenue.currency
                )}
              </p>
            </Card>

            <Card className="p-4">
              <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
                Excluded Non-Paid
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold text-amber-700 tabular-nums">
                {report.totals.unpaid_orders_count + report.totals.failed_orders_count}
              </p>
              <p className="mt-1 font-mono text-[11px] text-muted tabular-nums">
                {report.totals.unpaid_orders_count} unpaid · {report.totals.failed_orders_count} failed (excluded)
              </p>
            </Card>
          </section>

          {/* Pipeline stage counts */}
          <Card className="space-y-3 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-ink">
                Pipeline Stage Distribution
              </h2>
              <span className="font-mono text-xs text-muted">
                Ready for print: {report.totals.ready_for_production_count} · Archived:{" "}
                {report.totals.archived_count}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
              {ORDER_PIPELINE_STEPS.map((step) => {
                const count = report.pipeline_stages[step.stage] ?? 0;
                const badge = getOrderStageDisplay(step.stage);
                return (
                  <div
                    key={step.stage}
                    className="rounded-industrial border border-border bg-canvas p-3"
                  >
                    <Badge tone={badge.tone}>{step.label}</Badge>
                    <p className="mt-2 font-mono text-xl font-semibold text-ink tabular-nums">
                      {count}
                    </p>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Division Throughput Table */}
          <Card className="overflow-hidden">
            <div className="border-b border-border px-5 py-4">
              <h2 className="font-display text-base font-semibold text-ink">
                Product-Family Throughput
              </h2>
            </div>
            {report.division_throughput.length === 0 ? (
              <p className="p-6 text-sm text-muted">
                No division throughput recorded for this filter range.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="border-b border-border bg-canvas font-mono text-[11px] uppercase tracking-wider text-muted">
                    <tr>
                      <th className="px-4 py-3">Division</th>
                      <th className="px-4 py-3 text-right">Orders</th>
                      <th className="px-4 py-3 text-right">Line Items</th>
                      <th className="px-4 py-3 text-right">Total Units</th>
                      <th className="px-4 py-3 text-right">Paid Net</th>
                      <th className="px-4 py-3 text-right">Paid Gross (Inc. VAT)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border bg-surface font-mono text-xs tabular-nums">
                    {report.division_throughput.map((row) => (
                      <tr key={row.division_slug}>
                        <td className="px-4 py-3 font-sans font-semibold text-ink">
                          {row.division_name}
                        </td>
                        <td className="px-4 py-3 text-right">{row.order_count}</td>
                        <td className="px-4 py-3 text-right">{row.item_count}</td>
                        <td className="px-4 py-3 text-right">{row.total_units}</td>
                        <td className="px-4 py-3 text-right">
                          {formatCurrency(row.paid_net_revenue, report.revenue.currency)}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-ink">
                          {formatCurrency(row.paid_gross_revenue, report.revenue.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* Xero Accounting Export */}
          <Card className="space-y-4 p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-base font-semibold text-ink">
                  Xero-Ready Accounting Export
                </h2>
                <p className="text-xs text-muted">
                  Exports paid ACCREC sales invoices (and optional negative refund lines),
                  neutralizing CSV formula cells cleanly.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  loading={loadingXeroJson}
                  onClick={() => void handlePreviewXeroJson()}
                >
                  <FileJson className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Preview Xero JSON</span>
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  loading={exportingCsv}
                  onClick={() => void handleDownloadXeroCsv()}
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Download Xero CSV</span>
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap gap-5 border-t border-border pt-3 text-xs text-ink">
              <label
                htmlFor="analytics-include-refunded"
                className="inline-flex cursor-pointer items-center gap-2"
              >
                <input
                  id="analytics-include-refunded"
                  name="include_refunded"
                  type="checkbox"
                  checked={includeRefunded}
                  onChange={(e) => setIncludeRefunded(e.target.checked)}
                  className="h-4 w-4 rounded border-border accent-accent"
                />
                <span>Include Refunded Orders (Negative Credit Lines)</span>
              </label>

              <label
                htmlFor="analytics-mark-exported"
                className="inline-flex cursor-pointer items-center gap-2"
              >
                <input
                  id="analytics-mark-exported"
                  name="mark_exported"
                  type="checkbox"
                  checked={markExported}
                  onChange={(e) => setMarkExported(e.target.checked)}
                  className="h-4 w-4 rounded border-border accent-accent"
                />
                <span>Mark CSV-Exported Orders as &apos;exported&apos;</span>
              </label>
            </div>

            {xeroPreview ? (
              <div className="space-y-3 rounded-industrial border border-border bg-canvas p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
                  <span>
                    Adapter: <strong>{xeroPreview.adapter}</strong> ·{" "}
                    {xeroPreview.invoice_count} invoices · {xeroPreview.row_count} lines
                  </span>
                  <span>
                    Net Settled:{" "}
                    <strong>
                      {formatCurrency(
                        xeroPreview.totals.net_settled_gross,
                        xeroPreview.totals.currency
                      )}
                    </strong>{" "}
                    ({formatUtcTimestamp(xeroPreview.generated_at)})
                  </span>
                </div>

                {xeroPreview.rows.length > 0 ? (
                  <div className="max-h-72 overflow-auto rounded-industrial border border-border bg-surface">
                    <table className="w-full border-collapse text-left font-mono text-[11px] tabular-nums">
                      <thead className="border-b border-border bg-canvas text-muted">
                        <tr>
                          <th className="px-3 py-2">Invoice #</th>
                          <th className="px-3 py-2">Contact</th>
                          <th className="px-3 py-2">Account</th>
                          <th className="px-3 py-2">Status</th>
                          <th className="px-3 py-2 text-right">Net</th>
                          <th className="px-3 py-2 text-right">Tax</th>
                          <th className="px-3 py-2 text-right">Gross</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {xeroPreview.rows.slice(0, 20).map((row, idx) => (
                          <tr key={`${row.invoice_number}-${idx}`}>
                            <td className="px-3 py-2 font-semibold">{row.invoice_number}</td>
                            <td className="px-3 py-2">{row.contact_name}</td>
                            <td className="px-3 py-2">{row.account_code}</td>
                            <td className="px-3 py-2">{row.payment_status}</td>
                            <td className="px-3 py-2 text-right">
                              {formatCurrency(row.line_amount_net, row.currency)}
                            </td>
                            <td className="px-3 py-2 text-right">
                              {formatCurrency(row.tax_amount, row.currency)}
                            </td>
                            <td className="px-3 py-2 text-right font-semibold">
                              {formatCurrency(row.line_total_gross, row.currency)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
              </div>
            ) : null}
          </Card>
        </div>
      )}
    </AdminShell>
  );
}
