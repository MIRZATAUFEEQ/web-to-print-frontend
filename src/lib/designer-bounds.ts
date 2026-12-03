import type {
  DesignerDocument,
  DesignerElement,
  PlaceholderRule,
} from "@/types/domain";
import type {
  FitPlaceholderResult,
  PrintableSafeBoundsMm,
  RotatedBoundingBoxMm,
} from "@/types/designer";
import { fitPlaceholderText } from "./designer-fitting";

export interface BoundsViolation {
  element_id: string | null;
  code:
    | "INVALID_CANVAS_BOUNDS"
    | "DIMENSION_MISMATCH"
    | "OUT_OF_SAFE_AREA"
    | "MISSING_REQUIRED_PLACEHOLDER"
    | "PLACEHOLDER_TEXT_OVERFLOW";
  path: string;
  message: string;
}

export interface ValidateDesignerDocumentResult {
  valid: boolean;
  safe_bounds_mm: PrintableSafeBoundsMm;
  violations: BoundsViolation[];
  fitted_placeholders: Record<string, FitPlaceholderResult>;
}

const BOUNDS_TOLERANCE_MM = 0.05;
const MIN_ELEMENT_SIDE_MM = 4;

function roundMm(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Computes axis-aligned bounding box of a rectangle rotated around its center.
 * Mirrors `web-to-print-api/src/modules/designer/bounds-validator.ts`.
 */
export function computeRotatedElementBounds(
  element: Pick<
    DesignerElement,
    "x_mm" | "y_mm" | "width_mm" | "height_mm" | "rotation_deg"
  >
): RotatedBoundingBoxMm {
  const cx = element.x_mm + element.width_mm / 2;
  const cy = element.y_mm + element.height_mm / 2;
  const angleRad = (element.rotation_deg * Math.PI) / 180;
  const cos = Math.abs(Math.cos(angleRad));
  const sin = Math.abs(Math.sin(angleRad));

  const halfWidth = (element.width_mm / 2) * cos + (element.height_mm / 2) * sin;
  const halfHeight = (element.width_mm / 2) * sin + (element.height_mm / 2) * cos;

  return {
    min_x_mm: roundMm(cx - halfWidth),
    max_x_mm: roundMm(cx + halfWidth),
    min_y_mm: roundMm(cy - halfHeight),
    max_y_mm: roundMm(cy + halfHeight),
  };
}

/**
 * Computes printable safe zone coordinates inside `[safe_margin_mm, width_mm - safe_margin_mm]`.
 */
export function getSafeAreaBounds(
  doc: Pick<DesignerDocument, "width_mm" | "height_mm" | "safe_margin_mm">
): PrintableSafeBoundsMm {
  return {
    safe_left_mm: roundMm(doc.safe_margin_mm),
    safe_top_mm: roundMm(doc.safe_margin_mm),
    safe_right_mm: roundMm(doc.width_mm - doc.safe_margin_mm),
    safe_bottom_mm: roundMm(doc.height_mm - doc.safe_margin_mm),
  };
}

/**
 * Clamps any move, resize, or rotation strictly inside the printable safe zone so
 * unprintable artwork cannot be placed in the browser designer.
 */
export function clampElementInsideSafeBounds(
  element: DesignerElement,
  doc: Pick<DesignerDocument, "width_mm" | "height_mm" | "safe_margin_mm">
): { element: DesignerElement; clamped: boolean } {
  const safe = getSafeAreaBounds(doc);
  const safeWidth = Math.max(MIN_ELEMENT_SIDE_MM, safe.safe_right_mm - safe.safe_left_mm);
  const safeHeight = Math.max(MIN_ELEMENT_SIDE_MM, safe.safe_bottom_mm - safe.safe_top_mm);

  const angleRad = (element.rotation_deg * Math.PI) / 180;
  const cos = Math.abs(Math.cos(angleRad));
  const sin = Math.abs(Math.sin(angleRad));

  let widthMm = Math.max(MIN_ELEMENT_SIDE_MM, roundMm(element.width_mm));
  let heightMm = Math.max(MIN_ELEMENT_SIDE_MM, roundMm(element.height_mm));
  let rotationDeg = roundMm(element.rotation_deg);

  // If rotation causes the box extents to exceed total safe width/height, shrink proportionally.
  let rotatedW = widthMm * cos + heightMm * sin;
  let rotatedH = widthMm * sin + heightMm * cos;

  if (rotatedW > safeWidth || rotatedH > safeHeight) {
    const scaleX = rotatedW > 0 ? safeWidth / rotatedW : 1;
    const scaleY = rotatedH > 0 ? safeHeight / rotatedH : 1;
    const scale = Math.min(scaleX, scaleY);

    const nextW = roundMm(widthMm * scale);
    const nextH = roundMm(heightMm * scale);

    if (nextW >= MIN_ELEMENT_SIDE_MM && nextH >= MIN_ELEMENT_SIDE_MM) {
      widthMm = nextW;
      heightMm = nextH;
    } else {
      // Fallback: snap angle cleanly to 0 deg and clamp directly to safe zone bounds.
      rotationDeg = 0;
      widthMm = Math.min(widthMm, roundMm(safeWidth));
      heightMm = Math.min(heightMm, roundMm(safeHeight));
    }

    const recalcAngle = (rotationDeg * Math.PI) / 180;
    rotatedW =
      widthMm * Math.abs(Math.cos(recalcAngle)) +
      heightMm * Math.abs(Math.sin(recalcAngle));
    rotatedH =
      widthMm * Math.abs(Math.sin(recalcAngle)) +
      heightMm * Math.abs(Math.cos(recalcAngle));
  }

  const halfW = rotatedW / 2;
  const halfH = rotatedH / 2;
  const currentCenterX = element.x_mm + element.width_mm / 2;
  const currentCenterY = element.y_mm + element.height_mm / 2;

  const minCenterX = safe.safe_left_mm + halfW;
  const maxCenterX = safe.safe_right_mm - halfW;
  const minCenterY = safe.safe_top_mm + halfH;
  const maxCenterY = safe.safe_bottom_mm - halfH;

  const clampedCenterX =
    minCenterX <= maxCenterX
      ? Math.min(Math.max(currentCenterX, minCenterX), maxCenterX)
      : (safe.safe_left_mm + safe.safe_right_mm) / 2;
  const clampedCenterY =
    minCenterY <= maxCenterY
      ? Math.min(Math.max(currentCenterY, minCenterY), maxCenterY)
      : (safe.safe_top_mm + safe.safe_bottom_mm) / 2;

  const nextX = roundMm(clampedCenterX - widthMm / 2);
  const nextY = roundMm(clampedCenterY - heightMm / 2);

  const clamped =
    Math.abs(nextX - element.x_mm) > 0.01 ||
    Math.abs(nextY - element.y_mm) > 0.01 ||
    Math.abs(widthMm - element.width_mm) > 0.01 ||
    Math.abs(heightMm - element.height_mm) > 0.01 ||
    Math.abs(rotationDeg - element.rotation_deg) > 0.01;

  return {
    element: {
      ...element,
      x_mm: nextX,
      y_mm: nextY,
      width_mm: widthMm,
      height_mm: heightMm,
      rotation_deg: rotationDeg,
    },
    clamped,
  };
}

/**
 * Validates printable safe area bounds, required placeholders, and deterministic text fit
 * identically to `web-to-print-api/src/modules/designer/bounds-validator.ts`.
 */
export function validateDesignerDocumentBounds(input: {
  document: DesignerDocument;
  placeholders?: readonly PlaceholderRule[] | undefined;
}): ValidateDesignerDocumentResult {
  const { document } = input;
  const safeBounds = getSafeAreaBounds(document);
  const violations: BoundsViolation[] = [];
  const fittedPlaceholders: Record<string, FitPlaceholderResult> = {};

  if (
    document.width_mm <= 0 ||
    document.height_mm <= 0 ||
    safeBounds.safe_right_mm <= safeBounds.safe_left_mm ||
    safeBounds.safe_bottom_mm <= safeBounds.safe_top_mm
  ) {
    violations.push({
      element_id: null,
      code: "INVALID_CANVAS_BOUNDS",
      path: "design_json",
      message: "Canvas safe margins do not form a valid printable zone",
    });
  }

  const placeholderByKey = new Map<string, PlaceholderRule>();
  for (const rule of input.placeholders ?? []) {
    placeholderByKey.set(rule.key, rule);
  }

  const presentPlaceholderKeys = new Set<string>();

  document.elements.forEach((element, index) => {
    const rotated = computeRotatedElementBounds(element);
    if (
      rotated.min_x_mm < safeBounds.safe_left_mm - BOUNDS_TOLERANCE_MM ||
      rotated.min_y_mm < safeBounds.safe_top_mm - BOUNDS_TOLERANCE_MM ||
      rotated.max_x_mm > safeBounds.safe_right_mm + BOUNDS_TOLERANCE_MM ||
      rotated.max_y_mm > safeBounds.safe_bottom_mm + BOUNDS_TOLERANCE_MM
    ) {
      violations.push({
        element_id: element.id,
        code: "OUT_OF_SAFE_AREA",
        path: `design_json.elements.${index}`,
        message: `Element '${element.id}' falls outside the ${document.safe_margin_mm}mm safe zone`,
      });
    }

    const rule = element.placeholder_key
      ? placeholderByKey.get(element.placeholder_key)
      : undefined;

    if (element.placeholder_key) {
      const hasContent =
        element.type === "logo"
          ? Boolean(element.asset_path?.trim())
          : Boolean(element.text?.trim());
      if (hasContent) {
        presentPlaceholderKeys.add(element.placeholder_key);
      }
    }

    if (element.type === "text" || element.type === "variable_text") {
      const fit = fitPlaceholderText({
        text: element.text ?? "",
        width_mm: element.width_mm,
        height_mm: element.height_mm,
        font_family: element.font_family ?? rule?.font_family ?? "Inter",
        shrink_to_fit: rule?.shrink_to_fit ?? true,
        min_font_size_pt: rule?.min_font_size_pt ?? Math.min(6, element.font_size_pt ?? 12),
        max_font_size_pt:
          rule?.max_font_size_pt ?? Math.max(6, element.font_size_pt ?? 24),
        tracking_min_em: rule?.tracking_min_em ?? -0.05,
        tracking_max_em: rule?.tracking_max_em ?? 0.25,
        max_lines: rule?.max_lines ?? 6,
        preferred_font_size_pt: element.font_size_pt,
        preferred_tracking_em: element.tracking_em,
      });

      const key = element.placeholder_key ?? element.id;
      fittedPlaceholders[key] = fit;

      if (!fit.fits) {
        violations.push({
          element_id: element.id,
          code: "PLACEHOLDER_TEXT_OVERFLOW",
          path: `design_json.elements.${index}.text`,
          message:
            fit.overflow_reason ??
            `Text in '${element.id}' overflows placeholder bounds`,
        });
      }
    }
  });

  for (const rule of input.placeholders ?? []) {
    if (rule.required && !presentPlaceholderKeys.has(rule.key)) {
      violations.push({
        element_id: null,
        code: "MISSING_REQUIRED_PLACEHOLDER",
        path: "design_json.elements",
        message: `Required placeholder '${rule.label}' (${rule.key}) cannot be empty`,
      });
    }
  }

  return {
    valid: violations.length === 0,
    safe_bounds_mm: safeBounds,
    violations,
    fitted_placeholders: fittedPlaceholders,
  };
}
