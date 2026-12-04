import { z } from "zod";
import type { BadgeTone } from "@/components/ui/badge";
import type { UpdateMeInput } from "@/types/auth";
import {
  ORDER_STAGES,
  type DivisionSlug,
  type OrderStage,
  type PaymentStatus,
} from "@/types/domain";

export interface PipelineStepMeta {
  stage: OrderStage;
  label: string;
  shortLabel: string;
}

export const ORDER_PIPELINE_STEPS: readonly PipelineStepMeta[] = [
  { stage: "quote", label: "Quote", shortLabel: "Quote" },
  { stage: "order", label: "Order", shortLabel: "Order" },
  { stage: "artwork", label: "Artwork", shortLabel: "Art" },
  { stage: "proof", label: "Proof", shortLabel: "Proof" },
  { stage: "production", label: "Production", shortLabel: "Prod" },
  { stage: "completed", label: "Completed", shortLabel: "Done" },
];

const DIVISION_LABELS: Record<DivisionSlug, string> = {
  labels_stickers: "Labels & Stickers",
  race_event_numbers: "Race & Event Numbers",
  mtb_boards: "MTB Boards",
  stamps: "Stamps",
  trophies: "Trophies",
  laser_cut_work: "Laser-Cut Work",
};

export function formatDivisionLabel(slug: string | null | undefined): string {
  if (!slug) {
    return "Custom Print";
  }
  if (slug in DIVISION_LABELS) {
    return DIVISION_LABELS[slug as DivisionSlug];
  }
  return slug
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function getOrderStageIndex(stage: OrderStage): number {
  const index = ORDER_STAGES.indexOf(stage);
  return index >= 0 ? index : 0;
}

export function getOrderStageDisplay(stage: OrderStage): {
  label: string;
  tone: BadgeTone;
} {
  switch (stage) {
    case "completed":
      return { label: "Completed", tone: "success" };
    case "production":
      return { label: "In Production", tone: "accent" };
    case "proof":
      return { label: "Proof Stage", tone: "warning" };
    case "artwork":
      return { label: "Artwork", tone: "neutral" };
    case "order":
      return { label: "Order Confirmed", tone: "neutral" };
    default:
      return { label: "Quote", tone: "neutral" };
  }
}

export function getPaymentStatusDisplay(status: PaymentStatus): {
  label: string;
  tone: BadgeTone;
} {
  switch (status) {
    case "paid":
      return { label: "Paid", tone: "success" };
    case "failed":
      return { label: "Payment Failed", tone: "error" };
    case "refunded":
      return { label: "Refunded", tone: "neutral" };
    default:
      return { label: "Unpaid", tone: "warning" };
  }
}

export interface ProfileSettingsFormInput {
  full_name: string;
  phone: string;
  organization_name: string;
  billing_email: string;
  tax_number: string;
}

export interface ProfileSettingsFieldErrors {
  full_name?: string;
  phone?: string;
  organization_name?: string;
  billing_email?: string;
  tax_number?: string;
}

const profileSettingsSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(1, "Full name is required.")
    .max(120, "Full name must be 120 characters or fewer."),
  phone: z
    .string()
    .trim()
    .refine(
      (val) => val.length === 0 || (val.length >= 3 && val.length <= 40),
      "Phone number must be between 3 and 40 characters (or left blank)."
    ),
  organization_name: z
    .string()
    .trim()
    .min(1, "Organization name is required.")
    .max(160, "Organization name must be 160 characters or fewer."),
  billing_email: z
    .string()
    .trim()
    .refine(
      (val) =>
        val.length === 0 || z.string().email().safeParse(val).success,
      "Enter a valid billing email address (or leave blank)."
    ),
  tax_number: z
    .string()
    .trim()
    .max(64, "Tax / VAT number must be 64 characters or fewer."),
});

/**
 * Validates profile & organization settings inputs cleanly against `PATCH /api/v1/me` bounds.
 */
export function validateProfileSettingsForm(
  input: ProfileSettingsFormInput,
  canEditOrganization: boolean
):
  | { ok: true; payload: UpdateMeInput }
  | { ok: false; errors: ProfileSettingsFieldErrors } {
  const parsed = profileSettingsSchema.safeParse(input);
  if (!parsed.success) {
    const errors: ProfileSettingsFieldErrors = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (
        key === "full_name" ||
        key === "phone" ||
        key === "organization_name" ||
        key === "billing_email" ||
        key === "tax_number"
      ) {
        errors[key] = issue.message;
      }
    }
    return { ok: false, errors };
  }

  const payload: UpdateMeInput = {
    full_name: parsed.data.full_name,
    phone: parsed.data.phone.length > 0 ? parsed.data.phone : null,
    ...(canEditOrganization
      ? {
          organization: {
            name: parsed.data.organization_name,
            billing_email:
              parsed.data.billing_email.length > 0
                ? parsed.data.billing_email
                : null,
            tax_number:
              parsed.data.tax_number.length > 0 ? parsed.data.tax_number : null,
          },
        }
      : {}),
  };

  return { ok: true, payload };
}

/**
 * Validates an optional quantity tweak entered on a 1-click reorder card.
 */
export function validateReorderQuantity(
  rawValue: string
): { valid: true; quantity?: number } | { valid: false; error: string } {
  const trimmed = rawValue.trim();
  if (trimmed.length === 0) {
    return { valid: true };
  }
  const numeric = Number(trimmed);
  if (!Number.isInteger(numeric) || numeric < 1 || numeric > 1_000_000) {
    return {
      valid: false,
      error: "Quantity must be a whole number between 1 and 1,000,000.",
    };
  }
  return { valid: true, quantity: numeric };
}
