"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Bike,
  Database,
  Flag,
  RefreshCw,
  Scissors,
  Stamp,
  Tag,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { catalogApi } from "@/lib/api-client";
import type { CatalogDivision } from "@/types/catalog";

export interface DivisionHubProps {
  initialDivisions: CatalogDivision[];
  initialError: string | null;
}

const DIVISION_ICON_MAP: Record<string, LucideIcon> = {
  labels_stickers: Tag,
  race_event_numbers: Flag,
  mtb_boards: Bike,
  stamps: Stamp,
  trophies: Award,
  laser_cut_work: Scissors,
};

/**
 * Equal-weight Product Hub displaying all active manufacturing divisions
 * with their print DPI, bleed, safe-margin, and CSV merge specifications.
 */
export function DivisionHub({ initialDivisions, initialError }: DivisionHubProps) {
  const [divisions, setDivisions] = useState<CatalogDivision[]>(initialDivisions);
  const [error, setError] = useState<string | null>(initialError);
  const [retrying, setRetrying] = useState(false);

  const handleRetry = async (): Promise<void> => {
    setRetrying(true);
    setError(null);
    try {
      const response = await catalogApi.listDivisions();
      setDivisions(response.items);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load print divisions from the catalog API."
      );
    } finally {
      setRetrying(false);
    }
  };

  return (
    <section id="product-hub" aria-labelledby="product-hub-heading" className="space-y-5 scroll-mt-24">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <Badge tone="neutral">Product Hub · 6 Equal-Weight Divisions</Badge>
          <h2 id="product-hub-heading" className="font-display text-2xl font-semibold text-ink sm:text-3xl">
            Choose a Manufacturing Division
          </h2>
          <p className="max-w-2xl text-sm text-muted">
            Every division runs SKU-less parameter sizing with database-backed print specs,
            safe zones, and instant volume discount tiers.
          </p>
        </div>
        <span className="font-mono text-xs uppercase tracking-wider text-muted tabular-nums">
          {divisions.length} ACTIVE DIVISIONS
        </span>
      </div>

      {error && divisions.length === 0 ? (
        <Card className="p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
              <div className="space-y-1">
                <h3 className="font-display text-base font-semibold text-ink">
                  Unable to load division catalogue
                </h3>
                <p className="text-sm text-muted">{error}</p>
              </div>
            </div>
            <Button variant="secondary" size="md" loading={retrying} onClick={() => void handleRetry()}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Retry</span>
            </Button>
          </div>
        </Card>
      ) : divisions.length === 0 ? (
        <Card className="p-6 text-center">
          <p className="text-sm text-muted">No active print divisions are currently available.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {divisions.map((division, index) => {
            const Icon = DIVISION_ICON_MAP[division.slug] ?? Tag;
            const indexLabel = String(index + 1).padStart(2, "0");

            return (
              <motion.div
                key={division.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: Math.min(index * 0.04, 0.24) }}
                className="h-full"
              >
                <Card className="group flex h-full flex-col justify-between p-5 transition-colors duration-150 hover:border-ink/40 sm:p-6">
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-industrial border border-border bg-canvas text-ink transition-colors group-hover:border-accent/40 group-hover:text-accent">
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span className="font-mono text-xs font-semibold tracking-widest text-muted tabular-nums">
                          DIV · {indexLabel}
                        </span>
                      </div>

                      {division.supports_csv_merge ? (
                        <Badge tone="accent">
                          <Database className="h-3 w-3" aria-hidden="true" />
                          <span>CSV Merge Ready</span>
                        </Badge>
                      ) : (
                        <Badge tone="neutral">{division.default_dpi} DPI</Badge>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="font-display text-lg font-semibold text-ink">
                        {division.name}
                      </h3>
                      <p className="text-sm leading-relaxed text-muted">
                        {division.tagline ?? division.description ?? "Parameter-driven print range."}
                      </p>
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-industrial border border-border bg-canvas p-3 font-mono text-[11px] tabular-nums">
                      <div>
                        <p className="uppercase text-muted">Output</p>
                        <p className="mt-0.5 font-semibold text-ink">{division.default_dpi} DPI</p>
                      </div>
                      <div>
                        <p className="uppercase text-muted">Bleed</p>
                        <p className="mt-0.5 font-semibold text-ink">{division.default_bleed_mm} mm</p>
                      </div>
                      <div>
                        <p className="uppercase text-muted">Safe Zone</p>
                        <p className="mt-0.5 font-semibold text-ink">
                          {division.default_safe_margin_mm} mm
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-border pt-4">
                    <span className="font-mono text-xs text-muted tabular-nums">
                      {division.product_count}{" "}
                      {division.product_count === 1 ? "Configurable Model" : "Configurable Models"}
                    </span>
                    <Link
                      href={`/divisions/${division.slug}`}
                      className="inline-flex items-center gap-1.5 rounded-industrial px-2 py-1 font-display text-xs font-semibold text-ink transition-colors group-hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
                    >
                      <span>View Range</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                    </Link>
                  </div>
                </Card>
              </motion.div>
            );
          })}
        </div>
      )}
    </section>
  );
}
