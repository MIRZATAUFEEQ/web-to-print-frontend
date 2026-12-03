import { z } from "zod";
import type { PendingCheckoutSelection } from "@/types/orders";
import { PENDING_CHECKOUT_STORAGE_KEY } from "./designer-helpers";

export interface CheckoutFormInput {
  billing_name: string;
  billing_email: string;
  delivery_address: string;
  notes?: string | undefined;
}

export interface CheckoutFieldErrors {
  billing_name?: string;
  billing_email?: string;
  delivery_address?: string;
  notes?: string;
}

export const checkoutFormSchema = z.object({
  billing_name: z
    .string()
    .trim()
    .min(1, "Billing contact name is required.")
    .max(160, "Billing name must be 160 characters or fewer."),
  billing_email: z
    .string()
    .trim()
    .min(1, "Billing email is required.")
    .email("Enter a valid billing email address.")
    .max(180),
  delivery_address: z
    .string()
    .trim()
    .min(4, "Delivery address must be at least 4 characters.")
    .max(400, "Delivery address must be 400 characters or fewer."),
  notes: z
    .string()
    .trim()
    .max(500, "Production notes must be 500 characters or fewer.")
    .optional(),
});

/**
 * Validates checkout billing & delivery form fields client-side cleanly before order POST.
 */
export function validateCheckoutForm(
  input: CheckoutFormInput
):
  | { ok: true; data: CheckoutFormInput }
  | { ok: false; errors: CheckoutFieldErrors } {
  const parsed = checkoutFormSchema.safeParse(input);
  if (parsed.success) {
    return {
      ok: true,
      data: {
        billing_name: parsed.data.billing_name,
        billing_email: parsed.data.billing_email,
        delivery_address: parsed.data.delivery_address,
        ...(parsed.data.notes ? { notes: parsed.data.notes } : {}),
      },
    };
  }

  const errors: CheckoutFieldErrors = {};
  for (const issue of parsed.error.issues) {
    const key = issue.path[0];
    if (
      key === "billing_name" ||
      key === "billing_email" ||
      key === "delivery_address" ||
      key === "notes"
    ) {
      errors[key] = issue.message;
    }
  }
  return { ok: false, errors };
}

/**
 * Validates that checkout redirects stay constrained to Stripe Checkout HTTPS or same-origin app routes.
 */
export function resolveCheckoutRedirect(
  rawUrl: string,
  appOrigin = "http://localhost:3000"
): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return null;
  }

  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    const originHost = new URL(appOrigin).origin;
    if (parsed.origin === originHost) {
      return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
    if (
      parsed.protocol === "https:" &&
      (parsed.hostname === "checkout.stripe.com" ||
        parsed.hostname.endsWith(".stripe.com"))
    ) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function loadPendingCheckoutSelection(): PendingCheckoutSelection | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.sessionStorage.getItem(PENDING_CHECKOUT_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<PendingCheckoutSelection>;
    if (
      typeof parsed.design_id === "string" &&
      typeof parsed.product_id === "string" &&
      typeof parsed.configuration === "object" &&
      parsed.configuration !== null
    ) {
      return parsed as PendingCheckoutSelection;
    }
    return null;
  } catch {
    return null;
  }
}

export function clearPendingCheckoutSelection(): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.sessionStorage.removeItem(PENDING_CHECKOUT_STORAGE_KEY);
  } catch {
    // Ignore storage access errors.
  }
}

export function formatInvoiceDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return isoDate.slice(0, 10);
  }
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}
