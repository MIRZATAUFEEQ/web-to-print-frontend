import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { GalleryExplorer } from "@/components/catalog/gallery-explorer";
import { Badge } from "@/components/ui/badge";
import { catalogApi } from "@/lib/api-client";
import { normalizeDivisionFilter } from "@/lib/catalog-helpers";
import type { CatalogDivision, CatalogGalleryItem } from "@/types/catalog";

export const dynamic = "force-dynamic";

interface GalleryPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function GalleryPage({ searchParams }: GalleryPageProps) {
  const resolvedParams = await searchParams;
  const rawDivision = Array.isArray(resolvedParams.division)
    ? resolvedParams.division[0]
    : resolvedParams.division;
  const initialDivisionSlug = normalizeDivisionFilter(rawDivision);

  const [divisionsResult, galleryResult] = await Promise.allSettled([
    catalogApi.listDivisions(),
    catalogApi.listGallery(
      initialDivisionSlug === "all" ? undefined : initialDivisionSlug
    ),
  ]);

  const divisions: CatalogDivision[] =
    divisionsResult.status === "fulfilled" ? divisionsResult.value.items : [];
  const items: CatalogGalleryItem[] =
    galleryResult.status === "fulfilled" ? galleryResult.value.items : [];

  const error =
    galleryResult.status === "rejected"
      ? galleryResult.reason instanceof Error
        ? galleryResult.reason.message
        : "Unable to load live gallery items."
      : null;

  return (
    <main className="mx-auto w-full max-w-6xl space-y-8 px-4 py-8 sm:px-6 sm:py-12">
      <div className="space-y-4">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-industrial font-mono text-xs uppercase tracking-wider text-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Product Hub</span>
        </Link>

        <div className="space-y-2">
          <Badge tone="neutral">Live Work Gallery · Production Proof Archive</Badge>
          <h1 className="font-display text-3xl font-semibold text-ink sm:text-4xl">
            Real Print Work Organized by Division
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted">
            Filter finished manufacturing specimens across Labels &amp; Stickers, Race &amp; Event
            Numbers, MTB Boards, Stamps, Trophies, and Laser-Cut Work. Select any card to zoom
            dimensions, materials, and print rules.
          </p>
        </div>
      </div>

      <GalleryExplorer
        divisions={divisions}
        initialItems={items}
        initialDivisionSlug={initialDivisionSlug}
        initialError={error}
      />
    </main>
  );
}
