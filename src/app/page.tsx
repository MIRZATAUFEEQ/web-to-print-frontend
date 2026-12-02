import { ArrowRight, Layers, Printer, ShieldCheck } from "lucide-react";
import { HealthStatusCard } from "@/components/health-status-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SpecTable } from "@/components/ui/spec-table";

const FOUNDATION_SPECS = [
  {
    label: "Divisions",
    value: "6 Production Lines",
    note: "Labels, Race Numbers, MTB Boards, Stamps, Trophies, Laser-Cut",
  },
  {
    label: "Print Resolution",
    value: "300 / 600 DPI",
    note: "Server-side PDF + PNG with per-division bleed & safe margins",
  },
  {
    label: "Pricing Model",
    value: "SKU-less · Dynamic",
    note: "Authoritative server pricing with automatic volume tiers & VAT",
  },
  {
    label: "Pipeline",
    value: "Quote → Completed",
    note: "Hard proof approval gate before production output unlocks",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="border-b border-border bg-surface/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-industrial bg-ink text-surface"
              aria-hidden="true"
            >
              <Printer className="h-4 w-4" />
            </span>
            <div>
              <p className="font-display text-sm font-semibold tracking-tight text-ink">
                DIGITAL HEROES
              </p>
              <p className="font-mono text-[10px] uppercase tracking-widest text-muted">
                Web-to-Print · Production Engine
              </p>
            </div>
          </div>

          <Badge tone="accent">Phase 0 · Foundation</Badge>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 sm:py-12">
        <section className="grid gap-6 lg:grid-cols-12 lg:items-start">
          <div className="space-y-5 lg:col-span-7">
            <Badge tone="neutral">Boutique-Industrial Design System</Badge>
            <h1 className="font-display text-3xl font-semibold leading-tight text-ink sm:text-5xl">
              Six print divisions. One owned production platform.
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
              Parameter-driven print configuration, constrained in-browser design,
              versioned proof approvals, and server-side 300/600 DPI production
              output under a single technical storefront.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button variant="primary" size="lg" disabled>
                <span>Storefront Coming in Phase 2</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
              <Button variant="secondary" size="lg" disabled>
                <Layers className="h-4 w-4" aria-hidden="true" />
                <span>6 Divisions Locked</span>
              </Button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <HealthStatusCard />
          </div>
        </section>

        <section aria-labelledby="specs-heading">
          <Card className="p-5 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-accent" aria-hidden="true" />
                <h2 id="specs-heading" className="text-base font-semibold text-ink">
                  Platform Architecture Baseline
                </h2>
              </div>
              <span className="font-mono text-[11px] text-muted tabular-nums">
                SYSTEM SPEC · V1.0
              </span>
            </div>

            <SpecTable rows={FOUNDATION_SPECS} />
          </Card>
        </section>
      </main>
    </div>
  );
}
