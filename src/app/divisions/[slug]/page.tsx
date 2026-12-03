import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Database,
  Layers,
  Ruler,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { SpecTable, type SpecRow } from "@/components/ui/spec-table";
import { catalogApi } from "@/lib/api-client";
import { formatPricingFormulaLabel, formatTierRange } from "@/lib/catalog-helpers";

export const dynamic = "force-dynamic";

interface DivisionPageProps {
  params: Promise<{ slug: string }>;
}

export default async function DivisionDetailPage({ params }: DivisionPageProps) {
  const { slug } = await params;

  let divisionsError: string | null = null;
  let divisions = [] as Awaited<ReturnType<typeof catalogApi.listDivisions>>["items"];

  try {
    const res = await catalogApi.listDivisions();
    divisions = res.items;
  } catch (err: unknown) {
    divisionsError =
      err instanceof Error ? err.message : "Failed to load division metadata.";
  }

  const division = divisions.find((item) => item.slug === slug);

  if (!divisionsError && !division) {
    notFound();
  }

  const [productsResult, galleryResult] = await Promise.allSettled([
    catalogApi.listProducts(slug),
    catalogApi.listGallery(slug),
  ]);

  const products =
    productsResult.status === "fulfilled" ? productsResult.value.items : [];
  const productsError =
    productsResult.status === "rejected"
      ? productsResult.reason instanceof Error
        ? productsResult.reason.message
        : "Unable to load products for this division."
      : null;

  const galleryItems =
    galleryResult.status === "fulfilled" ? galleryResult.value.items : [];

  const headerSpecRows: SpecRow[] = division
    ? [
        {
          label: "Target Resolution",
          value: `${division.default_dpi} DPI`,
          note: "Enforced across all server-side production PDF & PNG renders",
        },
        {
          label: "Bleed Allowance",
          value: `${division.default_bleed_mm} mm`,
          note: "Trimmed edge extension locked to division configuration",
        },
        {
          label: "Safe Margin",
          value: `${division.default_safe_margin_mm} mm`,
          note: "Minimum inset keeping text & critical marks inside cut bounds",
        },
        {
          label: "CSV Variable Merge",
          value: division.supports_csv_merge ? "Supported (Batch Engine)" : "Standard Single-Job",
          note: division.supports_csv_merge
            ? "Generates one fitted print artwork per CSV row server-side"
            : "Template-driven and uploaded finished artwork workflows",
        },
      ]
    : [];

  return (
    <main className="mx-auto w-full max-w-6xl space-y-10 px-4 py-8 sm:px-6 sm:py-12">
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-industrial font-mono text-xs uppercase tracking-wider text-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to 6-Division Product Hub</span>
        </Link>
      </div>

      {divisionsError || !division ? (
        <Card className="p-6">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
            <div className="space-y-1">
              <h1 className="font-display text-lg font-semibold text-ink">
                Unable to load division catalogue
              </h1>
              <p className="text-sm text-muted">
                {divisionsError ?? "Division service is temporarily unavailable."}
              </p>
            </div>
          </div>
        </Card>
      ) : (
        <>
          <section className="grid gap-6 lg:grid-cols-12 lg:items-start">
            <div className="space-y-4 lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="accent">Division · {division.slug}</Badge>
                {division.supports_csv_merge ? (
                  <Badge tone="neutral">
                    <Database className="h-3 w-3" aria-hidden="true" />
                    <span>CSV Merge Ready</span>
                  </Badge>
                ) : null}
              </div>

              <h1 className="font-display text-3xl font-semibold leading-tight text-ink sm:text-4xl">
                {division.name}
              </h1>

              {division.tagline ? (
                <p className="font-display text-base font-medium text-ink/90">
                  {division.tagline}
                </p>
              ) : null}

              <p className="max-w-2xl text-sm leading-relaxed text-muted">
                {division.description ??
                  "Parameter-driven, SKU-less manufacturing division configured dynamically via dimensions, substrates, finishing add-ons, and volume tiers."}
              </p>
            </div>

            <div className="lg:col-span-5">
              <Card className="p-5 sm:p-6">
                <div className="mb-3 flex items-center justify-between">
                  <span className="font-display text-sm font-semibold text-ink">
                    Division Print Specs
                  </span>
                  <span className="font-mono text-[11px] uppercase tracking-wider text-muted tabular-nums">
                    {division.product_count}{" "}
                    {division.product_count === 1 ? "PRODUCT" : "PRODUCTS"}
                  </span>
                </div>
                <SpecTable rows={headerSpecRows} />
              </Card>
            </div>
          </section>

          <section aria-labelledby="division-products-heading" className="space-y-5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div className="space-y-1">
                <Badge tone="neutral">Parameter-Driven · Zero Per-Size SKUs</Badge>
                <h2
                  id="division-products-heading"
                  className="font-display text-2xl font-semibold text-ink"
                >
                  Configurable Base Products
                </h2>
              </div>
              <span className="font-mono text-xs text-muted tabular-nums">
                {products.length} {products.length === 1 ? "MODEL" : "MODELS"} AVAILABLE
              </span>
            </div>

            {productsError ? (
              <Card className="p-6">
                <p className="text-sm text-muted">{productsError}</p>
              </Card>
            ) : products.length === 0 ? (
              <Card className="p-6">
                <p className="text-sm text-muted">
                  No configurable products are currently published under {division.name}.
                </p>
              </Card>
            ) : (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {products.map((product) => (
                  <Card key={product.id} className="flex h-full flex-col justify-between p-5 sm:p-6">
                    <div className="space-y-5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <Badge tone="neutral">
                            {formatPricingFormulaLabel(product.pricing_formula_type)}
                          </Badge>
                          <h3 className="font-display text-xl font-semibold text-ink">
                            {product.name}
                          </h3>
                        </div>
                        <span className="font-mono text-[11px] uppercase tracking-wider text-muted">
                          {product.slug}
                        </span>
                      </div>

                      {product.summary ? (
                        <p className="text-sm leading-relaxed text-muted">{product.summary}</p>
                      ) : null}

                      <div className="grid grid-cols-2 gap-3 rounded-industrial border border-border bg-canvas p-3.5 font-mono text-xs tabular-nums">
                        <div>
                          <p className="flex items-center gap-1.5 text-[11px] uppercase text-muted">
                            <Ruler className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                            Width Range
                          </p>
                          <p className="mt-1 font-semibold text-ink">
                            {product.min_width_mm}–{product.max_width_mm} mm
                          </p>
                        </div>
                        <div>
                          <p className="flex items-center gap-1.5 text-[11px] uppercase text-muted">
                            <Ruler className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                            Height Range
                          </p>
                          <p className="mt-1 font-semibold text-ink">
                            {product.min_height_mm}–{product.max_height_mm} mm
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] uppercase text-muted">Default Size</p>
                          <p className="mt-1 font-semibold text-ink">
                            {product.default_width_mm} × {product.default_height_mm} mm
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] uppercase text-muted">Orientations</p>
                          <p className="mt-1 font-semibold capitalize text-ink">
                            {product.allowed_orientations.join(", ")}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
                          Substrates ({product.materials.length})
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {product.materials.map((material) => (
                            <span
                              key={material.key}
                              className="rounded-industrial border border-border bg-canvas px-2.5 py-1 text-xs text-ink"
                            >
                              {material.label}
                              {material.thickness_mm ? (
                                <span className="ml-1 font-mono text-[11px] text-muted tabular-nums">
                                  ({material.thickness_mm} mm)
                                </span>
                              ) : null}
                            </span>
                          ))}
                        </div>
                      </div>

                      {product.finishing_options.length > 0 ? (
                        <div className="space-y-2">
                          <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
                            Finishing Options ({product.finishing_options.length})
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {product.finishing_options.map((finish) => (
                              <span
                                key={finish.key}
                                className="inline-flex items-center gap-1 rounded-industrial border border-border bg-surface px-2.5 py-1 text-xs text-muted"
                              >
                                <CheckCircle2 className="h-3 w-3 text-accent" aria-hidden="true" />
                                <span>{finish.label}</span>
                              </span>
                            ))}
                          </div>
                        </div>
                      ) : null}

                      {product.pricing_tiers.length > 0 ? (
                        <div className="space-y-2">
                          <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
                            Automatic Volume Tiers
                          </p>
                          <div className="flex flex-wrap gap-1.5 font-mono text-[11px] tabular-nums">
                            {product.pricing_tiers.map((tier) => (
                              <span
                                key={tier.id}
                                className="rounded-industrial border border-border bg-canvas px-2 py-1 text-ink"
                              >
                                {formatTierRange(tier)}:{" "}
                                <strong className="text-accent">-{tier.discount_percent}%</strong>
                              </span>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </div>

                    <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
                      <span className="inline-flex items-center gap-1.5 font-mono text-xs text-muted">
                        <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                        Template &amp; Placeholder Specs
                      </span>
                      <Link
                        href={`/products/${product.slug}`}
                        className="inline-flex h-11 items-center justify-center gap-2 rounded-industrial bg-accent px-4 font-display text-xs font-medium text-white shadow-industrial transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
                      >
                        <span>Configure Product</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </section>

          {galleryItems.length > 0 ? (
            <section aria-labelledby="division-gallery-heading" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2
                  id="division-gallery-heading"
                  className="font-display text-xl font-semibold text-ink"
                >
                  {division.name} Specimens in Live Gallery
                </h2>
                <Link
                  href={`/gallery?division=${division.slug}`}
                  className="font-display text-xs font-semibold text-accent hover:underline"
                >
                  Inspect in Full Gallery →
                </Link>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {galleryItems.map((item) => (
                  <Card key={item.id} className="overflow-hidden">
                    <Link
                      href={`/gallery?division=${division.slug}`}
                      className="block border-b border-border bg-canvas"
                    >
                      <Image
                        src={item.image_url}
                        alt={item.title}
                        width={640}
                        height={440}
                        className="h-auto w-full object-cover"
                        unoptimized
                      />
                    </Link>
                    <div className="space-y-1 p-4">
                      <h3 className="font-display text-sm font-semibold text-ink">
                        {item.title}
                      </h3>
                      <p className="font-mono text-xs text-muted tabular-nums">
                        {item.spec_caption}
                      </p>
                    </div>
                  </Card>
                ))}
              </div>
            </section>
          ) : null}
        </>
      )}
    </main>
  );
}
