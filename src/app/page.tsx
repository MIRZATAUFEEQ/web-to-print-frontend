import { DivisionHub } from "@/components/catalog/division-hub";
import { GalleryPreviewStrip } from "@/components/catalog/gallery-preview-strip";
import { StorefrontHero } from "@/components/catalog/storefront-hero";
import { catalogApi } from "@/lib/api-client";
import type { CatalogDivision, CatalogGalleryItem } from "@/types/catalog";

export const dynamic = "force-dynamic";

function extractErrorMessage(reason: unknown, fallback: string): string {
  return reason instanceof Error && reason.message.trim().length > 0
    ? reason.message
    : fallback;
}

export default async function HomePage() {
  const [divisionsResult, galleryResult] = await Promise.allSettled([
    catalogApi.listDivisions(),
    catalogApi.listGallery(),
  ]);

  const divisions: CatalogDivision[] =
    divisionsResult.status === "fulfilled" ? divisionsResult.value.items : [];
  const divisionsError =
    divisionsResult.status === "rejected"
      ? extractErrorMessage(
          divisionsResult.reason,
          "Unable to reach the catalog API."
        )
      : null;

  const galleryItems: CatalogGalleryItem[] =
    galleryResult.status === "fulfilled" ? galleryResult.value.items : [];
  const galleryError =
    galleryResult.status === "rejected"
      ? extractErrorMessage(
          galleryResult.reason,
          "Unable to reach the live gallery API."
        )
      : null;

  const totalProducts = divisions.reduce(
    (sum, division) => sum + division.product_count,
    0
  );

  return (
    <main className="mx-auto w-full max-w-6xl space-y-12 px-4 py-8 sm:px-6 sm:py-12">
      <StorefrontHero
        divisionCount={divisions.length}
        productCount={totalProducts}
        galleryCount={galleryItems.length}
      />

      <DivisionHub
        initialDivisions={divisions}
        initialError={divisionsError}
      />

      <GalleryPreviewStrip
        items={galleryItems}
        divisions={divisions}
        error={galleryError}
      />
    </main>
  );
}
