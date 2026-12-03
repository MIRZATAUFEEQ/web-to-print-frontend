import type {
  AppliedDiscountTier,
  PricingBreakdown,
  PricingFormulaType,
  PricingRequest,
  ProductOrientation,
} from "./domain";

export type {
  AppliedDiscountTier,
  PricingBreakdown,
  PricingFormulaType,
  PricingRequest,
  ProductOrientation,
};

/** Hint from backend indicating units needed to unlock the next volume discount tier. */
export interface NextDiscountTierHint {
  min_qty: number;
  max_qty: number | null;
  discount_percent: number;
  units_needed: number;
}

/** Product summary context returned with authoritative pricing calculation responses. */
export interface PricingProductMetadata {
  id: string;
  slug: string;
  name: string;
  division_slug: string;
  pricing_formula_type: PricingFormulaType;
}

/** Response envelope returned by `POST /api/v1/pricing/calculate`. */
export interface PricingCalculationResult {
  pricing: PricingBreakdown;
  product: PricingProductMetadata;
  next_tier: NextDiscountTierHint | null;
}

export type ConfiguratorArtworkMode = "design" | "upload";

/** Serializable configurator state preserved across auth redirect into `/designer`. */
export interface PendingConfiguratorState {
  productSlug: string;
  divisionSlug: string;
  widthMm: number;
  heightMm: number;
  orientation: ProductOrientation;
  materialKey: string;
  finishingKeys: string[];
  quantity: number;
  mode: ConfiguratorArtworkMode;
  updatedAt: string;
}
