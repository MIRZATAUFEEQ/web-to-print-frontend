"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, CreditCard, Paintbrush, XCircle } from "lucide-react";
import { RoleGuard } from "@/components/auth/role-guard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SpecTable, type SpecRow } from "@/components/ui/spec-table";
import { useAuth } from "@/context/auth-context";
import { ordersApi } from "@/lib/api-client";
import { formatCurrency } from "@/lib/configurator-helpers";
import type { OrderInvoiceView } from "@/types/orders";

function CheckoutCancelContent() {
  const searchParams = useSearchParams();
  const { accessToken } = useAuth();
  const orderId = searchParams.get("orderId");

  const [invoice, setInvoice] = useState<OrderInvoiceView | null>(null);

  useEffect(() => {
    if (!accessToken || !orderId) {
      return;
    }
    let cancelled = false;
    ordersApi
      .getInvoice(orderId, accessToken)
      .then((res) => {
        if (!cancelled) {
          setInvoice(res);
        }
      })
      .catch(() => {
        // Non-blocking fallback when order summary cannot be fetched.
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, orderId]);

  const savedDesignId = invoice?.items[0]?.saved_design_id ?? null;

  const summaryRows: SpecRow[] = invoice
    ? [
        { label: "Order Quote Reference", value: invoice.order_number },
        { label: "Payment Status", value: invoice.payment_status.toUpperCase() },
        {
          label: "Quoted Total (VAT-Inc)",
          value: formatCurrency(invoice.total_gross, invoice.currency),
        },
      ]
    : [];

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6">
      <Card className="space-y-5 p-6 sm:p-8">
        <div className="space-y-2">
          <Badge tone="warning">
            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
            Payment Cancelled
          </Badge>
          <h1 className="font-display text-2xl font-semibold text-ink">
            Checkout was cancelled before payment
          </h1>
          <p className="text-sm leading-relaxed text-muted">
            No card charge was made and your order remains unpaid in quote status. You can
            resume payment anytime or adjust your artwork in the designer.
          </p>
        </div>

        {summaryRows.length > 0 ? (
          <SpecTable caption="Unpaid Quote Summary" rows={summaryRows} />
        ) : null}

        <div className="flex flex-wrap gap-3 pt-1">
          <Link
            href={
              savedDesignId
                ? `/checkout?designId=${encodeURIComponent(savedDesignId)}`
                : "/checkout"
            }
          >
            <Button variant="primary">
              <CreditCard className="h-4 w-4" aria-hidden="true" />
              <span>Return to Checkout</span>
            </Button>
          </Link>

          {savedDesignId ? (
            <Link href={`/designer?designId=${encodeURIComponent(savedDesignId)}`}>
              <Button variant="secondary">
                <Paintbrush className="h-4 w-4" aria-hidden="true" />
                <span>Resume Designer</span>
              </Button>
            </Link>
          ) : null}

          <Link href="/calculator">
            <Button variant="ghost">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Calculator</span>
            </Button>
          </Link>
        </div>
      </Card>
    </main>
  );
}

/**
 * Authenticated checkout cancellation landing page (`/checkout/cancel`).
 */
export default function CheckoutCancelPage() {
  return (
    <RoleGuard allowedRoles={["customer", "admin"]}>
      <Suspense
        fallback={
          <main className="mx-auto max-w-2xl px-4 py-12 text-sm text-muted">
            Loading quote details...
          </main>
        }
      >
        <CheckoutCancelContent />
      </Suspense>
    </RoleGuard>
  );
}
