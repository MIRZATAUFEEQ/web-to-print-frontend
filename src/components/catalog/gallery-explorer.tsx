"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AlertTriangle, Layers, Loader2, RefreshCw, ZoomIn } from "lucide-react";
import { GalleryDetailModal } from "@/components/catalog/gallery-detail-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { catalogApi } from "@/lib/api-client";
import { normalizeDivisionFilter } from "@/lib/catalog-helpers";
import type { CatalogDivision, CatalogGalleryItem } from "@/types/catalog";

export interface GalleryExplorerProps {
  divisions: CatalogDivision[];
  initialItems: CatalogGalleryItem[];
  initialDivisionSlug: string;
  initialError: string | null;
}

/**
 * Interactive filterable Live Work Gallery querying `GET /api/v1/gallery?division=...`
 * with URL query synchronization, loading/empty/error states, and spec zoom modal.
 */
export function GalleryExplorer({
  divisions,
  initialItems,
  initialDivisionSlug,
  initialError,
}: GalleryExplorerProps) {
  const [activeDivision, setActiveDivision] = useState<string>(
    normalizeDivisionFilter(initialDivisionSlug)
  );
  const [items, setItems] = useState<CatalogGalleryItem[]>(initialItems);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [selectedItem, setSelectedItem] = useState<CatalogGalleryItem | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const divisionBySlug = new Map(divisions.map((div) => [div.slug, div]));

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const loadDivisionGallery = async (divisionSlug: string): Promise<void> => {
    const normalized = normalizeDivisionFilter(divisionSlug);
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setActiveDivision(normalized);
    setLoading(true);
    setError(null);

    if (typeof window !== "undefined") {
      const nextUrl =
        normalized === "all"
          ? "/gallery"
          : `/gallery?division=${encodeURIComponent(normalized)}`;
      window.history.replaceState(null, "", nextUrl);
    }

    try {
      const response = await catalogApi.listGallery(
        normalized === "all" ? undefined : normalized,
        { signal: controller.signal }
      );
      setItems(response.items);
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load live gallery items right now."
      );
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  };

  return (
    <div className="space-y-6">
      <div
        role="group"
        aria-label="Filter gallery by print division"
        className="flex flex-wrap items-center gap-2"
      >
        <button
          type="button"
          aria-pressed={activeDivision === "all"}
          onClick={() => void loadDivisionGallery("all")}
          className={[
            "inline-flex min-h-[40px] items-center gap-1.5 rounded-industrial border px-3.5 py-2 font-display text-xs font-medium transition-colors",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas",
            activeDivision === "all"
              ? "border-transparent bg-ink text-surface"
              : "border-border bg-surface text-ink hover:border-ink/40",
          ].join(" ")}
        >
          <span>All Divisions</span>
        </button>

        {divisions.map((division) => {
          const isActive = activeDivision === division.slug;
          return (
            <button
              key={division.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => void loadDivisionGallery(division.slug)}
              className={[
                "inline-flex min-h-[40px] items-center gap-1.5 rounded-industrial border px-3.5 py-2 font-display text-xs font-medium transition-colors",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas",
                isActive
                  ? "border-transparent bg-accent text-white"
                  : "border-border bg-surface text-ink hover:border-ink/40",
              ].join(" ")}
            >
              <span>{division.name}</span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between border-y border-border py-2.5 font-mono text-xs text-muted tabular-nums">
        <span>
          FILTER:{" "}
          <strong className="text-ink">
            {activeDivision === "all"
              ? "ALL SIX DIVISIONS"
              : (divisionBySlug.get(activeDivision)?.name ?? activeDivision)}
          </strong>
        </span>
        <span className="inline-flex items-center gap-2">
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin text-accent" aria-hidden="true" /> : null}
          {items.length} {items.length === 1 ? "SPECIMEN" : "SPECIMENS"}
        </span>
      </div>

      {error ? (
        <Card className="p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
              <div className="space-y-1">
                <h2 className="font-display text-base font-semibold text-ink">
                  Unable to load filtered gallery specimens
                </h2>
                <p className="text-sm text-muted">{error}</p>
              </div>
            </div>
            <Button
              variant="secondary"
              size="md"
              onClick={() => void loadDivisionGallery(activeDivision)}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Retry</span>
            </Button>
          </div>
        </Card>
      ) : loading ? (
        <div
          role="status"
          aria-live="polite"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {[0, 1, 2].map((slot) => (
            <Card key={slot} className="overflow-hidden p-4">
              <div className="aspect-[16/11] w-full animate-pulse rounded-industrial bg-border/50" />
              <div className="mt-4 h-4 w-24 animate-pulse rounded bg-border/60" />
              <div className="mt-2 h-5 w-3/4 animate-pulse rounded bg-border/60" />
              <div className="mt-2 h-3 w-full animate-pulse rounded bg-border/50" />
            </Card>
          ))}
        </div>
      ) : items.length === 0 ? (
        <Card className="p-8 text-center">
          <div className="mx-auto max-w-md space-y-3">
            <Layers className="mx-auto h-6 w-6 text-muted" aria-hidden="true" />
            <h2 className="font-display text-lg font-semibold text-ink">
              No gallery specimens match this filter
            </h2>
            <p className="text-sm text-muted">
              Try resetting to all divisions or explore configurable base products directly.
            </p>
            <div className="pt-1">
              <Button variant="secondary" onClick={() => void loadDivisionGallery("all")}>
                Show All Divisions
              </Button>
            </div>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const divMeta = divisionBySlug.get(item.division_slug);
            return (
              <Card
                key={item.id}
                className="group flex h-full flex-col justify-between overflow-hidden transition-colors duration-150 hover:border-ink/40"
              >
                <button
                  type="button"
                  onClick={() => setSelectedItem(item)}
                  aria-label={`Inspect ${item.title} full specification modal`}
                  className="relative block w-full overflow-hidden border-b border-border bg-canvas text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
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

                <div className="flex flex-1 flex-col justify-between space-y-3 p-5">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge tone="neutral">{item.division_name}</Badge>
                      {divMeta ? (
                        <span className="font-mono text-[11px] text-muted tabular-nums">
                          {divMeta.default_dpi} DPI
                        </span>
                      ) : null}
                    </div>
                    <h2 className="font-display text-base font-semibold text-ink">
                      {item.title}
                    </h2>
                    <p className="font-mono text-xs leading-relaxed text-muted tabular-nums">
                      {item.spec_caption}
                    </p>
                  </div>

                  <div className="flex items-center justify-between border-t border-border pt-3">
                    <Link
                      href={`/divisions/${item.division_slug}`}
                      className="font-display text-xs font-medium text-ink transition-colors hover:text-accent"
                    >
                      View Division Products →
                    </Link>
                    <button
                      type="button"
                      onClick={() => setSelectedItem(item)}
                      className="font-mono text-[11px] uppercase tracking-wider text-accent hover:underline"
                    >
                      Zoom Spec
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <GalleryDetailModal
        item={selectedItem}
        divisionMeta={selectedItem ? divisionBySlug.get(selectedItem.division_slug) : undefined}
        onClose={() => setSelectedItem(null)}
      />
    </div>
  );
}
