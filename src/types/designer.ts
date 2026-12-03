import type { DesignerDocument, ProductOrientation } from "./domain";

export type ArtworkFormat = "pdf" | "svg" | "ai" | "png";

export type DesignerWorkflowMode = "design" | "upload";

export interface SavedDesignConfiguration {
  width_mm: number;
  height_mm: number;
  orientation: ProductOrientation;
  material_key: string;
  finishing_keys: string[];
  quantity: number;
}

export interface FitPlaceholderInput {
  text: string;
  width_mm: number;
  height_mm: number;
  font_family: string;
  shrink_to_fit: boolean;
  min_font_size_pt: number;
  max_font_size_pt: number;
  tracking_min_em: number;
  tracking_max_em: number;
  max_lines: number;
  preferred_font_size_pt?: number | undefined;
  preferred_tracking_em?: number | undefined;
}

export interface FitPlaceholderResult {
  fits: boolean;
  resolved_font_size_pt: number;
  resolved_tracking_em: number;
  lines: string[];
  measured_width_mm: number;
  measured_height_mm: number;
  overflow_reason?: string | undefined;
}

export interface RotatedBoundingBoxMm {
  min_x_mm: number;
  max_x_mm: number;
  min_y_mm: number;
  max_y_mm: number;
}

export interface PrintableSafeBoundsMm {
  safe_left_mm: number;
  safe_top_mm: number;
  safe_right_mm: number;
  safe_bottom_mm: number;
}

export interface UploadedArtworkResult {
  storage_path: string;
  file_name: string;
  format: ArtworkFormat;
  mime_type: string;
  size_bytes: number;
  sanitized: boolean;
  signed_url: string | null;
  dimensions_px?: {
    width: number;
    height: number;
  } | undefined;
}

export interface ProofPreviewRequest {
  product_id: string;
  template_id?: string | null | undefined;
  configuration: SavedDesignConfiguration;
  design_json: DesignerDocument;
  uploaded_artwork_path?: string | null | undefined;
  include_png?: boolean | undefined;
}

export interface ProofPreviewResult {
  preview_svg: string;
  preview_png_data_url?: string | undefined;
  format: "svg" | "svg+png";
  trim_mm: {
    width: number;
    height: number;
  };
  bleed_mm: number;
  safe_margin_mm: number;
  safe_bounds_mm: PrintableSafeBoundsMm;
  fitted_placeholders: Record<string, FitPlaceholderResult>;
  uploaded_artwork_signed_url: string | null;
}

export interface CreateSavedDesignRequest {
  product_id: string;
  template_id?: string | null | undefined;
  name: string;
  configuration: SavedDesignConfiguration;
  design_json: DesignerDocument;
  uploaded_artwork_path?: string | null | undefined;
}

export interface UpdateSavedDesignRequest {
  template_id?: string | null | undefined;
  name?: string | undefined;
  configuration?: SavedDesignConfiguration | undefined;
  design_json?: DesignerDocument | undefined;
  uploaded_artwork_path?: string | null | undefined;
}

export interface SavedDesignView {
  id: string;
  customer_id: string;
  organization_id: string | null;
  product_id: string;
  template_id: string | null;
  name: string;
  configuration: SavedDesignConfiguration;
  design_json: DesignerDocument;
  uploaded_artwork_path: string | null;
  uploaded_artwork_signed_url: string | null;
  preview_image_path: string | null;
  preview_image_signed_url: string | null;
  created_at: string;
  updated_at: string;
}
