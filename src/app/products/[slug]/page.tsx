import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Layers, ShieldAlert } from "lucide-react";
import { ProductConfigurator } from "@/components/pricing/product-configurator";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ApiClientError, catalogApi, pricingApi } from "@/lib/api-client";
import { formatPricingFormulaLabel } from "@/lib/catalog-helpers";
import type { PricingCalculationResult } from "@/types/pricing";

export const dynamic = "force-dynamic";

interface ProductConfiguratorPageProps {
  params: Promise<{ slug: string }>;
}

/**
 * Parameter-driven Product Configurator page combining live server-authoritative pricing
 * with template & placeholder printable-zone specifications.
 */
export default async function ProductConfiguratorPage({
  params,
}: ProductConfiguratorPageProps) {
  const { slug } = await params;

  let productDetail: Awaited<ReturnType<typeof catalogApi.getProductBySlug>>["product"] | null =
    null;
  let loadError: string | null = null;

  try {
    const res = await catalogApi.getProductBySlug(slug);
    productDetail = res.product;
  } catch (err: unknown) {
    if (err instanceof ApiClientError && err.status === 404) {
      notFound();
    }
    loadError =
      err instanceof Error ? err.message : "Unable to load product specification schema.";
  }

  if (loadError || !productDetail) {
    return (
      <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-6 sm:py-12">
        <Link
          href="/"
          className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-muted hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Product Hub</span>
        </Link>
        <Card className="p-6">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
            <div className="space-y-1">
              <h1 className="font-display text-lg font-semibold text-ink">
                Product schema unavailable
              </h1>
              <p className="text-sm text-muted">
                {loadError ?? "Unable to load requested product configuration."}
              </p>
            </div>
          </div>
        </Card>
      </main>
    );
  }

  let initialPriceResult: PricingCalculationResult | null = null;
  const firstOrientation = productDetail.allowed_orientations[0] ?? "landscape";
  const firstMaterial = productDetail.materials[0]?.key;

  if (firstMaterial) {
    try {
      initialPriceResult = await pricingApi.calculate({
        product_id: productDetail.id,
        width_mm: productDetail.default_width_mm,
        height_mm: productDetail.default_height_mm,
        orientation: firstOrientation,
        material_key: firstMaterial,
        finishing_keys: [],
        quantity: 25,
      });
    } catch {
      initialPriceResult = null;
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl space-y-10 px-4 py-8 sm:px-6 sm:py-12">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href={`/divisions/${productDetail.division.slug}`}
            className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-muted transition-colors hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to {productDetail.division.name}</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="neutral">
              {formatPricingFormulaLabel(productDetail.pricing_formula_type)}
            </Badge>
            <Badge tone="accent">
              {productDetail.division.default_dpi} DPI · {productDetail.division.default_bleed_mm} mm Bleed
            </Badge>
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="font-display text-3xl font-semibold text-ink sm:text-4xl">
            {productDetail.name}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted">
            {productDetail.summary ??
              "SKU-less parameter-driven product configured dynamically by millimeter dimensions, substrate, finishing add-ons, and quantity."}
          </p>
        </div>
      </div>

      <ProductConfigurator
        divisions={[]}
        products={[productDetail]}
        initialProduct={productDetail}
        initialPriceResult={initialPriceResult}
        lockProduct={true}
      />

      <section aria-labelledby="templates-heading" className="space-y-4 pt-2">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-accent" aria-hidden="true" />
          <h2 id="templates-heading" className="font-display text-xl font-semibold text-ink">
            Active Design Templates &amp; Printable Zone Constraints (
            {productDetail.templates.length})
          </h2>
        </div>

        {productDetail.templates.length === 0 ? (
          <Card className="p-6">
            <p className="text-sm text-muted">
              No active templates configured for this product yet.
            </p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {productDetail.templates.map((template) => (
              <Card key={template.id} className="space-y-4 p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-semibold text-ink">
                    {template.name}
                  </h3>
                  <Badge tone="neutral">
                    {template.placeholders.length}{" "}
                    {template.placeholders.length === 1 ? "Zone" : "Zones"}
                  </Badge>
                </div>

                {template.preview_image_url ? (
                  <div className="overflow-hidden rounded-industrial border border-border bg-canvas">
                    <Image
                      src={template.preview_image_url}
                      alt={template.name}
                      width={640}
                      height={440}
                      className="h-auto w-full object-contain"
                      unoptimized
                    />
                  </div>
                ) : null}

                <div className="space-y-2">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
                    Placeholder Constraints
                  </p>
                  <div className="space-y-2">
                    {template.placeholders.map((placeholder) => (
                      <div
                        key={placeholder.id}
                        className="rounded-industrial border border-border bg-canvas p-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-display font-semibold text-ink">
                            {placeholder.label}{" "}
                            <span className="font-mono text-[11px] font-normal text-muted">
                              ({placeholder.key})
                            </span>
                          </span>
                          <Badge tone={placeholder.required ? "accent" : "neutral"}>
                            {placeholder.field_type}
                          </Badge>
                        </div>
                        <p className="mt-1.5 font-mono text-[11px] text-muted tabular-nums">
                          Box: {placeholder.width_mm} × {placeholder.height_mm} mm @ (
                          {placeholder.x_mm}, {placeholder.y_mm}) · Font:{" "}
                          {placeholder.min_font_size_pt}–{placeholder.max_font_size_pt} pt ·
                          Shrink-to-fit: {placeholder.shrink_to_fit ? "Yes" : "No"} · Max Lines:{" "}
                          {placeholder.max_lines}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
