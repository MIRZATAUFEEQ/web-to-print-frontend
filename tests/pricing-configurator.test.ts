import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiClientError, pricingApi } from "@/lib/api-client";
import {
  buildDesignerHref,
  buildSizePresets,
  computeTierProgressPercent,
  formatCurrency,
  parsePricingFieldErrors,
} from "@/lib/configurator-helpers";
import type { CatalogProductSummary } from "@/types/catalog";

const SAMPLE_PRODUCT: CatalogProductSummary = {
  id: "11111111-1111-4111-8111-111111111111",
  division_id: "22222222-2222-4222-8222-222222222222",
  division: {
    id: "22222222-2222-4222-8222-222222222222",
    slug: "labels_stickers",
    name: "Labels & Stickers",
    default_dpi: 300,
    default_bleed_mm: 3,
    default_safe_margin_mm: 2,
    supports_csv_merge: false,
  },
  slug: "custom-die-cut-vinyl-labels",
  name: "Custom Die-Cut Vinyl Labels",
  summary: "Weather-resistant vinyl labels.",
  pricing_formula_type: "area_tiered",
  min_width_mm: 20,
  max_width_mm: 1000,
  min_height_mm: 20,
  max_height_mm: 1000,
  default_width_mm: 100,
  default_height_mm: 100,
  allowed_orientations: ["square", "landscape", "portrait"],
  materials: [
    {
      key: "gloss_white_vinyl",
      label: "Gloss White Vinyl",
      multiplier: 1,
      rate_per_100cm2: 0.85,
      thickness_mm: 0.1,
    },
  ],
  finishing_options: [
    {
      key: "contour_die_cut",
      label: "Contour Die-Cut",
      unit_add: 0.04,
      setup_add: 8,
    },
  ],
  base_setup_fee: 12,
  base_unit_rate: 0.45,
  pricing_tiers: [
    { id: "t1", min_qty: 1, max_qty: 24, discount_percent: 0 },
    { id: "t2", min_qty: 25, max_qty: 99, discount_percent: 10 },
    { id: "t3", min_qty: 100, max_qty: 249, discount_percent: 18 },
    { id: "t4", min_qty: 250, max_qty: 999, discount_percent: 28 },
    { id: "t5", min_qty: 1000, max_qty: null, discount_percent: 35 },
  ],
  is_active: true,
};

describe("Frontend Configurator Helpers & Pricing Client (Step 3.2)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("buildSizePresets derives bounded, deduplicated millimeter presets", () => {
    const presets = buildSizePresets(SAMPLE_PRODUCT);
    expect(presets.length).toBeGreaterThanOrEqual(2);
    for (const preset of presets) {
      expect(preset.width_mm).toBeGreaterThanOrEqual(SAMPLE_PRODUCT.min_width_mm);
      expect(preset.width_mm).toBeLessThanOrEqual(SAMPLE_PRODUCT.max_width_mm);
      expect(preset.height_mm).toBeGreaterThanOrEqual(SAMPLE_PRODUCT.min_height_mm);
      expect(preset.height_mm).toBeLessThanOrEqual(SAMPLE_PRODUCT.max_height_mm);
    }
    expect(presets[0]?.width_mm).toBe(100);
    expect(presets[0]?.height_mm).toBe(100);
  });

  it("computeTierProgressPercent, formatCurrency, and buildDesignerHref produce expected UI values", () => {
    expect(formatCurrency(95.45, "GBP")).toBe("£95.45");

    expect(
      computeTierProgressPercent(62, SAMPLE_PRODUCT, {
        min_qty: 100,
        max_qty: 249,
        discount_percent: 18,
        units_needed: 38,
      })
    ).toBe(49);

    expect(computeTierProgressPercent(1000, SAMPLE_PRODUCT, null)).toBe(100);

    const href = buildDesignerHref({
      productSlug: "custom-die-cut-vinyl-labels",
      divisionSlug: "labels_stickers",
      widthMm: 120,
      heightMm: 80,
      orientation: "landscape",
      materialKey: "gloss_white_vinyl",
      finishingKeys: ["contour_die_cut"],
      quantity: 100,
      mode: "design",
      updatedAt: "2026-12-03T00:00:00.000Z",
    });

    expect(href).toContain("/designer?");
    expect(href).toContain("productSlug=custom-die-cut-vinyl-labels");
    expect(href).toContain("widthMm=120");
    expect(href).toContain("heightMm=80");
    expect(href).toContain("qty=100");
    expect(href).toContain("mode=design");
    expect(href).toContain("finishing=contour_die_cut");
  });

  it("pricingApi.calculate calls POST /api/v1/pricing/calculate and maps inline server errors cleanly", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          pricing: {
            currency: "GBP",
            quantity: 100,
            unit_price_net: 0.97,
            subtotal_net: 97,
            discount_percent: 18,
            discount_amount: 17.46,
            net_after_discount: 79.54,
            vat_rate: 0.2,
            vat_amount: 15.91,
            total_gross: 95.45,
            effective_unit_gross: 0.95,
            applied_tier: { min_qty: 100, max_qty: 249, discount_percent: 18 },
          },
          product: {
            id: SAMPLE_PRODUCT.id,
            slug: SAMPLE_PRODUCT.slug,
            name: SAMPLE_PRODUCT.name,
            division_slug: "labels_stickers",
            pricing_formula_type: "area_tiered",
          },
          next_tier: {
            min_qty: 250,
            max_qty: 999,
            discount_percent: 28,
            units_needed: 150,
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const response = await pricingApi.calculate({
      product_id: SAMPLE_PRODUCT.id,
      width_mm: 100,
      height_mm: 100,
      orientation: "square",
      material_key: "gloss_white_vinyl",
      finishing_keys: [],
      quantity: 100,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toMatch(
      /\/api\/v1\/pricing\/calculate$/
    );
    expect(response.pricing.total_gross).toBe(95.45);
    expect(response.pricing.discount_percent).toBe(18);

    const serverErr = new ApiClientError(
      400,
      "PRICING_CONFIGURATION_INVALID",
      "width_mm must be between 20 mm and 1000 mm",
      [
        {
          path: "width_mm",
          message: "width_mm must be between 20 mm and 1000 mm",
        },
        {
          path: "height_mm",
          message: "height_mm must be between 20 mm and 1000 mm",
        },
      ]
    );
    const parsedErrors = parsePricingFieldErrors(serverErr);
    expect(parsedErrors.width_mm).toContain("width_mm must be between 20 mm");
    expect(parsedErrors.height_mm).toContain("height_mm must be between 20 mm");
  });
});
