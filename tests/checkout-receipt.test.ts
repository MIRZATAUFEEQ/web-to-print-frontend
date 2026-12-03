import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiClientError, ordersApi } from "@/lib/api-client";
import {
  formatInvoiceDate,
  resolveCheckoutRedirect,
  validateCheckoutForm,
} from "@/lib/checkout-helpers";

describe("Frontend Checkout Flow, Confirmation & VAT Receipt (Step 5.2)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("validates billing & delivery details and returns structured field errors", () => {
    const invalid = validateCheckoutForm({
      billing_name: "",
      billing_email: "not-an-email",
      delivery_address: "12",
      notes: "",
    });
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.errors.billing_name).toBeDefined();
      expect(invalid.errors.billing_email).toBeDefined();
      expect(invalid.errors.delivery_address).toBeDefined();
    }

    const valid = validateCheckoutForm({
      billing_name: "  Alex Runner ",
      billing_email: "billing@trailclub.co.uk",
      delivery_address: "14 Mill Lane, Manchester M1 2AB",
      notes: "Leave with race office",
    });
    expect(valid).toEqual({
      ok: true,
      data: {
        billing_name: "Alex Runner",
        billing_email: "billing@trailclub.co.uk",
        delivery_address: "14 Mill Lane, Manchester M1 2AB",
        notes: "Leave with race office",
      },
    });
  });

  it("permits HTTPS Stripe Checkout & safe internal URLs while blocking open redirects", () => {
    expect(
      resolveCheckoutRedirect("https://checkout.stripe.com/c/pay/cs_test_123")
    ).toBe("https://checkout.stripe.com/c/pay/cs_test_123");

    expect(
      resolveCheckoutRedirect(
        "http://localhost:3000/checkout/success?orderId=123&mode=dev_placeholder",
        "http://localhost:3000"
      )
    ).toBe("/checkout/success?orderId=123&mode=dev_placeholder");

    expect(resolveCheckoutRedirect("https://evil.example.com/phish")).toBeNull();
    expect(resolveCheckoutRedirect("//evil.example.com/phish")).toBeNull();
    expect(resolveCheckoutRedirect("javascript:alert(1)")).toBeNull();
  });

  it("formats UTC invoice issue dates deterministically", () => {
    expect(formatInvoiceDate("2026-12-03T14:20:00Z")).toBe("03 Dec 2026");
  });

  it("calls /api/v1/orders/checkout and /api/v1/orders/:id/invoice with Bearer auth and handles errors", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              orderId: "ord-uuid-1",
              orderNumber: "ORD-20261203-ABC123",
              invoiceNumber: "INV-20261203-ABC123",
              checkoutUrl: "https://checkout.stripe.com/c/pay/cs_test_abc",
              stripeSessionId: "cs_test_abc",
              stage: "quote",
              paymentStatus: "unpaid",
              xeroSyncStatus: "pending",
              pricing: {
                currency: "GBP",
                quantity: 100,
                unit_price_net: 0.9,
                subtotal_net: 90,
                discount_percent: 18,
                discount_amount: 16.2,
                net_after_discount: 73.8,
                vat_rate: 0.2,
                vat_amount: 14.76,
                total_gross: 88.56,
                effective_unit_gross: 0.89,
                applied_tier: { min_qty: 100, max_qty: 249, discount_percent: 18 },
              },
            },
          }),
          { status: 201, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              order_id: "ord-uuid-1",
              order_number: "ORD-20261203-ABC123",
              invoice_number: "INV-20261203-ABC123",
              stage: "proof",
              payment_status: "paid",
              currency: "GBP",
              subtotal_net: 90,
              discount_total: 16.2,
              net_after_discount: 73.8,
              vat_rate: 0.2,
              vat_amount: 14.76,
              total_gross: 88.56,
              customer: {
                id: "cust-1",
                email: "alex@trailclub.co.uk",
                full_name: "Alex Runner",
              },
              organization: {
                id: "org-1",
                name: "Trail Club",
                billing_email: "billing@trailclub.co.uk",
                tax_number: "GB123456789",
              },
              items: [],
              xero_payload: {
                Type: "ACCREC",
                ContactName: "Alex Runner",
                EmailAddress: "billing@trailclub.co.uk",
                OrganizationName: "Trail Club",
                TaxNumber: "GB123456789",
                XeroContactId: null,
                InvoiceNumber: "INV-20261203-ABC123",
                InvoiceDate: "2026-12-03",
                Reference: "ORD-20261203-ABC123",
                CurrencyCode: "GBP",
                LineAmountTypes: "Exclusive",
                LineItems: [],
                SubtotalNet: 90,
                DiscountTotal: 16.2,
                NetAfterDiscount: 73.8,
                TotalTax: 14.76,
                Total: 88.56,
                VatRate: 0.2,
                PaymentStatus: "paid",
              },
              xero_sync_status: "pending",
              created_at: "2026-12-03T14:20:00Z",
              updated_at: "2026-12-03T14:20:00Z",
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: {
              code: "FORBIDDEN",
              message: "You do not have permission to access this order",
            },
          }),
          { status: 403, headers: { "Content-Type": "application/json" } }
        )
      );

    const checkoutRes = await ordersApi.checkout(
      {
        product_id: "11111111-1111-4111-8111-111111111111",
        saved_design_id: "22222222-2222-4222-8222-222222222222",
        billing_name: "Alex Runner",
        billing_email: "billing@trailclub.co.uk",
        delivery_address: "14 Mill Lane, Manchester M1 2AB",
      },
      "jwt-token-a"
    );

    expect(checkoutRes.orderId).toBe("ord-uuid-1");
    expect(checkoutRes.pricing.total_gross).toBe(88.56);
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining("/api/v1/orders/checkout"),
      expect.objectContaining({ method: "POST" })
    );

    const invoiceRes = await ordersApi.getInvoice("ord-uuid-1", "jwt-token-a");
    expect(invoiceRes.invoice_number).toBe("INV-20261203-ABC123");
    expect(invoiceRes.total_gross).toBe(88.56);
    expect(invoiceRes).not.toHaveProperty("production_files");

    await expect(
      ordersApi.getInvoice("ord-uuid-1", "jwt-token-b")
    ).rejects.toBeInstanceOf(ApiClientError);
  });
});
