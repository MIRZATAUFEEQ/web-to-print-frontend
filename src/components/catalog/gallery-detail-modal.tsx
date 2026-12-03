"use client";

import { useEffect, useId, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { splitSpecCaption } from "@/lib/catalog-helpers";
import type { CatalogDivision, CatalogGalleryItem } from "@/types/catalog";

export interface GalleryDetailModalProps {
  item: CatalogGalleryItem | null;
  divisionMeta?: CatalogDivision | undefined;
  onClose: () => void;
}

/**
 * Accessible zoom and production-specification modal for Live Work Gallery specimens.
 */
export function GalleryDetailModal({
  item,
  divisionMeta,
  onClose,
}: GalleryDetailModalProps) {
  const titleId = useId();
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!item) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [item, onClose]);

  if (!item) {
    return null;
  }

  const specParts = splitSpecCaption(item.spec_caption);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4 backdrop-blur-sm"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="max-h-[90vh] w-full max-w-3xl overflow-y-auto"
      >
        <Card className="p-4 sm:p-6">
          <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="accent">{item.division_name}</Badge>
                {divisionMeta ? (
                  <Badge tone="neutral">
                    {divisionMeta.default_dpi} DPI · {divisionMeta.default_bleed_mm} mm Bleed
                  </Badge>
                ) : null}
              </div>
              <h2 id={titleId} className="font-display text-lg font-semibold text-ink sm:text-xl">
                {item.title}
              </h2>
            </div>

            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Close specimen specification dialog"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-industrial border border-border bg-canvas text-ink transition-colors hover:border-ink/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-4 overflow-hidden rounded-industrial border border-border bg-canvas">
            <Image
              src={item.image_url}
              alt={item.title}
              width={640}
              height={440}
              className="h-auto w-full object-contain"
              unoptimized
            />
          </div>

          <div className="mt-4 space-y-3">
            <p className="font-mono text-[11px] uppercase tracking-wider text-muted">
              Verified Print Job Specifications
            </p>
            <div className="flex flex-wrap gap-2">
              {specParts.map((part) => (
                <span
                  key={part}
                  className="rounded-industrial border border-border bg-canvas px-2.5 py-1 font-mono text-xs text-ink tabular-nums"
                >
                  {part}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
            <span className="font-mono text-xs text-muted tabular-nums">
              SPECIMEN #{String(item.sort_order).padStart(2, "0")} · {item.division_slug}
            </span>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-11 items-center justify-center rounded-industrial border border-border bg-surface px-4 font-display text-xs font-medium text-ink transition-colors hover:border-ink/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
              >
                Close Preview
              </button>
              <Link
                href={`/divisions/${item.division_slug}`}
                onClick={onClose}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-industrial bg-accent px-5 font-display text-xs font-medium text-white transition-colors hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
              >
                <span>Explore Division Range</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
