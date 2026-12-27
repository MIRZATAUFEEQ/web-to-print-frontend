"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
  Paintbrush,
  Percent,
  RefreshCw,
  Ruler,
  Upload,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/auth-context";
import { pricingApi } from "@/lib/api-client";
import { formatPricingFormulaLabel, formatTierRange } from "@/lib/catalog-helpers";
import {
  buildDesignerHref,
  buildSizePresets,
  computeTierProgressPercent,
  formatCurrency,
  parsePricingFieldErrors,
  savePendingConfiguratorState,
  type ConfiguratorFieldErrors,
} from "@/lib/configurator-helpers";
import type { CatalogDivision, CatalogProductSummary } from "@/types/catalog";
import type {
  ConfiguratorArtworkMode,
  PendingConfiguratorState,
  PricingCalculationResult,
  ProductOrientation,
} from "@/types/pricing";

export interface ProductConfiguratorProps {
  divisions: CatalogDivision[];
  products: CatalogProductSummary[];
  initialProduct: CatalogProductSummary;
  initialPriceResult: PricingCalculationResult | null;
  lockProduct?: boolean;
}

const QUICK_QUANTITIES = [1, 25, 100, 250, 1000] as const;
const DEBOUNCE_DELAY_MS = 150;

function pickInitialOrientation(product: CatalogProductSummary): ProductOrientation {
  return product.allowed_orientations[0] ?? "landscape";
}

function pickInitialMaterial(product: CatalogProductSummary): string {
  return product.materials[0]?.key ?? "";
}

/**
 * Interactive SKU-less product configurator & instant server-authoritative calculator.
 * Shared between `/calculator` (all divisions & products selectable) and `/products/[slug]`.
 */
