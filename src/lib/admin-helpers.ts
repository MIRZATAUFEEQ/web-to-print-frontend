import { z } from "zod";
import type { BadgeTone } from "@/components/ui/badge";
import type {
  AdminOrderSummary,
  CreateDivisionPayload,
  CreateProductPayload,
  CreateTemplatePayload,
  ProductionFileType,
} from "@/types/admin";
import {
  ORDER_STAGES,
  PLACEHOLDER_ALIGNMENTS,
  PLACEHOLDER_FIELD_TYPES,
  PRICING_FORMULA_TYPES,
  PRODUCT_ORIENTATIONS,
  type OrderStage,
} from "@/types/domain";

const SNAKE_CASE_REGEX = /^[a-z0-9_]+$/;
const KEBAB_CASE_REGEX = /^[a-z0-9-]+$/;
const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

/**
 * Resolves the immediate valid next pipeline stage from `quote -> order -> artwork -> proof -> production -> completed`.
 */
export function getNextPipelineStage(currentStage: OrderStage): OrderStage | null {
  const index = ORDER_STAGES.indexOf(currentStage);
  if (index < 0 || index >= ORDER_STAGES.length - 1) {
    return null;
  }
  return ORDER_STAGES[index + 1] ?? null;
}

/**
 * Computes consistent Ready-for-Production badge copy and tone matching backend approval rules
 * (`payment_status === 'paid' && latest_proof.status === 'approved'`).
 */
export function getReadyForProductionBadge(
  order: Pick<
    AdminOrderSummary,
    "ready_for_production" | "payment_status" | "latest_proof_status" | "blocking_reason"
  >
): { label: string; tone: BadgeTone; detail: string } {
  if (order.ready_for_production) {
    return {
      label: "Ready for Production",
      tone: "success",
      detail: "Payment verified and latest proof approved. Print files unlocked.",
    };
  }

  if (order.payment_status !== "paid") {
    return {
      label: "Awaiting Payment",
      tone: order.payment_status === "failed" ? "error" : "warning",
      detail:
        order.blocking_reason ??
        `Payment status is '${order.payment_status}'. Captured payment required before production.`,
    };
  }

  if (order.latest_proof_status === "changes_requested") {
    return {
      label: "Changes Requested",
      tone: "warning",
      detail:
        order.blocking_reason ??
        "Customer requested proof revisions; awaiting updated proof & approval.",
    };
  }

  return {
    label: "Awaiting Proof Approval",
    tone: "warning",
    detail:
      order.blocking_reason ??
      "Production files stay locked until the latest active proof is explicitly approved.",
  };
}

/**
 * Determines whether the admin can advance an order to `nextStage` cleanly from the UI,
 * explaining server gate blocks (`PROOF_NOT_APPROVED`, `PAYMENT_REQUIRED`, `PRINT_FILES_REQUIRED`).
 */
export function evaluateAdminStageAdvanceEligibility(params: {
  currentStage: OrderStage;
  paymentStatus: AdminOrderSummary["payment_status"];
  readyForProduction: boolean;
  productionFileCount: number;
  isArchived: boolean;
}): {
  nextStage: OrderStage | null;
  canAdvance: boolean;
  reason: string | null;
} {
  if (params.isArchived) {
    return {
      nextStage: null,
      canAdvance: false,
      reason: "Order is archived. Unarchive before modifying pipeline state.",
    };
  }

  const nextStage = getNextPipelineStage(params.currentStage);
  if (!nextStage) {
    return {
      nextStage: null,
      canAdvance: false,
      reason: "Order has reached the final 'completed' pipeline stage.",
    };
  }

  if (params.paymentStatus !== "paid") {
    return {
      nextStage,
      canAdvance: false,
      reason: `Payment status is '${params.paymentStatus}'. Verified payment is required before advancing.`,
    };
  }

  if (
    (nextStage === "production" || nextStage === "completed") &&
    !params.readyForProduction
  ) {
    return {
      nextStage,
      canAdvance: false,
      reason: "Proof approval gate locked: latest proof must be approved before entering production.",
    };
  }

  if (nextStage === "completed" && params.productionFileCount === 0) {
    return {
      nextStage,
      canAdvance: false,
      reason: "Generate server-side print files before marking this order Completed.",
    };
  }

  return {
    nextStage,
    canAdvance: true,
    reason: null,
  };
}

