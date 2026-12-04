"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  FileCheck2,
  FileText,
  Layers,
  Paintbrush,
  Printer,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { formatInvoiceDate } from "@/lib/checkout-helpers";
import { formatCurrency } from "@/lib/configurator-helpers";
import {
  formatDivisionLabel,
  getPaymentStatusDisplay,
} from "@/lib/customer-helpers";
import { formatProofTimestamp, getProofStatusDisplay } from "@/lib/proof-helpers";
import type {
  CustomerInvoiceSummary,
  CustomerProofSummaryItem,
} from "@/types/customer";
import type { SavedDesignView } from "@/types/designer";

/**
 * PRD §10 Module #2: Active Proofs & Version State (`v1`, `v2`...) requiring customer review.
 */
export function ActiveProofsModule({
  proofs,
}: {
  proofs: CustomerProofSummaryItem[];
}) {
  return (
    <section aria-labelledby="active-proofs-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            id="active-proofs-heading"
            className="font-display text-lg font-semibold text-ink sm:text-xl"
          >
            Active Proofs & Version State
          </h2>
          <p className="text-xs text-muted sm:text-sm">
            Review print proofs (`v1, v2...`), request changes, or approve artwork for production.
          </p>
        </div>
      </div>

      {proofs.length === 0 ? (
        <Card className="space-y-2 p-6 text-center sm:p-8">
          <FileCheck2 className="mx-auto h-7 w-7 text-emerald-600" aria-hidden="true" />
          <p className="font-display text-base font-semibold text-ink">
            No proofs awaiting review
          </p>
          <p className="text-xs text-muted sm:text-sm">
            All paid jobs have been approved or are awaiting checkout completion.
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {proofs.map((proof) => {
            const statusMeta = getProofStatusDisplay(proof.status);
            return (
              <Card key={proof.proof_id} className="flex flex-col justify-between gap-4 p-4 sm:p-5">
                <div className="flex flex-col gap-4 sm:flex-row">
                  <div className="relative h-28 w-full shrink-0 overflow-hidden rounded-industrial border border-border bg-canvas sm:w-32">
                    {proof.signed_preview_url ? (
                      <Image
                        src={proof.signed_preview_url}
                        alt={`${proof.product_name} proof v${proof.version_number}`}
                        fill
                        unoptimized
                        className="object-contain p-1.5"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-muted">
                        Preview ready
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={statusMeta.tone}>
                        v{proof.version_number} · {statusMeta.label}
                      </Badge>
                      <span className="font-mono text-xs text-muted tabular-nums">
                        {proof.order_number}
                      </span>
                    </div>

                    <h3 className="truncate font-display text-sm font-semibold text-ink sm:text-base">
                      {proof.product_name}
                    </h3>

                    <p className="text-xs text-muted">
                      {formatDivisionLabel(proof.division_slug)} · Generated{" "}
                      <span className="font-mono tabular-nums">
                        {formatProofTimestamp(proof.created_at)}
                      </span>
                    </p>

                    {proof.customer_comment ? (
                      <p className="line-clamp-2 rounded-industrial border border-border bg-canvas px-2.5 py-1.5 text-xs text-ink">
                        “{proof.customer_comment}”
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="flex items-center justify-end border-t border-border pt-3">
                  <Link
                    href={`/orders/${proof.order_id}/proofs`}
                    className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-industrial bg-accent px-4 font-display text-xs font-medium text-white shadow-industrial transition-colors hover:bg-accent-hover sm:w-auto"
                  >
                    <span>Review & Approve v{proof.version_number}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}

/**
 * PRD §10 Module #5: Saved Designs & Configuration Specs with designer reload & quick reorder.
 */
export function SavedDesignsModule({
  designs,
}: {
  designs: SavedDesignView[];
}) {
  return (
    <section aria-labelledby="saved-designs-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            id="saved-designs-heading"
            className="font-display text-lg font-semibold text-ink sm:text-xl"
          >
            Saved Designs & Configuration Specs
          </h2>
          <p className="text-xs text-muted sm:text-sm">
            Reload saved print templates into the constrained designer or check out immediately.
          </p>
        </div>

        <Link
          href="/calculator"
          className="inline-flex h-9 items-center gap-1.5 rounded-industrial border border-border bg-surface px-3 font-display text-xs font-medium text-ink transition-colors hover:border-ink/40"
        >
          <Paintbrush className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          <span>New Design</span>
        </Link>
      </div>

      {designs.length === 0 ? (
        <Card className="space-y-3 p-6 text-center sm:p-8">
          <Layers className="mx-auto h-7 w-7 text-muted" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-display text-base font-semibold text-ink">
              No saved designs yet
            </p>
            <p className="text-xs text-muted sm:text-sm">
              Build artwork inside safe printable zones or upload a finished print file to save it here.
            </p>
          </div>
          <div>
            <Link
              href="/calculator"
              className="inline-flex h-10 items-center justify-center rounded-industrial bg-accent px-4 font-display text-xs font-medium text-white shadow-industrial hover:bg-accent-hover"
            >
              Configure a Product
            </Link>
          </div>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {designs.map((design) => (
            <Card key={design.id} className="flex flex-col justify-between gap-4 p-4 sm:p-5">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="min-w-0 flex-1 truncate font-display text-sm font-semibold text-ink sm:text-base">
                    {design.name}
                  </h3>
                  {design.uploaded_artwork_path ? (
                    <Badge tone="neutral">Uploaded File</Badge>
                  ) : (
                    <Badge tone="accent">Template</Badge>
                  )}
                </div>

                <dl className="grid grid-cols-2 gap-2 rounded-industrial border border-border bg-canvas p-3 text-xs">
                  <div>
                    <dt className="font-mono text-[10px] uppercase tracking-wider text-muted">
                      Trim Size
                    </dt>
                    <dd className="mt-0.5 font-mono font-semibold text-ink tabular-nums">
                      {design.configuration.width_mm} × {design.configuration.height_mm} mm
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[10px] uppercase tracking-wider text-muted">
                      Default Qty
                    </dt>
                    <dd className="mt-0.5 font-mono font-semibold text-ink tabular-nums">
                      {design.configuration.quantity} units
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[10px] uppercase tracking-wider text-muted">
                      Material
                    </dt>
                    <dd className="mt-0.5 truncate font-mono text-ink">
                      {design.configuration.material_key}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[10px] uppercase tracking-wider text-muted">
                      Orientation
                    </dt>
                    <dd className="mt-0.5 font-mono text-ink">
                      {design.configuration.orientation}
                    </dd>
                  </div>
                </dl>

                <p className="font-mono text-[11px] text-muted tabular-nums">
                  Updated {formatInvoiceDate(design.updated_at)}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 border-t border-border pt-3">
                <Link
                  href={`/designer?designId=${encodeURIComponent(design.id)}`}
                  className="inline-flex h-9 items-center justify-center rounded-industrial border border-border bg-surface px-3 font-display text-xs font-medium text-ink transition-colors hover:border-ink/40"
                >
                  Open in Designer
                </Link>
                <Link
                  href={`/checkout?designId=${encodeURIComponent(design.id)}`}
                  className="inline-flex h-9 items-center justify-center rounded-industrial bg-accent px-3 font-display text-xs font-medium text-white shadow-industrial transition-colors hover:bg-accent-hover"
                >
                  Order Again
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}

/**
 * PRD §10 Module #6: Downloadable / Printable VAT Invoices & Receipts.
 */
export function InvoicesModule({
  invoices,
}: {
  invoices: CustomerInvoiceSummary[];
}) {
  return (
    <section aria-labelledby="invoices-heading" className="space-y-4">
      <div>
        <h2
          id="invoices-heading"
          className="font-display text-lg font-semibold text-ink sm:text-xl"
        >
          VAT Invoices & Receipts
        </h2>
        <p className="text-xs text-muted sm:text-sm">
          Open printable PDF VAT receipts or download Xero-structured billing records for paid orders.
        </p>
      </div>

      {invoices.length === 0 ? (
        <Card className="space-y-2 p-6 text-center sm:p-8">
          <FileText className="mx-auto h-7 w-7 text-muted" aria-hidden="true" />
          <p className="font-display text-base font-semibold text-ink">
            No paid VAT invoices yet
          </p>
          <p className="text-xs text-muted sm:text-sm">
            Completed Stripe payments automatically generate numbered VAT invoices here.
          </p>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="divide-y divide-border md:hidden">
            {invoices.map((inv) => {
              const paymentMeta = getPaymentStatusDisplay(inv.payment_status);
              return (
                <div key={inv.order_id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono text-sm font-semibold text-ink tabular-nums">
                        {inv.invoice_number}
                      </p>
                      <p className="font-mono text-xs text-muted tabular-nums">
                        {inv.order_number} · {formatInvoiceDate(inv.created_at)}
                      </p>
                    </div>
                    <Badge tone={paymentMeta.tone}>{paymentMeta.label}</Badge>
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted">
                      VAT ({Math.round(inv.vat_rate * 100)}%):{" "}
                      <span className="font-mono tabular-nums text-ink">
                        {formatCurrency(inv.vat_amount, inv.currency)}
                      </span>
                    </span>
                    <span className="font-mono text-sm font-semibold text-ink tabular-nums">
                      {formatCurrency(inv.total_gross, inv.currency)}
                    </span>
                  </div>

                  <Link
                    href={`/orders/${inv.order_id}/invoice`}
                    className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-industrial border border-border bg-surface px-3 font-display text-xs font-medium text-ink transition-colors hover:border-ink/40"
                  >
                    <Printer className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                    <span>View / Download PDF Receipt</span>
                  </Link>
                </div>
              );
            })}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-canvas font-mono text-[11px] uppercase tracking-wider text-muted">
                  <th className="px-4 py-3 font-medium">Invoice #</th>
                  <th className="px-4 py-3 font-medium">Order #</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">VAT</th>
                  <th className="px-4 py-3 text-right font-medium">Total (inc. VAT)</th>
                  <th className="px-4 py-3 text-right font-medium">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-surface">
                {invoices.map((inv) => {
                  const paymentMeta = getPaymentStatusDisplay(inv.payment_status);
                  return (
                    <tr key={inv.order_id} className="hover:bg-canvas/60">
                      <td className="px-4 py-3 font-mono font-semibold text-ink tabular-nums">
                        {inv.invoice_number}
                      </td>
                      <td className="px-4 py-3 font-mono text-muted tabular-nums">
                        {inv.order_number}
                      </td>
                      <td className="px-4 py-3 font-mono text-muted tabular-nums">
                        {formatInvoiceDate(inv.created_at)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={paymentMeta.tone}>{paymentMeta.label}</Badge>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-muted tabular-nums">
                        {formatCurrency(inv.vat_amount, inv.currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-ink tabular-nums">
                        {formatCurrency(inv.total_gross, inv.currency)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/orders/${inv.order_id}/invoice`}
                          className="inline-flex h-8 items-center gap-1.5 rounded-industrial border border-border bg-surface px-3 font-display text-xs font-medium text-ink transition-colors hover:border-ink/40"
                        >
                          <Printer className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                          <span>Print / Download</span>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </section>
  );
}
