"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CreditCard,
  FileCheck2,
  FolderOpen,
  Loader2,
  Lock,
  Paintbrush,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SpecTable, type SpecRow } from "@/components/ui/spec-table";
import { useAuth } from "@/context/auth-context";
import {
  ApiClientError,
  catalogApi,
  designerApi,
  ordersApi,
  pricingApi,
} from "@/lib/api-client";
import {
  clearPendingCheckoutSelection,
  loadPendingCheckoutSelection,
  resolveCheckoutRedirect,
  validateCheckoutForm,
  type CheckoutFieldErrors,
} from "@/lib/checkout-helpers";
import { formatCurrency } from "@/lib/configurator-helpers";
import type { CatalogProductSummary } from "@/types/catalog";
import type { SavedDesignConfiguration, SavedDesignView } from "@/types/designer";
import type { PricingBreakdown } from "@/types/domain";

interface CheckoutDraftContext {
  product: CatalogProductSummary;
  savedDesign: SavedDesignView | null;
  configuration: SavedDesignConfiguration;
  uploadedArtworkPath: string | null;
  pricing: PricingBreakdown;
}

/**
 * Transactional per-order Checkout review, server-verified pricing breakdown,
 * billing/delivery capture, and Stripe Checkout Session handoff (`/checkout`).
 */
