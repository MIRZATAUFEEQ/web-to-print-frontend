import type {
  PlaceholderRule,
  PricingFormulaType,
  ProductOrientation,
} from "./domain";

/** Material specification entry returned by catalog endpoints. */
export interface CatalogMaterialOption {
  key: string;
  label: string;
  multiplier: number;
  rate_per_100cm2: number;
  thickness_mm?: number | undefined;
}

/** Finishing add-on option returned by catalog endpoints. */
export interface CatalogFinishingOption {
  key: string;
  label: string;
  unit_add: number;
  setup_add: number;
}

/** Automatic quantity volume discount tier. */
export interface CatalogPricingTier {
  id: string;
  min_qty: number;
  max_qty: number | null;
  discount_percent: number;
}

/** Active print division summary returned by `GET /api/v1/divisions`. */
export interface CatalogDivision {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  description: string | null;
  default_dpi: number;
  default_bleed_mm: number;
  default_safe_margin_mm: number;
  supports_csv_merge: boolean;
  sort_order: number;
  is_active: boolean;
  product_count: number;
}

/** Embedded division specification inside product payloads. */
export interface CatalogProductDivisionSummary {
  id: string;
  slug: string;
  name: string;
  default_dpi: number;
  default_bleed_mm: number;
  default_safe_margin_mm: number;
  supports_csv_merge: boolean;
}

/** Parameter-driven, SKU-less product summary returned by `GET /api/v1/products`. */
export interface CatalogProductSummary {
  id: string;
  division_id: string;
  division: CatalogProductDivisionSummary;
  slug: string;
  name: string;
  summary: string | null;
  pricing_formula_type: PricingFormulaType;
  min_width_mm: number;
  max_width_mm: number;
  min_height_mm: number;
  max_height_mm: number;
  default_width_mm: number;
  default_height_mm: number;
  allowed_orientations: ProductOrientation[];
  materials: CatalogMaterialOption[];
  finishing_options: CatalogFinishingOption[];
  base_setup_fee: number;
  base_unit_rate: number;
  pricing_tiers: CatalogPricingTier[];
  is_active: boolean;
}

/** Canvas metadata attached to a template group. */
export interface TemplateCanvasConfig {
  bleed_mm?: number | undefined;
  safe_margin_mm?: number | undefined;
  dpi?: number | undefined;
  background_color?: string | undefined;
  [key: string]: unknown;
}

/** Design template with nested placeholder fitting constraints. */
export interface CatalogProductTemplate {
  id: string;
  product_id: string;
  name: string;
  preview_image_url: string | null;
  canvas_config: TemplateCanvasConfig;
  is_active: boolean;
  placeholders: PlaceholderRule[];
}

/** Full product configuration detail returned by `GET /api/v1/products/:slug`. */
export interface CatalogProductDetail extends CatalogProductSummary {
  templates: CatalogProductTemplate[];
}

/** Live work gallery showcase entry returned by `GET /api/v1/gallery`. */
export interface CatalogGalleryItem {
  id: string;
  division_id: string;
  division_slug: string;
  division_name: string;
  title: string;
  spec_caption: string;
  image_url: string;
  sort_order: number;
}

export interface ListDivisionsResponse {
  items: CatalogDivision[];
  total: number;
}

export interface ListProductsResponse {
  items: CatalogProductSummary[];
  total: number;
}

export interface GetProductDetailResponse {
  product: CatalogProductDetail;
}

export interface ListGalleryResponse {
  items: CatalogGalleryItem[];
  total: number;
}
