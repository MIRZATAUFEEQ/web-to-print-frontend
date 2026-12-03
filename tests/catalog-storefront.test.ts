import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiClientError, catalogApi } from "@/lib/api-client";
import {
  formatPricingFormulaLabel,
  formatTierRange,
  normalizeDivisionFilter,
  selectPreviewGalleryItems,
  splitSpecCaption,
} from "@/lib/catalog-helpers";
import type { CatalogGalleryItem } from "@/types/catalog";

const SAMPLE_GALLERY_ITEMS: CatalogGalleryItem[] = [
  {
    id: "g-1",
    division_id: "d-1",
    division_slug: "labels_stickers",
    division_name: "Labels & Stickers",
    title: "Roastery Seal A",
    spec_caption: "90 x 90 mm • Matte Vinyl • 300 DPI",
    image_url: "/images/gallery/roastery-die-cut-vinyl-seals.svg",
    sort_order: 1,
  },
  {
    id: "g-2",
    division_id: "d-1",
    division_slug: "labels_stickers",
    division_name: "Labels & Stickers",
    title: "Botanical Roll Label B",
    spec_caption: "90 x 55 mm • Kraft Stock • 3 mm Bleed",
    image_url: "/images/gallery/botanical-kraft-roll-labels.svg",
    sort_order: 2,
  },
  {
    id: "g-3",
    division_id: "d-2",
    division_slug: "race_event_numbers",
    division_name: "Race & Event Numbers",
    title: "Tyvek Bib C",
    spec_caption: "210 x 148 mm • Tyvek • CSV Merged",
    image_url: "/images/gallery/pennine-marathon-tyvek-bibs.svg",
    sort_order: 3,
  },
  {
    id: "g-4",
    division_id: "d-3",
    division_slug: "mtb_boards",
    division_name: "MTB Boards",
    title: "Correx Plate D",
    spec_caption: "200 x 185 mm • 4 mm Correx • 5 mm Bleed",
    image_url: "/images/gallery/alpine-downhill-correx-plates.svg",
    sort_order: 4,
  },
  {
    id: "g-5",
    division_id: "d-4",
    division_slug: "stamps",
    division_name: "Stamps",
    title: "Studio Stamp E",
    spec_caption: "58 x 22 mm • 600 DPI Laser Rubber",
    image_url: "/images/gallery/architect-studio-self-inking-stamp.svg",
    sort_order: 5,
  },
  {
    id: "g-6",
    division_id: "d-5",
    division_slug: "trophies",
    division_name: "Trophies",
    title: "Acrylic Award F",
    spec_caption: "140 x 200 mm • 20 mm Acrylic",
    image_url: "/images/gallery/motorsport-acrylic-podium-trophies.svg",
    sort_order: 6,
  },
  {
    id: "g-7",
    division_id: "d-6",
    division_slug: "laser_cut_work",
    division_name: "Laser-Cut Work",
    title: "Reception Fascia G",
    spec_caption: "300 x 200 mm • 5 mm Cast Acrylic",
    image_url: "/images/gallery/studio-lobby-matte-acrylic-fascia.svg",
    sort_order: 7,
  },
];

describe("Frontend Catalog Helpers & API Client (Step 2.2)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("selectPreviewGalleryItems covers one specimen per division before repeating divisions", () => {
    const preview = selectPreviewGalleryItems(SAMPLE_GALLERY_ITEMS, 6);
    expect(preview).toHaveLength(6);

    const uniqueDivisions = new Set(preview.map((item) => item.division_slug));
    expect(uniqueDivisions.size).toBe(6);
    expect(preview[1]?.id).toBe("g-3");
  });

  it("normalizes division filter strings, spec captions, tier ranges, and pricing formulas", () => {
    expect(normalizeDivisionFilter(undefined)).toBe("all");
    expect(normalizeDivisionFilter("ALL")).toBe("all");
    expect(normalizeDivisionFilter("mtb_boards")).toBe("mtb_boards");
    expect(normalizeDivisionFilter("invalid-slug!")).toBe("all");

    expect(splitSpecCaption("90 x 90 mm • Matte Vinyl • 300 DPI")).toEqual([
      "90 x 90 mm",
      "Matte Vinyl",
      "300 DPI",
    ]);

    expect(
      formatTierRange({
        id: "t1",
        min_qty: 100,
        max_qty: 249,
        discount_percent: 18,
      })
    ).toBe("100–249 units");
    expect(
      formatTierRange({
        id: "t2",
        min_qty: 1000,
        max_qty: null,
        discount_percent: 35,
      })
    ).toBe("1,000+ units");

    expect(formatPricingFormulaLabel("cut_perimeter_area")).toBe(
      "Laser Perimeter + Area"
    );
  });

  it("catalogApi calls expected backend endpoints with clean query strings and 404 normalization", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ items: [], total: 0 }), {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    await catalogApi.listDivisions();
    await catalogApi.listProducts("race_event_numbers");
    await catalogApi.listGallery("mtb_boards");
    await catalogApi.listGallery("all");

    const requestedUrls = fetchMock.mock.calls.map((call) => String(call[0]));
    expect(requestedUrls[0]).toMatch(/\/api\/v1\/divisions$/);
    expect(requestedUrls[1]).toMatch(/\/api\/v1\/products\?division=race_event_numbers$/);
    expect(requestedUrls[2]).toMatch(/\/api\/v1\/gallery\?division=mtb_boards$/);
    expect(requestedUrls[3]).toMatch(/\/api\/v1\/gallery$/);

    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: {
            code: "PRODUCT_NOT_FOUND",
            message: "Product 'unknown-slug' was not found",
          },
        }),
        {
          status: 404,
          headers: { "content-type": "application/json" },
        }
      )
    );

    await expect(catalogApi.getProductBySlug("unknown-slug")).rejects.toMatchObject({
      status: 404,
      code: "PRODUCT_NOT_FOUND",
    } satisfies Partial<ApiClientError>);
  });
});