export function CheckoutWorkspace() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { accessToken, user, organization } = useAuth();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [savedDesigns, setSavedDesigns] = useState<SavedDesignView[]>([]);
  const [draft, setDraft] = useState<CheckoutDraftContext | null>(null);

  const [billingName, setBillingName] = useState("");
  const [billingEmail, setBillingEmail] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [notes, setNotes] = useState("");

  const [fieldErrors, setFieldErrors] = useState<CheckoutFieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Pre-fill billing contact fields cleanly once authenticated profile/org hydrate.
  useEffect(() => {
    if (user && !billingName) {
      setBillingName(user.full_name ?? user.email);
    }
    if ((organization?.billing_email || user?.email) && !billingEmail) {
      setBillingEmail(organization?.billing_email ?? user?.email ?? "");
    }
  }, [billingEmail, billingName, organization, user]);

  const hydrateCheckoutContext = useCallback(async () => {
    if (!accessToken) {
      return;
    }

    setLoading(true);
    setLoadError(null);

    try {
      const paramDesignId = searchParams.get("designId");
      const pendingSelection = loadPendingCheckoutSelection();

      const [productsRes, designsList] = await Promise.all([
        catalogApi.listProducts(),
        designerApi.listDesigns(accessToken).catch(() => [] as SavedDesignView[]),
      ]);

      setSavedDesigns(designsList);

      const targetDesignId =
        paramDesignId ?? pendingSelection?.design_id ?? designsList[0]?.id ?? null;

      if (!targetDesignId && !pendingSelection) {
        setDraft(null);
        return;
      }

      let resolvedDesign: SavedDesignView | null = null;
      if (targetDesignId) {
        resolvedDesign = await designerApi.getDesignById(targetDesignId, accessToken);
      }

      const targetProductId =
        resolvedDesign?.product_id ?? pendingSelection?.product_id;
      const matchedProduct = productsRes.items.find((p) => p.id === targetProductId);
      if (!matchedProduct) {
        throw new Error("The configured product for this checkout item is unavailable.");
      }

      const configuration =
        resolvedDesign?.configuration ?? pendingSelection?.configuration;
      if (!configuration) {
        throw new Error("No product configuration attached to checkout.");
      }

      const calcRes = await pricingApi.calculate({
        product_id: matchedProduct.id,
        width_mm: configuration.width_mm,
        height_mm: configuration.height_mm,
        orientation: configuration.orientation,
        material_key: configuration.material_key,
        finishing_keys: configuration.finishing_keys,
        quantity: configuration.quantity,
      });

      setDraft({
        product: matchedProduct,
        savedDesign: resolvedDesign,
        configuration,
        uploadedArtworkPath:
          resolvedDesign?.uploaded_artwork_path ??
          pendingSelection?.uploaded_artwork_path ??
          null,
        pricing: calcRes.pricing,
      });
    } catch (err: unknown) {
      setLoadError(
        err instanceof Error
          ? err.message
          : "Unable to load checkout details."
      );
    } finally {
      setLoading(false);
    }
  }, [accessToken, searchParams]);

  useEffect(() => {
    void hydrateCheckoutContext();
  }, [hydrateCheckoutContext]);

  async function handlePayAndPlaceOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!accessToken || !draft) {
      return;
    }

    setSubmitError(null);
    const validation = validateCheckoutForm({
      billing_name: billingName,
      billing_email: billingEmail,
      delivery_address: deliveryAddress,
      notes: notes.trim() || undefined,
    });

    if (!validation.ok) {
      setFieldErrors(validation.errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const checkoutResult = await ordersApi.checkout(
        {
          product_id: draft.product.id,
          saved_design_id: draft.savedDesign?.id ?? null,
          configuration: draft.configuration,
          ...(draft.savedDesign ? { design_json: draft.savedDesign.design_json } : {}),
          uploaded_artwork_path: draft.uploadedArtworkPath,
          billing_name: validation.data.billing_name,
          billing_email: validation.data.billing_email,
          delivery_address: validation.data.delivery_address,
          ...(validation.data.notes ? { notes: validation.data.notes } : {}),
        },
        accessToken
      );

      clearPendingCheckoutSelection();

      const safeRedirect = resolveCheckoutRedirect(
        checkoutResult.checkoutUrl,
        typeof window !== "undefined" ? window.location.origin : "http://localhost:3000"
      );

      if (!safeRedirect) {
        setSubmitError("Checkout URL validation failed. Please contact support.");
        setSubmitting(false);
        return;
      }

      if (safeRedirect.startsWith("/")) {
        router.push(safeRedirect);
      } else {
        window.location.assign(safeRedirect);
      }
    } catch (err: unknown) {
      setSubmitError(
        err instanceof ApiClientError
          ? err.message
          : "Failed initiating Stripe Checkout. Please try again."
      );
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center px-4 py-16">
        <Card className="flex items-center gap-3 p-6">
          <Loader2 className="h-5 w-5 animate-spin text-accent" aria-hidden="true" />
          <span className="text-sm text-muted">
            Recomputing authoritative VAT-inclusive order summary...
          </span>
        </Card>
      </main>
    );
  }

  if (loadError) {
    return (
      <main className="mx-auto w-full max-w-4xl px-4 py-12">
        <Card className="space-y-4 p-6">
          <Badge tone="error">Checkout Error</Badge>
          <p className="text-sm text-ink">{loadError}</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/designer">
              <Button variant="primary">Open Designer</Button>
            </Link>
            <Link href="/calculator">
              <Button variant="secondary">Instant Price Calculator</Button>
            </Link>
          </div>
        </Card>
      </main>
    );
  }

  if (!draft) {
    return (
      <main className="mx-auto w-full max-w-4xl px-4 py-12">
        <Card className="space-y-4 p-6 sm:p-8">
          <Badge tone="neutral">No Artwork Selected</Badge>
          <h1 className="font-display text-2xl font-semibold text-ink">
            Select or design artwork before checkout
          </h1>
          <p className="text-sm leading-relaxed text-muted">
            Configure dimensions and quantity cleanly, then design in-browser or upload
            finished print files inside `/designer` to lock printable specs for payment.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link href="/calculator">
              <Button variant="primary">Configure &amp; Price Product</Button>
            </Link>
            <Link href="/designer">
              <Button variant="secondary">Open Web-to-Print Designer</Button>
            </Link>
          </div>
        </Card>
      </main>
    );
  }

  const { product, savedDesign, configuration, pricing } = draft;
  const materialLabel =
    product.materials.find((m) => m.key === configuration.material_key)?.label ??
    configuration.material_key;
  const finishingLabels = configuration.finishing_keys.map(
    (key) => product.finishing_options.find((f) => f.key === key)?.label ?? key
  );

  const specRows: SpecRow[] = [
    { label: "Product Model", value: product.name },
    { label: "Print Division", value: product.division.name },
    {
      label: "Trim & Orientation",
      value: `${configuration.width_mm} × ${configuration.height_mm} mm (${configuration.orientation})`,
    },
    { label: "Substrate / Material", value: materialLabel },
    {
      label: "Finishing",
      value: finishingLabels.length > 0 ? finishingLabels.join(", ") : "Standard trim",
    },
    { label: "Order Quantity", value: `${pricing.quantity.toLocaleString()} units` },
    ...(savedDesign
      ? [{ label: "Saved Design", value: savedDesign.name }]
      : []),
    ...(draft.uploadedArtworkPath
      ? [
          {
            label: "Artwork Asset",
            value: draft.uploadedArtworkPath.split("/").pop() ?? "Uploaded master",
          },
        ]
      : []),
  ];

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      {/* Top breadcrumb + switch design */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={
            savedDesign
              ? `/designer?designId=${encodeURIComponent(savedDesign.id)}`
              : `/products/${encodeURIComponent(product.slug)}`
          }
          className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-muted hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{savedDesign ? "Back to Designer" : "Back to Product"}</span>
        </Link>

        {savedDesigns.length > 1 ? (
          <div className="flex items-center gap-2">
            <FolderOpen className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
            <select
              aria-label="Switch saved design for checkout"
              value={savedDesign?.id ?? ""}
              onChange={(e) => {
                if (e.target.value) {
                  router.push(`/checkout?designId=${encodeURIComponent(e.target.value)}`);
                }
              }}
              className="h-9 max-w-[240px] rounded-industrial border border-border bg-surface px-2.5 font-mono text-xs text-ink focus:outline-none focus:ring-2 focus:ring-accent"
            >
              {savedDesigns.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </div>

      {/* Header */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="accent">Transactional Checkout</Badge>
          <Badge tone="neutral">Per-Order Only · No Subscription</Badge>
        </div>
        <h1 className="font-display text-2xl font-semibold text-ink sm:text-3xl">
          Review Specs &amp; Complete Order
        </h1>
        <p className="text-sm text-muted">
          Authoritative pricing and VAT are confirmed server-side. Verified payment creates your
          initial v1 proof for final sign-off before print production begins.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.9fr)]">
        {/* Left: Billing & Delivery Details Form */}
        <Card className="p-5 sm:p-6">
          <form onSubmit={(e) => void handlePayAndPlaceOrder(e)} className="space-y-5" noValidate>
            <div className="space-y-1 border-b border-border pb-3">
              <h2 className="font-display text-lg font-semibold text-ink">
                Billing &amp; Dispatch Details
              </h2>
              <p className="text-xs text-muted">
                Pre-filled from your account ({organization?.name ?? "Customer Account"}).
                Used on your official VAT invoice and Xero accounting record.
              </p>
            </div>

            {submitError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-industrial border border-red-200 bg-[var(--color-status-error-bg)] p-3 text-xs text-[var(--color-status-error-ink)]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{submitError}</span>
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Billing Contact Name"
                name="billing_name"
                value={billingName}
                onChange={(e) => setBillingName(e.target.value)}
                error={fieldErrors.billing_name}
                placeholder="Jane Maker"
                required
              />
              <Input
                label="Billing / Receipt Email"
                name="billing_email"
                type="email"
                value={billingEmail}
                onChange={(e) => setBillingEmail(e.target.value)}
                error={fieldErrors.billing_email}
                placeholder="billing@company.co.uk"
                required
              />
            </div>

            <Input
              label="Delivery Street, City & Postcode"
              name="delivery_address"
              value={deliveryAddress}
              onChange={(e) => setDeliveryAddress(e.target.value)}
              error={fieldErrors.delivery_address}
              placeholder="Unit 14, Clerkenwell Workshops, London EC1R 0AT"
              required
            />

            <div className="space-y-1.5">
              <label
                htmlFor="checkout-notes"
                className="block font-sans text-xs font-medium uppercase tracking-wider text-ink"
              >
                Print Production / Event Deadline Notes (Optional)
              </label>
              <textarea
                id="checkout-notes"
                rows={3}
                maxLength={500}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Race briefing event starts Saturday 07:00, leave parcels with reception."
                className="w-full rounded-industrial border border-border bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 focus:outline-none focus:ring-2 focus:ring-accent"
              />
              {fieldErrors.notes ? (
                <p className="text-xs text-[var(--color-status-error-ink)]">
                  {fieldErrors.notes}
                </p>
              ) : null}
            </div>

            <div className="flex items-start gap-2.5 rounded-industrial border border-border bg-canvas p-3.5 text-xs text-muted">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
              <p>
                After payment completes, your initial{" "}
                <strong className="text-ink">v1 Proof</strong> is generated for your
                review. High-resolution print files stay locked until you approve the proof.
              </p>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={submitting}
              className="w-full"
            >
              <CreditCard className="h-4 w-4" aria-hidden="true" />
              <span>
                Pay &amp; Place Order — {formatCurrency(pricing.total_gross, pricing.currency)}
              </span>
            </Button>

            <div className="flex items-center justify-center gap-2 font-mono text-[11px] text-muted">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>PCI-compliant Stripe Hosted Checkout · Single payment capture</span>
            </div>
          </form>
        </Card>

        {/* Right: Authoritative Spec & VAT-Inclusive Summary */}
        <div className="space-y-5">
          <Card className="space-y-4 p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileCheck2 className="h-4 w-4 text-accent" aria-hidden="true" />
                <h2 className="font-display text-lg font-semibold text-ink">
                  Order Specification
                </h2>
              </div>
              {savedDesign ? (
                <Link
                  href={`/designer?designId=${encodeURIComponent(savedDesign.id)}`}
                  className="inline-flex items-center gap-1 font-mono text-[11px] text-accent underline"
                >
                  <Paintbrush className="h-3 w-3" aria-hidden="true" />
                  <span>Edit Artwork</span>
                </Link>
              ) : null}
            </div>

            <SpecTable caption="Configured Job Specs" rows={specRows} />
          </Card>

          <Card
            data-testid="checkout-pricing-summary"
            className="space-y-4 border-ink/20 bg-surface p-5 sm:p-6"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-ink">
                VAT-Inclusive Price Breakdown
              </h2>
              {pricing.discount_percent > 0 ? (
                <Badge tone="success">
                  {pricing.discount_percent}% Volume Tier
                </Badge>
              ) : null}
            </div>

            <dl className="space-y-2.5 text-sm tabular-nums">
              <div className="flex items-center justify-between text-muted">
                <dt>Unit Price (ex-VAT)</dt>
                <dd className="font-mono text-ink">
                  {formatCurrency(pricing.unit_price_net, pricing.currency)}
                </dd>
              </div>
              <div className="flex items-center justify-between text-muted">
                <dt>Subtotal ({pricing.quantity} units ex-VAT)</dt>
                <dd className="font-mono text-ink">
                  {formatCurrency(pricing.subtotal_net, pricing.currency)}
                </dd>
              </div>
              {pricing.discount_amount > 0 ? (
                <div className="flex items-center justify-between text-emerald-700">
                  <dt>Automatic Volume Discount (-{pricing.discount_percent}%)</dt>
                  <dd className="font-mono font-medium">
                    -{formatCurrency(pricing.discount_amount, pricing.currency)}
                  </dd>
                </div>
              ) : null}
              <div className="flex items-center justify-between border-t border-border pt-2.5 text-muted">
                <dt>Net Total (ex-VAT)</dt>
                <dd className="font-mono font-medium text-ink">
                  {formatCurrency(pricing.net_after_discount, pricing.currency)}
                </dd>
              </div>
              <div className="flex items-center justify-between text-muted">
                <dt>VAT ({Math.round(pricing.vat_rate * 100)}%)</dt>
                <dd className="font-mono text-ink">
                  {formatCurrency(pricing.vat_amount, pricing.currency)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between border-t border-ink/20 pt-3">
                <dt className="font-display text-base font-semibold text-ink">
                  Total Payable (VAT-Inclusive)
                </dt>
                <dd
                  data-testid="checkout-total-gross"
                  className="font-mono text-2xl font-bold text-ink"
                >
                  {formatCurrency(pricing.total_gross, pricing.currency)}
                </dd>
              </div>
              <p className="text-right font-mono text-[11px] text-muted">
                Effective unit cost inc-VAT:{" "}
                {formatCurrency(pricing.effective_unit_gross, pricing.currency)} / unit
              </p>
            </dl>
          </Card>
        </div>
      </div>
    </main>
  );
}
