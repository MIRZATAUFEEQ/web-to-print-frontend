import type { PricingFormulaType } from "@/types/domain";
import type { CatalogGalleryItem, CatalogPricingTier } from "@/types/catalog";

const FORMULA_LABELS: Record<PricingFormulaType, string> = {
  area_tiered: "Area × Tier Pricing",
  unit_tiered: "Unit × Size Factor",
  engraving_plate: "Engraving Plate Formula",
  cut_perimeter_area: "Laser Perimeter + Area",
};

/**
 * Formats pricing formula enum keys into readable technical labels without altering semantics.
 */
export function formatPricingFormulaLabel(formula: PricingFormulaType): string {
  return FORMULA_LABELS[formula];
}

/**
 * Normalizes a division query string parameter (`all` or unknown characters fall back safely).
 */
export function normalizeDivisionFilter(raw: string | null | undefined): string {
  if (!raw) {
    return "all";
  }
  const trimmed = raw.trim().toLowerCase();
  if (trimmed === "" || trimmed === "all") {
    return "all";
  }
  return /^[a-z0-9_]+$/.test(trimmed) ? trimmed : "all";
}

/**
 * Selects up to `limit` gallery showcase items while prioritizing coverage across distinct divisions first.
 */
export function selectPreviewGalleryItems(
  items: readonly CatalogGalleryItem[],
  limit = 6
): CatalogGalleryItem[] {
  if (items.length <= limit) {
    return [...items];
  }

  const picked: CatalogGalleryItem[] = [];
  const pickedIds = new Set<string>();
  const seenDivisions = new Set<string>();

  for (const item of items) {
    if (picked.length >= limit) {
      break;
    }
    if (!seenDivisions.has(item.division_slug)) {
      seenDivisions.add(item.division_slug);
      picked.push(item);
      pickedIds.add(item.id);
    }
  }

  for (const item of items) {
    if (picked.length >= limit) {
      break;
    }
    if (!pickedIds.has(item.id)) {
      picked.push(item);
      pickedIds.add(item.id);
    }
  }

  return picked;
}

/**
 * Splits a seeded technical spec caption (`"90 x 90 mm • Matte Vinyl • 300 DPI"`) into individual pills.
 */
export function splitSpecCaption(caption: string): string[] {
  return caption
    .split("•")
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 0);
}

/**
 * Formats a quantity discount range (e.g. `100–249 units` or `1,000+ units`).
 */
export function formatTierRange(tier: CatalogPricingTier): string {
  const minLabel = tier.min_qty.toLocaleString("en-GB");
  if (tier.max_qty === null) {
    return `${minLabel}+ units`;
  }
  return `${minLabel}–${tier.max_qty.toLocaleString("en-GB")} units`;
}
