"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, Calculator, Images, Layers, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { SpecTable, type SpecRow } from "@/components/ui/spec-table";

export interface StorefrontHeroProps {
  divisionCount: number;
  productCount: number;
  galleryCount: number;
}

/**
 * Boutique-Industrial hero section with high-contrast geometric typography,
 * single primary safety-vermilion CTA, and dense production specification summary.
 */
export function StorefrontHero({
  divisionCount,
  productCount,
  galleryCount,
}: StorefrontHeroProps) {
  const heroSpecs: SpecRow[] = [
    {
      label: "Print Divisions",
      value: `${divisionCount} Active Lines`,
      note: "Equal-weight production hub across labels, events, boards, stamps, trophies & laser work",
    },
    {
      label: "Configurable Models",
      value: `${productCount} SKU-Less Base Models`,
      note: "Custom mm dimensions, substrates & automatic volume discount tiers",
    },
    {
      label: "Production Output",
      value: "300 / 600 DPI",
      note: "Per-division bleed & safe margins enforced prior to print unlock",
    },
    {
      label: "Live Work Archive",
      value: `${galleryCount} Verified Specimens`,
      note: "Real client print examples organized by manufacturing division",
    },
  ];

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      className="grid gap-6 lg:grid-cols-12 lg:items-start"
    >
      <div className="space-y-5 lg:col-span-7">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="accent">Boutique-Industrial Print House</Badge>
          <Badge tone="neutral">Transactional · Zero Subscriptions</Badge>
        </div>

        <h1 className="font-display text-3xl font-semibold leading-[1.08] tracking-tight text-ink sm:text-5xl">
          Six print divisions. Engineered for precision production.
        </h1>

        <p className="max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
          Configure custom millimeter dimensions, compare substrates and instant volume tiers,
          and move cleanly from template-constrained artwork setup to 300/600 DPI verified
          production files under one owned platform.
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <a
            href="#product-hub"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-industrial border border-transparent bg-accent px-6 font-display text-sm font-medium tracking-tight text-white shadow-industrial transition-colors duration-150 hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          >
            <span>Explore Divisions</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </a>

          <Link
            href="/gallery"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-industrial border border-border bg-surface px-5 font-display text-sm font-medium tracking-tight text-ink transition-colors duration-150 hover:border-ink/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          >
            <Images className="h-4 w-4 text-muted" aria-hidden="true" />
            <span>Live Work Gallery</span>
          </Link>

          <Link
            href="/calculator"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-industrial border border-transparent px-4 font-display text-sm font-medium tracking-tight text-ink transition-colors duration-150 hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
          >
            <Calculator className="h-4 w-4 text-accent" aria-hidden="true" />
            <span>Instant Calculator</span>
          </Link>
        </div>
      </div>

      <div className="lg:col-span-5">
        <Card className="p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-accent" aria-hidden="true" />
              <h2 className="font-display text-sm font-semibold uppercase tracking-wide text-ink">
                Production Baseline
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-muted tabular-nums">
              <Layers className="h-3.5 w-3.5 text-ink" aria-hidden="true" />
              API V1 LIVE
            </span>
          </div>

          <SpecTable rows={heroSpecs} />
        </Card>
      </div>
    </motion.section>
  );
}
