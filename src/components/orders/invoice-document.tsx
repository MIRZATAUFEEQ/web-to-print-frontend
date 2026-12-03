"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Download,
  FileText,
  Loader2,
  Printer,
} from "lucide-react";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/context/auth-context";
import { ApiClientError, ordersApi } from "@/lib/api-client";
import { formatInvoiceDate } from "@/lib/checkout-helpers";
import { formatCurrency } from "@/lib/configurator-helpers";
import type { OrderInvoiceView } from "@/types/orders";

export interface InvoiceDocumentProps {
  orderId: string;
}

function getPaymentBadgeTone(status: OrderInvoiceView["payment_status"]): BadgeTone {
  switch (status) {
    case "paid":
      return "success";
    case "failed":
      return "error";
    case "refunded":
      return "neutral";
    default:
      return "warning";
  }
}

/**
 * Formatted printable VAT Invoice & Receipt view (`/orders/[id]/invoice`).
 * Explicitly excludes production files and admin-internal records.
 */
export function InvoiceDocument({ orderId }: InvoiceDocumentProps) {
  const { accessToken } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [invoice, setInvoice] = useState<OrderInvoiceView | null>(null);

  useEffect(() => {
    if (!accessToken || !orderId) {
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    ordersApi
      .getInvoice(orderId, accessToken, { signal: controller.signal })
      .then((res) => setInvoice(res))
      .catch((err: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        setError(
          err instanceof ApiClientError
            ? err.message
            : "Unable to load invoice document."
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [accessToken, orderId]);

  function handleDownloadReceiptJson() {
    if (!invoice) {
      return;
    }
    const safeReceipt = {
      order_number: invoice.order_number,
      invoice_number: invoice.invoice_number,
      issue_date: invoice.created_at,
      payment_status: invoice.payment_status,
      currency: invoice.currency,
      subtotal_net: invoice.subtotal_net,
      discount_total: invoice.discount_total,
      net_after_discount: invoice.net_after_discount,
      vat_rate: invoice.vat_rate,
      vat_amount: invoice.vat_amount,
      total_gross: invoice.total_gross,
      customer: invoice.customer,
      organization: invoice.organization,
      items: invoice.items.map((item) => ({
        product_name: item.product_name,
        division_slug: item.division_slug,
        quantity: item.quantity,
        width_mm: item.configuration.width_mm,
        height_mm: item.configuration.height_mm,
        material_key: item.configuration.material_key,
        unit_price_net: item.unit_price_net,
        discount_percent: item.discount_percent,
        line_total_net: item.line_total_net,
        line_vat: item.line_vat,
        line_total_gross: item.line_total_gross,
      })),
    };

    const blob = new Blob([JSON.stringify(safeReceipt, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${invoice.invoice_number}-vat-receipt.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  if (loading) {
    return (
      <main className="mx-auto flex w-full max-w-4xl flex-1 items-center justify-center px-4 py-16">
        <Card className="flex items-center gap-3 p-6">
          <Loader2 className="h-5 w-5 animate-spin text-accent" aria-hidden="true" />
          <span className="text-sm text-muted">Loading VAT invoice record...</span>
        </Card>
      </main>
    );
  }

  if (error || !invoice) {
    return (
      <main className="mx-auto w-full max-w-3xl px-4 py-12">
        <Card className="space-y-4 p-6">
          <div className="flex items-center gap-2 text-[var(--color-status-error-ink)]">
            <AlertCircle className="h-5 w-5" aria-hidden="true" />
            <h1 className="font-display text-xl font-semibold">Invoice Unavailable</h1>
          </div>
          <p className="text-sm text-muted">{error ?? "Unable to find VAT invoice."}</p>
          <Link href="/dashboard">
            <Button variant="primary">Back to Dashboard</Button>
          </Link>
        </Card>
      </main>
    );
  }

  const billingEmail = invoice.organization.billing_email || invoice.customer.email;

  return (
    <main className="mx-auto w-full max-w-4xl space-y-5 px-4 py-8 sm:px-6 print:p-0">
      {/* Screen-only toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={`/checkout/success?orderId=${encodeURIComponent(invoice.order_id)}`}
          className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-muted hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Order Confirmation</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={handleDownloadReceiptJson}>
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download JSON Receipt</span>
          </Button>
          <Button variant="primary" size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Print / Save as PDF</span>
          </Button>
        </div>
      </div>

      {/* Printable Invoice Sheet */}
      <Card
        data-testid="vat-invoice-document"
        className="space-y-8 border-ink/20 bg-white p-6 sm:p-10 print:border-none print:shadow-none"
      >
        {/* Document Header */}
        <div className="flex flex-col justify-between gap-6 border-b border-ink/15 pb-6 sm:flex-row sm:items-start">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-accent" aria-hidden="true" />
              <span className="font-mono text-xs font-semibold uppercase tracking-widest text-muted">
                VAT Tax Invoice / Receipt
              </span>
            </div>
            <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">
              DIGITAL HEROES PRINT HOUSE
            </h1>
            <p className="font-mono text-xs text-muted">
              Trade &amp; Custom Print Production · digitalheroes.co.in
            </p>
          </div>

          <div className="space-y-2 sm:text-right">
            <div className="flex flex-wrap gap-2 sm:justify-end">
              <Badge tone={getPaymentBadgeTone(invoice.payment_status)}>
                {invoice.payment_status.toUpperCase()}
              </Badge>
              <Badge tone="neutral">Stage: {invoice.stage.toUpperCase()}</Badge>
            </div>
            <p className="font-mono text-sm font-semibold text-ink tabular-nums">
              {invoice.invoice_number}
            </p>
            <p className="font-mono text-xs text-muted tabular-nums">
              Order Ref: {invoice.order_number}
            </p>
            <p className="font-mono text-xs text-muted tabular-nums">
              Issued (UTC): {formatInvoiceDate(invoice.created_at)}
            </p>
          </div>
        </div>

        {/* Billing Party */}
        <div className="grid gap-6 sm:grid-cols-2">
          <div className="space-y-1">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
              Billed To
            </p>
            <p className="font-display text-base font-semibold text-ink">
              {invoice.organization.name}
            </p>
            {invoice.customer.full_name ? (
              <p className="text-sm text-ink">{invoice.customer.full_name}</p>
            ) : null}
            <p className="font-mono text-xs text-muted">{billingEmail}</p>
            {invoice.organization.tax_number ? (
              <p className="font-mono text-xs text-muted">
                Tax / VAT Reg: {invoice.organization.tax_number}
              </p>
            ) : null}
          </div>

          <div className="space-y-1 sm:text-right">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
              Accounting &amp; Tax Reference
            </p>
            <p className="font-mono text-xs text-ink">
              Currency: {invoice.currency} · VAT Rate:{" "}
              {Math.round(invoice.vat_rate * 100)}%
            </p>
            <p className="font-mono text-xs text-muted">
              Accounting Ref: {invoice.xero_payload?.Type ?? "ACCREC"} ·{" "}
              {invoice.xero_sync_status.toUpperCase()}
            </p>
          </div>
        </div>

        {/* Line Items Table (desktop) & Stacked Spec Rows (mobile) */}
        <div className="space-y-3">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
            Order Line Items
          </p>

          <div className="overflow-x-auto rounded-industrial border border-border">
            <table className="w-full min-w-[540px] border-collapse text-left text-xs tabular-nums">
              <thead>
                <tr className="border-b border-border bg-canvas font-mono text-[11px] uppercase tracking-wider text-muted">
                  <th className="px-3.5 py-2.5">Description &amp; Spec</th>
                  <th className="px-3 py-2.5 text-right">Qty</th>
                  <th className="px-3 py-2.5 text-right">Unit Net</th>
                  <th className="px-3 py-2.5 text-right">Disc</th>
                  <th className="px-3 py-2.5 text-right">Net Total</th>
                  <th className="px-3 py-2.5 text-right">VAT</th>
                  <th className="px-3.5 py-2.5 text-right">Gross</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-white">
                {invoice.items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-3.5 py-3 align-top">
                      <p className="font-display text-sm font-medium text-ink">
                        {item.product_name}
                      </p>
                      <p className="font-mono text-[11px] text-muted">
                        {item.configuration.width_mm} × {item.configuration.height_mm} mm ·{" "}
                        {item.configuration.orientation} · {item.configuration.material_key}
                      </p>
                      <p className="font-mono text-[10px] text-muted/80">
                        Account {item.xero_account_code} · Tax {item.xero_tax_type}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-ink">
                      {item.quantity.toLocaleString()}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-ink">
                      {formatCurrency(item.unit_price_net, invoice.currency)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-emerald-700">
                      {item.discount_percent > 0 ? `-${item.discount_percent}%` : "0%"}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-ink">
                      {formatCurrency(item.line_total_net, invoice.currency)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono text-muted">
                      {formatCurrency(item.line_vat, invoice.currency)}
                    </td>
                    <td className="px-3.5 py-3 text-right font-mono font-semibold text-ink">
                      {formatCurrency(item.line_total_gross, invoice.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Totals Summary */}
        <div className="flex justify-end">
          <dl className="w-full max-w-sm space-y-2 rounded-industrial border border-border bg-canvas p-4 text-sm tabular-nums">
            <div className="flex items-center justify-between text-muted">
              <dt>Subtotal (ex-VAT)</dt>
              <dd className="font-mono text-ink">
                {formatCurrency(invoice.subtotal_net, invoice.currency)}
              </dd>
            </div>
            {invoice.discount_total > 0 ? (
              <div className="flex items-center justify-between text-emerald-700">
                <dt>Volume Discount Applied</dt>
                <dd className="font-mono">
                  -{formatCurrency(invoice.discount_total, invoice.currency)}
                </dd>
              </div>
            ) : null}
            <div className="flex items-center justify-between border-t border-border pt-2 text-muted">
              <dt>Net Total (ex-VAT)</dt>
              <dd className="font-mono text-ink">
                {formatCurrency(invoice.net_after_discount, invoice.currency)}
              </dd>
            </div>
            <div className="flex items-center justify-between text-muted">
              <dt>VAT ({Math.round(invoice.vat_rate * 100)}%)</dt>
              <dd className="font-mono text-ink">
                {formatCurrency(invoice.vat_amount, invoice.currency)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between border-t border-ink/20 pt-2.5">
              <dt className="font-display text-base font-semibold text-ink">
                Total (VAT-Inclusive)
              </dt>
              <dd
                data-testid="invoice-total-gross"
                className="font-mono text-xl font-bold text-ink"
              >
                {formatCurrency(invoice.total_gross, invoice.currency)}
              </dd>
            </div>
          </dl>
        </div>

        <p className="border-t border-border pt-4 text-[11px] leading-relaxed text-muted">
          This tax receipt reflects immutable server-calculated pricing, volume discounts,
          and VAT captured at order creation. Production print master files are held
          privately for print fulfillment after proof approval.
        </p>
      </Card>
    </main>
  );
}