export function formatProductionFileTypeLabel(fileType: ProductionFileType): string {
  switch (fileType) {
    case "pdf":
      return "Print PDF";
    case "png":
      return "Raster PNG";
    case "csv_batch_zip":
      return "CSV Batch ZIP";
  }
}

export function formatUtcTimestamp(iso: string | null | undefined): string {
  if (!iso) {
    return "—";
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toISOString().replace("T", " ").slice(0, 16) + " UTC";
}

const divisionSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2, "Division slug must be at least 2 characters.")
    .max(64)
    .regex(SNAKE_CASE_REGEX, "Slug must use lowercase letters, digits, or underscores."),
  name: z.string().trim().min(2, "Division name is required.").max(120),
  tagline: z.string().trim().max(240).optional(),
  description: z.string().trim().max(2000).optional(),
  default_dpi: z.number().int().min(72, "DPI must be >= 72.").max(2400),
  default_bleed_mm: z.number().finite().min(0, "Bleed must be >= 0.").max(50),
  default_safe_margin_mm: z
    .number()
    .finite()
    .min(0, "Safe margin must be >= 0.")
    .max(50),
  supports_csv_merge: z.boolean(),
  sort_order: z.number().int().min(0).max(10000),
  is_active: z.boolean(),
});

export function validateAdminDivisionInput(
  input: CreateDivisionPayload
): { ok: true; data: CreateDivisionPayload } | { ok: false; error: string } {
  const parsed = divisionSchema.safeParse({
    ...input,
    tagline: input.tagline ?? undefined,
    description: input.description ?? undefined,
    supports_csv_merge: input.supports_csv_merge ?? false,
    sort_order: input.sort_order ?? 10,
    is_active: input.is_active ?? true,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid division specification.",
    };
  }

  return {
    ok: true,
    data: {
      slug: parsed.data.slug,
      name: parsed.data.name,
      tagline: parsed.data.tagline && parsed.data.tagline.length > 0 ? parsed.data.tagline : null,
      description:
        parsed.data.description && parsed.data.description.length > 0
          ? parsed.data.description
          : null,
      default_dpi: parsed.data.default_dpi,
      default_bleed_mm: parsed.data.default_bleed_mm,
      default_safe_margin_mm: parsed.data.default_safe_margin_mm,
      supports_csv_merge: parsed.data.supports_csv_merge,
      sort_order: parsed.data.sort_order,
      is_active: parsed.data.is_active,
    },
  };
}

const productSchema = z
  .object({
    division_slug: z
      .string()
      .trim()
      .min(2)
      .regex(SNAKE_CASE_REGEX, "Select a valid division."),
    slug: z
      .string()
      .trim()
      .min(2, "Product slug must be at least 2 characters.")
      .max(120)
      .regex(KEBAB_CASE_REGEX, "Product slug must be lowercase kebab-case."),
    name: z.string().trim().min(2, "Product name is required.").max(160),
    summary: z.string().trim().max(2000).optional(),
    pricing_formula_type: z.enum(PRICING_FORMULA_TYPES),
    min_width_mm: z.number().finite().positive("Min width must be > 0."),
    max_width_mm: z.number().finite().positive("Max width must be > 0."),
    min_height_mm: z.number().finite().positive("Min height must be > 0."),
    max_height_mm: z.number().finite().positive("Max height must be > 0."),
    default_width_mm: z.number().finite().positive("Default width must be > 0."),
    default_height_mm: z.number().finite().positive("Default height must be > 0."),
    allowed_orientations: z
      .array(z.enum(PRODUCT_ORIENTATIONS))
      .min(1, "Select at least one allowed orientation."),
    materials: z
      .array(
        z.object({
          key: z
            .string()
            .trim()
            .min(1)
            .regex(SNAKE_CASE_REGEX, "Material key must be snake_case."),
          label: z.string().trim().min(1, "Material label is required.").max(120),
          multiplier: z.number().finite().positive("Material multiplier must be > 0."),
          rate_per_100cm2: z.number().finite().min(0, "Material rate must be >= 0."),
        })
      )
      .min(1, "Add at least one material option."),
    base_setup_fee: z.number().finite().min(0, "Setup fee must be >= 0."),
    base_unit_rate: z.number().finite().min(0, "Base unit rate must be >= 0."),
    xero_account_code: z.string().trim().min(1, "Xero account code is required.").max(32),
    xero_tax_type: z.string().trim().min(1, "Xero tax type is required.").max(32),
  })
  .superRefine((val, ctx) => {
    if (val.max_width_mm < val.min_width_mm) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Max width must be greater than or equal to min width.",
      });
    }
    if (val.max_height_mm < val.min_height_mm) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Max height must be greater than or equal to min height.",
      });
    }
    if (
      val.default_width_mm < val.min_width_mm ||
      val.default_width_mm > val.max_width_mm
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Default width must stay within [min_width_mm, max_width_mm].",
      });
    }
    if (
      val.default_height_mm < val.min_height_mm ||
      val.default_height_mm > val.max_height_mm
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Default height must stay within [min_height_mm, max_height_mm].",
      });
    }
  });

