import { ApiClientError } from "@/lib/api-client";
import type { CatalogProductSummary } from "@/types/catalog";
import type {
  NextDiscountTierHint,
  PendingConfiguratorState,
  ProductOrientation,
} from "@/types/pricing";

export const PENDING_CONFIG_STORAGE_KEY = "dh_pending_config";

export interface SizePreset {
  id: string;
  label: string;
  width_mm: number;
  height_mm: number;
  orientation: ProductOrientation;
}

export interface ConfiguratorFieldErrors {
  width_mm?: string;
  height_mm?: string;
  orientation?: string;
  material_key?: string;
  finishing_keys?: string;
  quantity?: string;
  general?: string;
}

/**
 * Formats integer/decimal monetary totals using GBP/currency locale formatting.
 */
export function formatCurrency(amount: number, currency = "GBP"): string {
  try {
    return new Intl.NumberFormat("en-GB", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

function clampAndRoundMm(value: number, min: number, max: number): number {
  const clamped = Math.min(Math.max(value, min), max);
  return Math.round(clamped);
}

function pickOrientationForSize(
  width: number,
  height: number,
  allowed: readonly ProductOrientation[],
  fallback: ProductOrientation
): ProductOrientation {
  if (width === height && allowed.includes("square")) {
    return "square";
  }
  if (width > height && allowed.includes("landscape")) {
    return "landscape";
  }
  if (height > width && allowed.includes("portrait")) {
    return "portrait";
  }
  return allowed[0] ?? fallback;
}

/**
 * Derives deduplicated quick dimension preset chips strictly within the product's
 * persisted `[min, max]` parameter bounds so every product offers responsive presets without SKUs.
 */
export function buildSizePresets(product: CatalogProductSummary): SizePreset[] {
  const defaultOri = product.allowed_orientations[0] ?? "landscape";
  const candidates: Array<{ label: string; w: number; h: number }> = [
    {
      label: "Default",
      w: product.default_width_mm,
      h: product.default_height_mm,
    },
    {
      label: "Compact",
      w: clampAndRoundMm(
        product.default_width_mm * 0.65,
        product.min_width_mm,
        product.max_width_mm
      ),
      h: clampAndRoundMm(
        product.default_height_mm * 0.65,
        product.min_height_mm,
        product.max_height_mm
      ),
    },
    {
      label: "Wide / Large",
      w: clampAndRoundMm(
        Math.min(product.default_width_mm * 1.45, product.max_width_mm),
        product.min_width_mm,
        product.max_width_mm
      ),
      h: clampAndRoundMm(
        Math.min(product.default_height_mm * 1.45, product.max_height_mm),
        product.min_height_mm,
        product.max_height_mm
      ),
    },
  ];

  const squareSide = Math.round(
    Math.min(product.max_width_mm, product.max_height_mm, product.default_width_mm)
  );
  if (
    product.allowed_orientations.includes("square") &&
    squareSide >= product.min_width_mm &&
    squareSide >= product.min_height_mm
  ) {
    candidates.push({
      label: "Square",
      w: squareSide,
      h: squareSide,
    });
  }

  const seenDims = new Set<string>();
  const presets: SizePreset[] = [];

  for (const candidate of candidates) {
    const key = `${candidate.w}x${candidate.h}`;
    if (seenDims.has(key)) {
      continue;
    }
    seenDims.add(key);
    presets.push({
      id: key,
      label: `${candidate.label} (${candidate.w}×${candidate.h} mm)`,
      width_mm: candidate.w,
      height_mm: candidate.h,
      orientation: pickOrientationForSize(
        candidate.w,
        candidate.h,
        product.allowed_orientations,
        defaultOri
      ),
    });
  }

  return presets;
}

/**
 * Computes `0–100` visual progress toward the next quantity discount threshold (or 100 at max tier).
 */
export function computeTierProgressPercent(
  quantity: number,
  product: CatalogProductSummary,
  nextTier: NextDiscountTierHint | null
): number {
  if (!Number.isFinite(quantity) || quantity <= 0) {
    return 0;
  }

  const sortedTiers = [...product.pricing_tiers].sort(
    (a, b) => a.min_qty - b.min_qty
  );
  if (sortedTiers.length === 0) {
    return 0;
  }

  if (!nextTier) {
    return 100;
  }

  const previousFloor =
    sortedTiers
      .filter((tier) => tier.min_qty <= quantity)
      .at(-1)?.min_qty ?? 1;

  const span = Math.max(1, nextTier.min_qty - previousFloor);
  const progress = ((quantity - previousFloor) / span) * 100;
  return Math.max(4, Math.min(99, Math.round(progress)));
}

/**
 * Builds `/designer?...` target carrying selected product parameters across route or auth transitions.
 */
export function buildDesignerHref(state: PendingConfiguratorState): string {
  const params = new URLSearchParams({
    productSlug: state.productSlug,
    divisionSlug: state.divisionSlug,
    widthMm: String(state.widthMm),
    heightMm: String(state.heightMm),
    orientation: state.orientation,
    material: state.materialKey,
    qty: String(state.quantity),
    mode: state.mode,
  });

  if (state.finishingKeys.length > 0) {
    params.set("finishing", state.finishingKeys.join(","));
  }

  return `/designer?${params.toString()}`;
}

export function savePendingConfiguratorState(state: PendingConfiguratorState): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.sessionStorage.setItem(
      PENDING_CONFIG_STORAGE_KEY,
      JSON.stringify(state)
    );
  } catch {
    // Ignore storage quota or private browsing errors gracefully.
  }
}

export function loadPendingConfiguratorState(): PendingConfiguratorState | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.sessionStorage.getItem(PENDING_CONFIG_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<PendingConfiguratorState>;
    if (
      typeof parsed.productSlug !== "string" ||
      typeof parsed.widthMm !== "number" ||
      typeof parsed.heightMm !== "number" ||
      typeof parsed.quantity !== "number" ||
      typeof parsed.materialKey !== "string"
    ) {
      return null;
    }
    return {
      productSlug: parsed.productSlug,
      divisionSlug: typeof parsed.divisionSlug === "string" ? parsed.divisionSlug : "",
      widthMm: parsed.widthMm,
      heightMm: parsed.heightMm,
      orientation: parsed.orientation ?? "landscape",
      materialKey: parsed.materialKey,
      finishingKeys: Array.isArray(parsed.finishingKeys)
        ? parsed.finishingKeys.filter((item): item is string => typeof item === "string")
        : [],
      quantity: parsed.quantity,
      mode: parsed.mode === "upload" ? "upload" : "design",
      updatedAt:
        typeof parsed.updatedAt === "string"
          ? parsed.updatedAt
          : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

/**
 * Extracts backend `ApiClientError` validation issue lists into per-control inline field errors.
 */
export function parsePricingFieldErrors(err: unknown): ConfiguratorFieldErrors {
  if (!(err instanceof ApiClientError)) {
    return {
      general:
        err instanceof Error
          ? err.message
          : "Unable to calculate live pricing right now.",
    };
  }

  const mapped: ConfiguratorFieldErrors = {};
  if (Array.isArray(err.details)) {
    for (const rawIssue of err.details) {
      if (typeof rawIssue !== "object" || rawIssue === null) {
        continue;
      }
      const pathValue = (rawIssue as { path?: unknown }).path;
      const msgValue = (rawIssue as { message?: unknown }).message;
      if (typeof pathValue !== "string" || typeof msgValue !== "string") {
        continue;
      }
      if (pathValue === "width_mm" && !mapped.width_mm) {
        mapped.width_mm = msgValue;
      } else if (pathValue === "height_mm" && !mapped.height_mm) {
        mapped.height_mm = msgValue;
      } else if (pathValue === "orientation" && !mapped.orientation) {
        mapped.orientation = msgValue;
      } else if (pathValue === "material_key" && !mapped.material_key) {
        mapped.material_key = msgValue;
      } else if (pathValue.startsWith("finishing_keys") && !mapped.finishing_keys) {
        mapped.finishing_keys = msgValue;
      } else if (pathValue === "quantity" && !mapped.quantity) {
        mapped.quantity = msgValue;
      }
    }
  }

  mapped.general = err.message;
  return mapped;
}
