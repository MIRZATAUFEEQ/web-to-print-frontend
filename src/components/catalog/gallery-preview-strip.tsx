"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Calculator, ZoomIn } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { GalleryDetailModal } from "@/components/catalog/gallery-detail-modal";
import { selectPreviewGalleryItems } from "@/lib/catalog-helpers";
import type { CatalogDivision, CatalogGalleryItem } from "@/types/catalog";

export interface GalleryPreviewStripProps {
  items: CatalogGalleryItem[];
  divisions: CatalogDivision[];
  error: string | null;
}

/**
 * Homepage Live Work Gallery preview strip plus teaser strip linking to the Instant Calculator.
 */
export function GalleryPreviewStrip({
  items,
  divisions,
  error,
}: GalleryPreviewStripProps) {
  const [selectedItem, setSelectedItem] = useState<CatalogGalleryItem | null>(null);

  const previewItems = selectPreviewGalleryItems(items, 6);
  const divisionBySlug = new Map(divisions.map((div) => [div.slug, div]));

  return (
    <div className="space-y-10">
      <section aria-labelledby="gallery-preview-heading" className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1.5">
            <Badge tone="neutral">Live Work Gallery</Badge>
            <h2 id="gallery-preview-heading" className="font-display text-2xl font-semibold text-ink sm:text-3xl">
              Recent Production Specimens
            </h2>
            <p className="max-w-2xl text-sm text-muted">
              Verified output examples across all six manufacturing families with exact substrate,
              resolution, and finishing annotations.
            </p>
          </div>
          <Link
            href="/gallery"
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-industrial border border-border bg-surface px-4 font-display text-xs font-semibold text-ink transition-colors hover:border-ink/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          >
            <span>Filter Full Gallery</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {error && previewItems.length === 0 ? (
          <Card className="p-6">
            <p className="text-sm text-muted">
              Live gallery previews are temporarily unavailable ({error}).
            </p>
          </Card>
        ) : previewItems.length === 0 ? (
          <Card className="p-6">
            <p className="text-sm text-muted">No published work specimens are currently listed.</p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {previewItems.map((item) => (
              <Card
                key={item.id}
                className="group flex h-full flex-col justify-between overflow-hidden transition-colors duration-150 hover:border-ink/40"
              >
                <button
                  type="button"
                  onClick={() => setSelectedItem(item)}
                  className="relative block w-full overflow-hidden border-b border-border bg-canvas text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
                  aria-label={`Inspect ${item.title} specifications`}
                >
                  <Image
                    src={item.image_url}
                    alt={item.title}
                    width={640}
                    height={440}
                    className="h-auto w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                    unoptimized
                  />
                  <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-industrial border border-border bg-surface/90 px-2 py-1 font-mono text-[10px] font-medium uppercase text-ink">
                    <ZoomIn className="h-3 w-3" aria-hidden="true" />
                    Inspect
                  </span>
                </button>

                <div className="flex flex-1 flex-col justify-between space-y-3 p-4 sm:p-5">
                  <div className="space-y-1.5">
                    <Badge tone="neutral">{item.division_name}</Badge>
                    <h3 className="font-display text-base font-semibold text-ink">
                      {item.title}
                    </h3>
                    <p className="font-mono text-xs leading-relaxed text-muted tabular-nums">
                      {item.spec_caption}
                    </p>
                  </div>

                  <div className="flex items-center justify-between border-t border-border pt-3">
                    <Link
                      href={`/divisions/${item.division_slug}`}
                      className="font-display text-xs font-medium text-ink transition-colors hover:text-accent"
                    >
                      Division Specs →
                    </Link>
                    <button
                      type="button"
                      onClick={() => setSelectedItem(item)}
                      className="font-mono text-[11px] uppercase tracking-wider text-muted transition-colors hover:text-ink"
                    >
                      Zoom Spec
                    </button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="calculator-teaser-heading">
        <Card className="border-ink/20 bg-surface p-6 sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2 lg:max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="accent">Instant Price Calculator · No Quote Wait</Badge>
                <span className="font-mono text-xs text-muted tabular-nums">
                  AUTO VOLUME TIERS: -10% TO -35%
                </span>
              </div>
              <h2
                id="calculator-teaser-heading"
                className="font-display text-xl font-semibold text-ink sm:text-2xl"
              >
                Transparent millimeter pricing with automatic VAT-inclusive totals
              </h2>
              <p className="text-sm leading-relaxed text-muted">
                Every product computes unit rate, substrate multiplier, finishing add-ons, and
                quantity discount tiers dynamically from server-side rules. Explore division ranges
                now or jump directly to the calculator preview.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/calculator"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-industrial bg-accent px-6 font-display text-sm font-medium text-white shadow-industrial transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
              >
                <Calculator className="h-4 w-4" aria-hidden="true" />
                <span>Open Instant Calculator</span>
              </Link>
              <a
                href="#product-hub"
                className="inline-flex h-12 items-center justify-center rounded-industrial border border-border bg-canvas px-5 font-display text-sm font-medium text-ink transition-colors hover:border-ink/40"
              >
                Inspect Division Specs
              </a>
            </div>
          </div>
        </Card>
      </section>

      <GalleryDetailModal
        item={selectedItem}
        divisionMeta={selectedItem ? divisionBySlug.get(selectedItem.division_slug) : undefined}
        onClose={() => setSelectedItem(null)}
      />
    </div>
  );
}