export function ProductConfigurator({
  divisions,
  products,
  initialProduct,
  initialPriceResult,
  lockProduct = false,
}: ProductConfiguratorProps) {
  const router = useRouter();
  const { status: authStatus } = useAuth();

  const [selectedDivisionSlug, setSelectedDivisionSlug] = useState<string>(
    initialProduct.division.slug
  );
  const [selectedProductId, setSelectedProductId] = useState<string>(initialProduct.id);

  const availableProducts = useMemo(() => {
    if (lockProduct) {
      return [initialProduct];
    }
    const filtered = products.filter(
      (item) => item.division.slug === selectedDivisionSlug
    );
    return filtered.length > 0 ? filtered : products;
  }, [initialProduct, lockProduct, products, selectedDivisionSlug]);

  const activeProduct = useMemo(() => {
    if (lockProduct) {
      return initialProduct;
    }
    return (
      availableProducts.find((item) => item.id === selectedProductId) ??
      availableProducts[0] ??
      initialProduct
    );
  }, [availableProducts, initialProduct, lockProduct, selectedProductId]);

  const [widthInput, setWidthInput] = useState<string>(
    String(initialProduct.default_width_mm)
  );
  const [heightInput, setHeightInput] = useState<string>(
    String(initialProduct.default_height_mm)
  );
  const [orientation, setOrientation] = useState<ProductOrientation>(
    pickInitialOrientation(initialProduct)
  );
  const [materialKey, setMaterialKey] = useState<string>(
    pickInitialMaterial(initialProduct)
  );
  const [finishingKeys, setFinishingKeys] = useState<string[]>([]);
  const [quantityInput, setQuantityInput] = useState<string>("25");

  const [priceResult, setPriceResult] = useState<PricingCalculationResult | null>(
    initialPriceResult
  );
  const [calculating, setCalculating] = useState<boolean>(false);
  const [fieldErrors, setFieldErrors] = useState<ConfiguratorFieldErrors>({});
  const [breakdownOpen, setBreakdownOpen] = useState<boolean>(true);
  const [retryToken, setRetryToken] = useState<number>(0);

  const abortRef = useRef<AbortController | null>(null);
  const skipInitialFetchRef = useRef<boolean>(Boolean(initialPriceResult));

  const presets = useMemo(() => buildSizePresets(activeProduct), [activeProduct]);

  const applyProductDefaults = (nextProduct: CatalogProductSummary): void => {
    setSelectedProductId(nextProduct.id);
    setSelectedDivisionSlug(nextProduct.division.slug);
    setWidthInput(String(nextProduct.default_width_mm));
    setHeightInput(String(nextProduct.default_height_mm));
    setOrientation(pickInitialOrientation(nextProduct));
    setMaterialKey(pickInitialMaterial(nextProduct));
    setFinishingKeys([]);
    setFieldErrors({});
  };

  const handleDivisionChange = (nextDivisionSlug: string): void => {
    setSelectedDivisionSlug(nextDivisionSlug);
    const firstInDivision = products.find(
      (item) => item.division.slug === nextDivisionSlug
    );
    if (firstInDivision) {
      applyProductDefaults(firstInDivision);
      if (typeof window !== "undefined") {
        window.history.replaceState(
          null,
          "",
          `/calculator?division=${encodeURIComponent(nextDivisionSlug)}&product=${encodeURIComponent(firstInDivision.slug)}`
        );
      }
    }
  };

  const handleProductChange = (nextId: string): void => {
    const nextProduct = products.find((item) => item.id === nextId);
    if (!nextProduct) {
      return;
    }
    applyProductDefaults(nextProduct);
    if (typeof window !== "undefined") {
      window.history.replaceState(
        null,
        "",
        `/calculator?division=${encodeURIComponent(nextProduct.division.slug)}&product=${encodeURIComponent(nextProduct.slug)}`
      );
    }
  };

  const toggleFinishingKey = (key: string): void => {
    setFinishingKeys((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  // Trigger 150ms debounced backend pricing recalculation whenever options change.
  useEffect(() => {
    if (skipInitialFetchRef.current) {
      skipInitialFetchRef.current = false;
      return;
    }

    const parsedWidth = Number(widthInput);
    const parsedHeight = Number(heightInput);
    const parsedQuantity = Number(quantityInput);

    const localErrors: ConfiguratorFieldErrors = {};
    if (!Number.isFinite(parsedWidth) || parsedWidth <= 0) {
      localErrors.width_mm = "Enter a width greater than 0 mm.";
    }
    if (!Number.isFinite(parsedHeight) || parsedHeight <= 0) {
      localErrors.height_mm = "Enter a height greater than 0 mm.";
    }
    if (!Number.isInteger(parsedQuantity) || parsedQuantity < 1) {
      localErrors.quantity = "Enter a whole quantity of at least 1.";
    }

    if (
      localErrors.width_mm ||
      localErrors.height_mm ||
      localErrors.quantity ||
      !materialKey
    ) {
      abortRef.current?.abort();
      setCalculating(false);
      setFieldErrors(localErrors);
      return;
    }

    const timer = setTimeout(() => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setCalculating(true);
      setFieldErrors({});

      void pricingApi
        .calculate(
          {
            product_id: activeProduct.id,
            width_mm: parsedWidth,
            height_mm: parsedHeight,
            orientation,
            material_key: materialKey,
            finishing_keys: finishingKeys,
            quantity: parsedQuantity,
          },
          { signal: controller.signal }
        )
        .then((result) => {
          if (!controller.signal.aborted) {
            setPriceResult(result);
            setFieldErrors({});
            setCalculating(false);
          }
        })
        .catch((err: unknown) => {
          if (err instanceof DOMException && err.name === "AbortError") {
            return;
          }
          if (!controller.signal.aborted) {
            setFieldErrors(parsePricingFieldErrors(err));
            setCalculating(false);
          }
        });
    }, DEBOUNCE_DELAY_MS);

    return () => {
      clearTimeout(timer);
    };
  }, [
    activeProduct.id,
    finishingKeys,
    heightInput,
    materialKey,
    orientation,
    quantityInput,
    retryToken,
    widthInput,
  ]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const parsedQtyNumeric = Number(quantityInput);
  const progressPercent = computeTierProgressPercent(
    Number.isFinite(parsedQtyNumeric) ? parsedQtyNumeric : 0,
    activeProduct,
    priceResult?.next_tier ?? null
  );

  const hasValidationError = Boolean(
    fieldErrors.width_mm ||
      fieldErrors.height_mm ||
      fieldErrors.orientation ||
      fieldErrors.material_key ||
      fieldErrors.finishing_keys ||
      fieldErrors.quantity ||
      fieldErrors.general
  );

  const handleProceedToDesigner = (mode: ConfiguratorArtworkMode): void => {
    const parsedWidth = Number(widthInput);
    const parsedHeight = Number(heightInput);
    const parsedQuantity = Number(quantityInput);

    if (
      hasValidationError ||
      !Number.isFinite(parsedWidth) ||
      !Number.isFinite(parsedHeight) ||
      !Number.isInteger(parsedQuantity) ||
      parsedQuantity < 1
    ) {
      return;
    }

    const pendingState: PendingConfiguratorState = {
      productSlug: activeProduct.slug,
      divisionSlug: activeProduct.division.slug,
      widthMm: parsedWidth,
      heightMm: parsedHeight,
      orientation,
      materialKey,
      finishingKeys,
      quantity: parsedQuantity,
      mode,
      updatedAt: new Date().toISOString(),
    };

    savePendingConfiguratorState(pendingState);
    const designerHref = buildDesignerHref(pendingState);

    if (authStatus === "authenticated") {
      router.push(designerHref);
    } else {
      router.push(`/login?next=${encodeURIComponent(designerHref)}`);
    }
  };

  const activePricing = priceResult?.pricing ?? null;
  const activeTier = activePricing?.applied_tier ?? null;
  const nextTier = priceResult?.next_tier ?? null;
  const vatRatePercent = activePricing ? Math.round(activePricing.vat_rate * 100) : 20;

  return (
    <div className="space-y-8 pb-24 lg:pb-0">
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="space-y-5 lg:col-span-7">
          {!lockProduct ? (
            <Card className="space-y-4 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-ink">
                  1. Division &amp; Configurable Product
                </h2>
                <Badge tone="neutral">SKU-Less Engine</Badge>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="config-division-select"
                    className="block font-sans text-xs font-medium uppercase tracking-wider text-ink"
                  >
                    Print Division
                  </label>
                  <select
                    id="config-division-select"
                    value={selectedDivisionSlug}
                    onChange={(event) => handleDivisionChange(event.target.value)}
                    className="min-h-[44px] w-full rounded-industrial border border-border bg-surface px-3 py-2 text-sm text-ink transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-1 focus:ring-offset-canvas"
                  >
                    {divisions.map((division) => (
                      <option key={division.id} value={division.slug}>
                        {division.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="config-product-select"
                    className="block font-sans text-xs font-medium uppercase tracking-wider text-ink"
                  >
                    Product Model
                  </label>
                  <select
                    id="config-product-select"
                    value={activeProduct.id}
                    onChange={(event) => handleProductChange(event.target.value)}
                    className="min-h-[44px] w-full rounded-industrial border border-border bg-surface px-3 py-2 text-sm text-ink transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-1 focus:ring-offset-canvas"
                  >
                    {availableProducts.map((product) => (
                      <option key={product.id} value={product.id}>
                        {product.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 rounded-industrial border border-border bg-canvas px-3 py-2.5 font-mono text-[11px] text-muted tabular-nums">
                <span>{activeProduct.division.default_dpi} DPI</span>
                <span>·</span>
                <span>{activeProduct.division.default_bleed_mm} mm Bleed</span>
                <span>·</span>
                <span>{activeProduct.division.default_safe_margin_mm} mm Safe</span>
                <span>·</span>
                <span>{formatPricingFormulaLabel(activeProduct.pricing_formula_type)}</span>
              </div>
            </Card>
          ) : null}

          <Card className="space-y-5 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Ruler className="h-4 w-4 text-accent" aria-hidden="true" />
                <h2 className="font-display text-base font-semibold text-ink">
                  {lockProduct ? "1. Dimensions & Orientation" : "2. Dimensions & Orientation"}
                </h2>
              </div>
              <span className="font-mono text-[11px] text-muted tabular-nums">
                W: {activeProduct.min_width_mm}–{activeProduct.max_width_mm} mm · H:{" "}
                {activeProduct.min_height_mm}–{activeProduct.max_height_mm} mm
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Width (mm)"
                type="number"
                inputMode="decimal"
                step="1"
                value={widthInput}
                onChange={(event) => setWidthInput(event.target.value)}
                error={fieldErrors.width_mm}
                hint={`Allowed: ${activeProduct.min_width_mm} to ${activeProduct.max_width_mm} mm`}
              />
              <Input
                label="Height (mm)"
                type="number"
                inputMode="decimal"
                step="1"
                value={heightInput}
                onChange={(event) => setHeightInput(event.target.value)}
                error={fieldErrors.height_mm}
                hint={`Allowed: ${activeProduct.min_height_mm} to ${activeProduct.max_height_mm} mm`}
              />
            </div>

            <div className="space-y-2">
              <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
                Quick Parameter Presets
              </p>
              <div className="flex flex-wrap gap-2">
                {presets.map((preset) => {
                  const isCurrent =
                    Number(widthInput) === preset.width_mm &&
                    Number(heightInput) === preset.height_mm;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setWidthInput(String(preset.width_mm));
                        setHeightInput(String(preset.height_mm));
                        setOrientation(preset.orientation);
                      }}
                      className={[
                        "min-h-[38px] rounded-industrial border px-3 py-1.5 font-mono text-xs tabular-nums transition-colors",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 focus-visible:ring-offset-surface",
                        isCurrent
                          ? "border-accent bg-accent/10 font-semibold text-accent"
                          : "border-border bg-canvas text-ink hover:border-ink/40",
                      ].join(" ")}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
                Orientation
              </p>
              <div
                role="radiogroup"
                aria-label="Product orientation"
                className="flex flex-wrap gap-2"
              >
                {activeProduct.allowed_orientations.map((option) => {
                  const active = orientation === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setOrientation(option)}
                      className={[
                        "min-h-[42px] rounded-industrial border px-4 py-2 font-display text-xs font-medium capitalize transition-colors",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 focus-visible:ring-offset-surface",
                        active
                          ? "border-transparent bg-ink text-surface"
                          : "border-border bg-surface text-ink hover:border-ink/40",
                      ].join(" ")}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
              {fieldErrors.orientation ? (
                <p role="alert" className="text-xs font-medium text-[var(--color-status-error-ink)]">
                  {fieldErrors.orientation}
                </p>
              ) : null}
            </div>
          </Card>

          <Card className="space-y-4 p-5 sm:p-6">
            <h2 className="font-display text-base font-semibold text-ink">
              {lockProduct ? "2. Material & Substrate" : "3. Material & Substrate"}
            </h2>
            <div role="radiogroup" aria-label="Material options" className="space-y-2.5">
              {activeProduct.materials.map((material) => {
                const selected = materialKey === material.key;
                return (
                  <button
                    key={material.key}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setMaterialKey(material.key)}
                    className={[
                      "flex w-full items-start justify-between gap-3 rounded-industrial border p-3.5 text-left transition-colors",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 focus-visible:ring-offset-surface",
                      selected
                        ? "border-accent bg-accent/5 ring-1 ring-inset ring-accent/30"
                        : "border-border bg-canvas hover:border-ink/40",
                    ].join(" ")}
                  >
                    <div className="space-y-1">
                      <p className="font-display text-sm font-semibold text-ink">
                        {material.label}
                      </p>
                      <p className="font-mono text-[11px] text-muted tabular-nums">
                        {material.thickness_mm ? `${material.thickness_mm} mm · ` : ""}
                        Factor ×{material.multiplier} ·{" "}
                        {formatCurrency(
                          material.rate_per_100cm2,
                          activePricing?.currency ?? "GBP"
                        )}
                        /100cm²
                      </p>
                    </div>
                    <span
                      className={[
                        "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border",
                        selected
                          ? "border-accent bg-accent text-white"
                          : "border-border bg-surface",
                      ].join(" ")}
                      aria-hidden="true"
                    >
                      {selected ? <Check className="h-3 w-3" /> : null}
                    </span>
                  </button>
                );
              })}
            </div>
            {fieldErrors.material_key ? (
              <p role="alert" className="text-xs font-medium text-[var(--color-status-error-ink)]">
                {fieldErrors.material_key}
              </p>
            ) : null}
          </Card>

          {activeProduct.finishing_options.length > 0 ? (
            <Card className="space-y-4 p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-ink">
                  {lockProduct
                    ? "3. Production Finishing Add-Ons"
                    : "4. Production Finishing Add-Ons"}
                </h2>
                <span className="font-mono text-[11px] text-muted tabular-nums">
                  {finishingKeys.length} SELECTED
                </span>
              </div>

              <div className="space-y-2">
                {activeProduct.finishing_options.map((finish) => {
                  const checked = finishingKeys.includes(finish.key);
                  return (
                    <label
                      key={finish.key}
                      htmlFor={`finish-${finish.key}`}
                      className={[
                        "flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-industrial border p-3 transition-colors",
                        checked
                          ? "border-accent bg-accent/5"
                          : "border-border bg-canvas hover:border-ink/40",
                      ].join(" ")}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          id={`finish-${finish.key}`}
                          name={`finishing_${finish.key}`}
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleFinishingKey(finish.key)}
                          className="h-4 w-4 rounded border-border accent-[#E84A27] focus:ring-accent"
                        />
                        <span className="font-sans text-sm font-medium text-ink">
                          {finish.label}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-muted tabular-nums">
                        +{formatCurrency(finish.unit_add, activePricing?.currency ?? "GBP")}/ea
                        {finish.setup_add > 0
                          ? ` + ${formatCurrency(finish.setup_add, activePricing?.currency ?? "GBP")} setup`
                          : ""}
                      </span>
                    </label>
                  );
                })}
              </div>
              {fieldErrors.finishing_keys ? (
                <p role="alert" className="text-xs font-medium text-[var(--color-status-error-ink)]">
                  {fieldErrors.finishing_keys}
                </p>
              ) : null}
            </Card>
          ) : null}

          <Card className="space-y-4 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Percent className="h-4 w-4 text-accent" aria-hidden="true" />
                <h2 className="font-display text-base font-semibold text-ink">
                  Quantity &amp; Automatic Volume Tiers
                </h2>
              </div>
              {activeTier && activeTier.discount_percent > 0 ? (
                <Badge tone="accent">
                  {activeTier.min_qty}+ unit tier active: -{activeTier.discount_percent}%
                </Badge>
              ) : (
                <Badge tone="neutral">Standard Rate (0% Off)</Badge>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
              <Input
                label="Order Quantity"
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                value={quantityInput}
                onChange={(event) => setQuantityInput(event.target.value)}
                error={fieldErrors.quantity}
              />

              <div className="flex flex-wrap gap-1.5 pb-0.5">
                {QUICK_QUANTITIES.map((qtyPreset) => {
                  const isCurrent = Number(quantityInput) === qtyPreset;
                  return (
                    <button
                      key={qtyPreset}
                      type="button"
                      onClick={() => setQuantityInput(String(qtyPreset))}
                      className={[
                        "min-h-[42px] rounded-industrial border px-3 font-mono text-xs tabular-nums transition-colors",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 focus-visible:ring-offset-surface",
                        isCurrent
                          ? "border-transparent bg-ink font-semibold text-surface"
                          : "border-border bg-canvas text-ink hover:border-ink/40",
                      ].join(" ")}
                    >
                      {qtyPreset.toLocaleString("en-GB")}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 rounded-industrial border border-border bg-canvas p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-ink">
                  {nextTier ? (
                    <>
                      Add{" "}
                      <strong className="font-mono text-accent tabular-nums">
                        {nextTier.units_needed.toLocaleString("en-GB")} more{" "}
                        {nextTier.units_needed === 1 ? "unit" : "units"}
                      </strong>{" "}
                      to unlock{" "}
                      <strong className="font-mono text-ink tabular-nums">
                        {nextTier.discount_percent}% off
                      </strong>
                    </>
                  ) : activeTier ? (
                    <span className="text-[var(--color-status-success-ink)] font-semibold">
                      Maximum volume discount unlocked (-{activeTier.discount_percent}%)
                    </span>
                  ) : (
                    <span>Volume discount applies automatically at tier thresholds</span>
                  )}
                </span>
                <span className="font-mono text-[11px] text-muted tabular-nums">
                  {progressPercent}% TO NEXT TIER
                </span>
              </div>

              <div
                role="progressbar"
                aria-label="Volume discount tier progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progressPercent}
                className="h-2 w-full overflow-hidden rounded-full bg-border"
              >
                <div
                  className="h-full rounded-full bg-accent transition-all duration-200"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

              {activeProduct.pricing_tiers.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 pt-1 font-mono text-[11px] tabular-nums">
                  {activeProduct.pricing_tiers.map((tier) => {
                    const isTierActive = activeTier?.min_qty === tier.min_qty;
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => setQuantityInput(String(tier.min_qty))}
                        className={[
                          "rounded-industrial border px-2.5 py-1 transition-colors",
                          isTierActive
                            ? "border-accent bg-accent/10 font-semibold text-accent"
                            : "border-border bg-surface text-muted hover:border-ink/40 hover:text-ink",
                        ].join(" ")}
                      >
                        {formatTierRange(tier)}: -{tier.discount_percent}%
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          </Card>
        </div>

        <aside className="lg:sticky lg:top-24 lg:col-span-5">
          <Card className="space-y-5 p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
              <div className="min-w-0 space-y-1">
                <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
                  Authoritative Server Quote
                </p>
                <h2 className="truncate font-display text-lg font-semibold text-ink">
                  {activeProduct.name}
                </h2>
              </div>

              {calculating ? (
                <span
                  role="status"
                  className="inline-flex items-center gap-1.5 rounded-industrial border border-border bg-canvas px-2.5 py-1 font-mono text-[11px] text-muted"
                >
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" aria-hidden="true" />
                  <span>Updating</span>
                </span>
              ) : activePricing && activePricing.discount_percent > 0 ? (
                <Badge tone="accent">-{activePricing.discount_percent}% Off</Badge>
              ) : (
                <Badge tone="neutral">Live Quote</Badge>
              )}
            </div>

            {hasValidationError ? (
              <div
                role="alert"
                className="space-y-3 rounded-industrial border border-[var(--color-status-error-ink)]/30 bg-[var(--color-status-error-bg)] p-4 text-xs text-[var(--color-status-error-ink)]"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <div className="space-y-1">
                    <p className="font-display text-sm font-semibold">
                      Invalid Configuration Parameters
                    </p>
                    <p>
                      {fieldErrors.general ??
                        fieldErrors.width_mm ??
                        fieldErrors.height_mm ??
                        fieldErrors.quantity ??
                        "Adjust highlighted fields to compute a live quote."}
                    </p>
                  </div>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setRetryToken((prev) => prev + 1)}
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Recalculate</span>
                </Button>
              </div>
            ) : activePricing ? (
              <>
                <div className="space-y-1 rounded-industrial border border-border bg-canvas p-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-sans text-xs font-medium uppercase tracking-wider text-muted">
                      VAT-Inclusive Total
                    </span>
                    <span className="font-mono text-[11px] text-muted tabular-nums">
                      INC. {vatRatePercent}% VAT
                    </span>
                  </div>
                  <p
                    data-testid="quote-total-gross"
                    className="font-mono text-3xl font-semibold tracking-tight text-ink tabular-nums sm:text-4xl"
                  >
                    {formatCurrency(activePricing.total_gross, activePricing.currency)}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 font-mono text-xs text-muted tabular-nums">
                    <span>
                      Effective Unit (inc VAT):{" "}
                      <strong className="text-ink">
                        {formatCurrency(
                          activePricing.effective_unit_gross,
                          activePricing.currency
                        )}
                      </strong>
                    </span>
                    <span>
                      Unit (ex VAT):{" "}
                      <strong className="text-ink">
                        {formatCurrency(activePricing.unit_price_net, activePricing.currency)}
                      </strong>
                    </span>
                  </div>
                </div>

                <div>
                  <button
                    type="button"
                    aria-expanded={breakdownOpen}
                    onClick={() => setBreakdownOpen((prev) => !prev)}
                    className="flex w-full items-center justify-between rounded-industrial border border-border bg-surface px-3.5 py-2.5 text-left font-mono text-xs text-ink transition-colors hover:border-ink/40"
                  >
                    <span>Net, Volume Discount &amp; VAT Breakdown</span>
                    {breakdownOpen ? (
                      <ChevronUp className="h-4 w-4 text-muted" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-muted" aria-hidden="true" />
                    )}
                  </button>

                  {breakdownOpen ? (
                    <dl className="mt-2 divide-y divide-border rounded-industrial border border-border bg-canvas px-3.5 font-mono text-xs tabular-nums">
                      <div className="flex items-center justify-between py-2">
                        <dt className="text-muted">
                          Subtotal ({activePricing.quantity.toLocaleString("en-GB")} units ex VAT)
                        </dt>
                        <dd className="font-medium text-ink">
                          {formatCurrency(activePricing.subtotal_net, activePricing.currency)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between py-2">
                        <dt className="text-muted">
                          Volume Discount (-{activePricing.discount_percent}%)
                        </dt>
                        <dd className="font-medium text-accent">
                          -{formatCurrency(activePricing.discount_amount, activePricing.currency)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between py-2">
                        <dt className="text-muted">Net After Discount</dt>
                        <dd className="font-medium text-ink">
                          {formatCurrency(
                            activePricing.net_after_discount,
                            activePricing.currency
                          )}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between py-2">
                        <dt className="text-muted">VAT ({vatRatePercent}%)</dt>
                        <dd className="font-medium text-ink">
                          {formatCurrency(activePricing.vat_amount, activePricing.currency)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between py-2.5 font-semibold">
                        <dt className="text-ink">Total Payable (VAT-Inclusive)</dt>
                        <dd className="text-ink">
                          {formatCurrency(activePricing.total_gross, activePricing.currency)}
                        </dd>
                      </div>
                    </dl>
                  ) : null}
                </div>
              </>
            ) : (
              <div className="rounded-industrial border border-border bg-canvas p-4 font-mono text-xs text-muted">
                Calculating authoritative price...
              </div>
            )}

            <div className="space-y-2.5 border-t border-border pt-4">
              <Button
                variant="primary"
                size="lg"
                disabled={hasValidationError || calculating || !activePricing}
                onClick={() => handleProceedToDesigner("design")}
                className="w-full"
              >
                <Paintbrush className="h-4 w-4" aria-hidden="true" />
                <span>Design Artwork in Browser</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>

              <Button
                variant="secondary"
                size="lg"
                disabled={hasValidationError || calculating || !activePricing}
                onClick={() => handleProceedToDesigner("upload")}
                className="w-full"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>Upload Finished Artwork</span>
              </Button>

              <p className="text-center font-sans text-xs text-muted">
                {authStatus === "authenticated"
                  ? "Carries your configured dimensions, material & quantity straight into the workspace."
                  : "Public quotes require no account; continuing saves your configuration and prompts sign-in."}
              </p>

              <div className="pt-1 text-center">
                <Link
                  href={`/divisions/${activeProduct.division.slug}`}
                  className="font-mono text-[11px] uppercase tracking-wider text-muted hover:text-ink hover:underline"
                >
                  Inspect {activeProduct.division.name} Division Specs →
                </Link>
              </div>
            </div>
          </Card>
        </aside>
      </div>

      {/* Mobile / Tablet Sticky Price Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 px-4 py-3 shadow-lg backdrop-blur-sm lg:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <div className="min-w-0">
            {hasValidationError ? (
              <p className="truncate font-mono text-xs font-semibold text-[var(--color-status-error-ink)]">
                Fix parameter bounds above
              </p>
            ) : activePricing ? (
              <>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-base font-semibold text-ink tabular-nums">
                    {formatCurrency(activePricing.total_gross, activePricing.currency)}
                  </span>
                  {activePricing.discount_percent > 0 ? (
                    <Badge tone="accent">-{activePricing.discount_percent}%</Badge>
                  ) : null}
                </div>
                <p className="truncate font-mono text-[11px] text-muted tabular-nums">
                  {formatCurrency(activePricing.effective_unit_gross, activePricing.currency)}/ea inc VAT ·{" "}
                  {activePricing.quantity.toLocaleString("en-GB")} pcs
                </p>
              </>
            ) : (
              <span className="font-mono text-xs text-muted">Calculating...</span>
            )}
          </div>

          <Button
            variant="primary"
            size="md"
            disabled={hasValidationError || calculating || !activePricing}
            onClick={() => handleProceedToDesigner("design")}
          >
            <span>Design Artwork</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </div>
  );
}
