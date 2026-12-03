import type {
  DesignerDocument,
  DesignerElement,
  PlaceholderRule,
} from "@/types/domain";
import type {
  CatalogProductDetail,
  CatalogProductTemplate,
} from "@/types/catalog";
import type { SavedDesignConfiguration } from "@/types/designer";
import { clampElementInsideSafeBounds } from "./designer-bounds";

export const MAX_ARTWORK_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB

export const ALLOWED_ARTWORK_EXTENSIONS = [".pdf", ".svg", ".ai", ".png"] as const;

export const ALLOWED_LOGO_EXTENSIONS = [".png", ".svg"] as const;

export const DESIGNER_COLOR_SWATCHES = [
  "#141413",
  "#FFFFFF",
  "#E84A27",
  "#0F172A",
  "#1E40AF",
  "#047857",
  "#B45309",
  "#57554F",
] as const;

export const PENDING_CHECKOUT_STORAGE_KEY = "dh_pending_checkout";

function roundMm(value: number): number {
  return Math.round(value * 100) / 100;
}

function defaultPlaceholderText(rule: PlaceholderRule): string {
  const key = rule.key.toLowerCase();
  if (key.includes("number") || key.includes("bib") || key.includes("plate_no")) {
    return "1042";
  }
  if (key.includes("name") || key.includes("athlete") || key.includes("rider")) {
    return "A. HENDERSON";
  }
  if (key.includes("event") || key.includes("club") || key.includes("title")) {
    return "DIGITAL HEROES SERIES";
  }
  if (key.includes("date") || key.includes("year")) {
    return "2026";
  }
  return rule.label.toUpperCase();
}

/**
 * Creates an initial `DesignerDocument` hydrated from the selected product + template
 * while scaling and clamping template placeholders inside configured dimensions & safe margins.
 */
export function buildInitialDocumentFromTemplate(params: {
  product: CatalogProductDetail;
  template: CatalogProductTemplate | null;
  width_mm: number;
  height_mm: number;
}): DesignerDocument {
  const { product, template, width_mm, height_mm } = params;
  const bleed_mm = product.division.default_bleed_mm;
  const safe_margin_mm = product.division.default_safe_margin_mm;

  const baseDoc: DesignerDocument = {
    version: 1,
    product_id: product.id,
    template_id: template ? template.id : null,
    width_mm,
    height_mm,
    bleed_mm,
    safe_margin_mm,
    elements: [],
  };

  if (!template || template.placeholders.length === 0) {
    const starter: DesignerElement = {
      id: "el-headline",
      type: "text",
      x_mm: safe_margin_mm + 4,
      y_mm: safe_margin_mm + 4,
      width_mm: Math.max(12, roundMm(width_mm - safe_margin_mm * 2 - 8)),
      height_mm: Math.max(10, roundMm(Math.min(26, height_mm * 0.3))),
      rotation_deg: 0,
      text: product.name.toUpperCase(),
      font_family: "Barlow Condensed",
      font_size_pt: 20,
      tracking_em: 0,
      color: "#141413",
      align: "center",
    };

    return {
      ...baseDoc,
      elements: [clampElementInsideSafeBounds(starter, baseDoc).element],
    };
  }

  const scaleX =
    product.default_width_mm > 0 ? width_mm / product.default_width_mm : 1;
  const scaleY =
    product.default_height_mm > 0 ? height_mm / product.default_height_mm : 1;

  const elements: DesignerElement[] = template.placeholders.map((rule) => {
    const scaled: DesignerElement = {
      id: `el-${rule.key}`,
      type: rule.field_type,
      placeholder_key: rule.key,
      x_mm: roundMm(rule.x_mm * scaleX),
      y_mm: roundMm(rule.y_mm * scaleY),
      width_mm: Math.max(6, roundMm(rule.width_mm * scaleX)),
      height_mm: Math.max(6, roundMm(rule.height_mm * scaleY)),
      rotation_deg: rule.rotation_deg,
      font_family: rule.font_family,
      font_size_pt: rule.max_font_size_pt,
      tracking_em: 0,
      color: rule.default_color,
      align: rule.align,
      ...(rule.field_type === "logo"
        ? {}
        : { text: defaultPlaceholderText(rule) }),
    };

    return clampElementInsideSafeBounds(scaled, baseDoc).element;
  });

  return {
    ...baseDoc,
    elements,
  };
}

/**
 * Formats byte count into compact human-readable MB/KB label.
 */
export function formatBytesCompact(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Validates artwork file extension & 50 MB size before issuing an upload request.
 */
export function prevalidateArtworkFile(
  file: Pick<File, "name" | "size">,
  allowedExtensions: readonly string[] = ALLOWED_ARTWORK_EXTENSIONS
): { ok: true; ext: string } | { ok: false; message: string } {
  if (file.size <= 0) {
    return { ok: false, message: "Selected file is empty (0 bytes)." };
  }
  if (file.size > MAX_ARTWORK_UPLOAD_BYTES) {
    return {
      ok: false,
      message: `File (${formatBytesCompact(file.size)}) exceeds the 50 MB upload cap.`,
    };
  }
  const dotIdx = file.name.lastIndexOf(".");
  const ext = dotIdx >= 0 ? file.name.slice(dotIdx).toLowerCase() : "";
  if (!allowedExtensions.includes(ext)) {
    return {
      ok: false,
      message: `Unsupported extension '${ext || "none"}'. Allowed formats: ${allowedExtensions.join(", ").toUpperCase()}.`,
    };
  }
  return { ok: true, ext };
}

/**
 * Persists saved design checkout selection into `sessionStorage` for seamless Phase 5 handoff.
 */
export function savePendingCheckoutSelection(payload: {
  design_id: string;
  product_id: string;
  product_slug: string;
  configuration: SavedDesignConfiguration;
  uploaded_artwork_path: string | null;
}): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.sessionStorage.setItem(
      PENDING_CHECKOUT_STORAGE_KEY,
      JSON.stringify(payload)
    );
  } catch {
    // Ignore private mode / storage quota restrictions.
  }
}
