"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { RoleGuard } from "@/components/auth/role-guard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SpecTable, type SpecRow } from "@/components/ui/spec-table";
import { useAuth } from "@/context/auth-context";
import { ApiClientError, ordersApi } from "@/lib/api-client";
import { formatInvoiceDate } from "@/lib/checkout-helpers";
import { formatCurrency } from "@/lib/configurator-helpers";
import type { OrderInvoiceView } from "@/types/orders";

function CheckoutSuccessContent() {
  const searchParams = useSearchParams();
  const { accessToken } = useAuth();
  const orderId = searchParams.get("orderId");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [invoice, setInvoice] = useState<OrderInvoiceView | null>(null);

  const loadOrderStatus = useCallback(
    async (isManualRefresh = false) => {
      if (!accessToken || !orderId) {
        setLoading(false);
        return;
      }

      if (isManualRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const data = await ordersApi.getInvoice(orderId, accessToken);
        setInvoice(data);
      } catch (err: unknown) {
        setError(
          err instanceof ApiClientError
            ? err.message
            : "Unable to retrieve confirmed order details."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [accessToken, orderId]
  );

  useEffect(() => {
    void loadOrderStatus(false);
  }, [loadOrderStatus]);

  if (!orderId) {
    return (
      <main className="mx-auto w-full max-w-3xl px-4 py-12">
        <Card className="space-y-4 p-6">
          <Badge tone="warning">Missing Order Reference</Badge>
          <h1 className="font-display text-xl font-semibold text-ink">
            No order ID was returned in the confirmation URL
          </h1>
          <Link href="/dashboard">
            <Button variant="primary">Open Customer Dashboard</Button>
          </Link>
        </Card>
      </main>
    );
  }

  if (loading) {
    return (
      <main className="mx-auto flex w-full max-w-3xl flex-1 items-center justify-center px-4 py-16">
        <Card className="flex items-center gap-3 p-6">
          <Loader2 className="h-5 w-5 animate-spin text-accent" aria-hidden="true" />
          <span className="text-sm text-muted">
            Verifying order confirmation and payment status from backend...
          </span>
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
            <h1 className="font-display text-xl font-semibold">
              Unable to load order confirmation
            </h1>
          </div>
          <p className="text-sm text-muted">{error ?? "Order unavailable."}</p>
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" onClick={() => void loadOrderStatus(true)}>
              Retry Status Check
            </Button>
            <Link href="/dashboard">
              <Button variant="primary">Go to Dashboard</Button>
            </Link>
          </div>
        </Card>
      </main>
    );
  }

  const isPaid = invoice.payment_status === "paid";
  const firstItem = invoice.items[0];

  const rows: SpecRow[] = [
    { label: "Order Number", value: invoice.order_number },
    { label: "Invoice Number", value: invoice.invoice_number },
    { label: "Order Date (UTC)", value: formatInvoiceDate(invoice.created_at) },
    { label: "Pipeline Stage", value: invoice.stage.toUpperCase() },
    {
      label: "Payment Status",
      value: invoice.payment_status.toUpperCase(),
    },
    ...(firstItem
      ? [
          {
            label: "Configured Job",
            value: `${firstItem.product_name} · ${firstItem.quantity} units (${firstItem.configuration.width_mm}×${firstItem.configuration.height_mm} mm)`,
          },
        ]
      : []),
    {
      label: "Total (VAT-Inclusive)",
      value: formatCurrency(invoice.total_gross, invoice.currency),
    },
  ];

  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 px-4 py-10 sm:px-6">
      <Card className="space-y-6 p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
          <div className="space-y-2">
            {isPaid ? (
              <Badge tone="success">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Payment Verified · Order Confirmed
              </Badge>
            ) : (
              <Badge tone="warning">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                Payment Status: {invoice.payment_status.toUpperCase()}
              </Badge>
            )}

            <h1 className="font-display text-2xl font-semibold text-ink sm:text-3xl">
              {isPaid
                ? `Order ${invoice.order_number} Confirmed`
                : `Order ${invoice.order_number} Created`}
            </h1>

            <p className="text-sm leading-relaxed text-muted">
              {isPaid
                ? "Your payment has been verified via Stripe webhook and your initial v1 proof is ready for inspection."
                : "Order status reflects authoritative backend webhook verification (browser redirects alone do not mark an order paid). Refresh if your Stripe webhook is still settling."}
            </p>
          </div>

          {!isPaid ? (
            <Button
              variant="secondary"
              size="sm"
              loading={refreshing}
              onClick={() => void loadOrderStatus(true)}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Refresh Status</span>
            </Button>
          ) : null}
        </div>

        <SpecTable caption="Order & VAT Summary" rows={rows} />

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Link href={`/orders/${encodeURIComponent(invoice.order_id)}/invoice`}>
            <Button variant="primary">
              <FileText className="h-4 w-4" aria-hidden="true" />
              <span>View &amp; Print VAT Invoice</span>
            </Button>
          </Link>

          {isPaid ? (
            <Link
              href={`/orders/${encodeURIComponent(invoice.order_id)}/proofs`}
              prefetch={false}
            >
              <Button variant="secondary">
                <Eye className="h-4 w-4" aria-hidden="true" />
                <span>Review v1 Proof</span>
              </Button>
            </Link>
          ) : null}

          <Link href="/dashboard">
            <Button variant="ghost">Customer Dashboard</Button>
          </Link>
        </div>
      </Card>
    </main>
  );
}

/**
 * Authenticated post-checkout confirmation page (`/checkout/success`).
 */
export default function CheckoutSuccessPage() {
  return (
    <RoleGuard allowedRoles={["customer", "admin"]}>
      <Suspense
        fallback={
          <main className="mx-auto max-w-3xl px-4 py-12 text-sm text-muted">
            Loading order confirmation...
          </main>
        }
      >
        <CheckoutSuccessContent />
      </Suspense>
    </RoleGuard>
  );
}