export function validateAdminProductInput(
  input: CreateProductPayload
): { ok: true; data: CreateProductPayload } | { ok: false; error: string } {
  const parsed = productSchema.safeParse({
    division_slug: input.division_slug ?? "",
    slug: input.slug,
    name: input.name,
    summary: input.summary ?? undefined,
    pricing_formula_type: input.pricing_formula_type,
    min_width_mm: input.min_width_mm,
    max_width_mm: input.max_width_mm,
    min_height_mm: input.min_height_mm,
    max_height_mm: input.max_height_mm,
    default_width_mm: input.default_width_mm,
    default_height_mm: input.default_height_mm,
    allowed_orientations: input.allowed_orientations,
    materials: input.materials,
    base_setup_fee: input.base_setup_fee,
    base_unit_rate: input.base_unit_rate,
    xero_account_code: input.xero_account_code ?? "200",
    xero_tax_type: input.xero_tax_type ?? "OUTPUT2",
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid product parameters.",
    };
  }

  return {
    ok: true,
    data: {
      ...input,
      ...parsed.data,
      summary:
        parsed.data.summary && parsed.data.summary.length > 0
          ? parsed.data.summary
          : null,
    },
  };
}

const templateSchema = z.object({
  product_slug: z
    .string()
    .trim()
    .min(2, "Select a product.")
    .regex(KEBAB_CASE_REGEX, "Invalid product slug."),
  name: z.string().trim().min(2, "Template name is required.").max(160),
  placeholders: z
    .array(
      z
        .object({
          key: z
            .string()
            .trim()
            .min(1)
            .regex(SNAKE_CASE_REGEX, "Placeholder key must be snake_case."),
          label: z.string().trim().min(1, "Placeholder label is required.").max(120),
          field_type: z.enum(PLACEHOLDER_FIELD_TYPES),
          x_mm: z.number().finite().min(0),
          y_mm: z.number().finite().min(0),
          width_mm: z.number().finite().positive("Placeholder width must be > 0."),
          height_mm: z.number().finite().positive("Placeholder height must be > 0."),
          rotation_deg: z.number().finite().min(-360).max(360).optional(),
          shrink_to_fit: z.boolean().optional(),
          min_font_size_pt: z.number().finite().positive("Min font size must be > 0."),
          max_font_size_pt: z.number().finite().positive("Max font size must be > 0."),
          tracking_min_em: z.number().finite().min(-0.5).max(1).optional(),
          tracking_max_em: z.number().finite().min(-0.5).max(2).optional(),
          max_lines: z.number().int().min(1).max(50).optional(),
          align: z.enum(PLACEHOLDER_ALIGNMENTS).optional(),
          font_family: z.string().trim().min(1).max(80).optional(),
          default_color: z
            .string()
            .trim()
            .regex(HEX_COLOR_REGEX, "Color must be a 6-digit hex code.")
            .optional(),
          required: z.boolean().optional(),
        })
        .superRefine((ph, ctx) => {
          if (ph.max_font_size_pt < ph.min_font_size_pt) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: "max_font_size_pt must be >= min_font_size_pt.",
            });
          }
        })
    )
    .min(1, "At least one placeholder fitting rule is required."),
});

export function validateAdminTemplateInput(
  input: CreateTemplatePayload
): { ok: true; data: CreateTemplatePayload } | { ok: false; error: string } {
  const parsed = templateSchema.safeParse({
    product_slug: input.product_slug ?? "",
    name: input.name,
    placeholders: input.placeholders,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid template configuration.",
    };
  }

  return {
    ok: true,
    data: {
      ...input,
      product_slug: parsed.data.product_slug,
      name: parsed.data.name,
      placeholders: parsed.data.placeholders,
    },
  };
}
