import Link from "next/link";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { ProductConfigurator } from "@/components/pricing/product-configurator";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { catalogApi, pricingApi } from "@/lib/api-client";
import type { CatalogDivision, CatalogProductSummary } from "@/types/catalog";
import type { PricingCalculationResult } from "@/types/pricing";

export const dynamic = "force-dynamic";

interface CalculatorPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function readSingleParam(
  value: string | string[] | undefined
): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function InstantCalculatorPage({
  searchParams,
}: CalculatorPageProps) {
  const params = await searchParams;
  const requestedDivision = readSingleParam(params.division)?.trim();
  const requestedProduct = readSingleParam(params.product)?.trim();

  const [divisionsRes, productsRes] = await Promise.allSettled([
    catalogApi.listDivisions(),
    catalogApi.listProducts(),
  ]);

  const divisions: CatalogDivision[] =
    divisionsRes.status === "fulfilled" ? divisionsRes.value.items : [];
  const products: CatalogProductSummary[] =
    productsRes.status === "fulfilled" ? productsRes.value.items : [];

  const loadError =
    divisionsRes.status === "rejected"
      ? divisionsRes.reason instanceof Error
        ? divisionsRes.reason.message
        : "Unable to load print divisions."
      : productsRes.status === "rejected"
        ? productsRes.reason instanceof Error
          ? productsRes.reason.message
          : "Unable to load configurable products."
        : null;

  const defaultDivisionSlug = divisions[0]?.slug;
  const initialProduct =
    (requestedProduct
      ? products.find((item) => item.slug === requestedProduct)
      : undefined) ??
    (requestedDivision
      ? products.find((item) => item.division.slug === requestedDivision)
      : undefined) ??
    (defaultDivisionSlug
      ? products.find((item) => item.division.slug === defaultDivisionSlug)
      : undefined) ??
    products[0] ??
    null;

  let initialPriceResult: PricingCalculationResult | null = null;
  if (initialProduct) {
    const firstOrientation = initialProduct.allowed_orientations[0] ?? "landscape";
    const firstMaterial = initialProduct.materials[0]?.key;
    if (firstMaterial) {
      try {
        initialPriceResult = await pricingApi.calculate({
          product_id: initialProduct.id,
          width_mm: initialProduct.default_width_mm,
          height_mm: initialProduct.default_height_mm,
          orientation: firstOrientation,
          material_key: firstMaterial,
          finishing_keys: [],
          quantity: 25,
        });
      } catch {
        initialPriceResult = null;
      }
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl space-y-8 px-4 py-8 sm:px-6 sm:py-12">
      <div className="space-y-4">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-industrial font-mono text-xs uppercase tracking-wider text-muted transition-colors hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to 6-Division Product Hub</span>
        </Link>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="accent">Instant Price Calculator</Badge>
            <Badge tone="neutral">Public Visitor Access · VAT-Inclusive</Badge>
          </div>
          <h1 className="font-display text-3xl font-semibold text-ink sm:text-4xl">
            Live Authoritative Print Calculator
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted">
            Select any of our six print divisions, enter custom millimeter dimensions, choose
            substrate and finishing add-ons, and see live unit pricing with automatic volume
            discounts and VAT-inclusive totals.
          </p>
        </div>
      </div>

      {loadError || !initialProduct ? (
        <Card className="p-6">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="font-display text-base font-semibold text-ink">
                Calculator data temporarily unavailable
              </h2>
              <p className="text-sm text-muted">
                {loadError ?? "No active configurable products are available right now."}
              </p>
            </div>
          </div>
        </Card>
      ) : (
        <ProductConfigurator
          divisions={divisions}
          products={products}
          initialProduct={initialProduct}
          initialPriceResult={initialPriceResult}
          lockProduct={false}
        />
      )}
    </main>
  );
}
