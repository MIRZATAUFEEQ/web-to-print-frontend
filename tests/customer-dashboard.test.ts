import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiClientError, customerApi } from "@/lib/api-client";
import {
  formatDivisionLabel,
  getOrderStageDisplay,
  getOrderStageIndex,
  getPaymentStatusDisplay,
  ORDER_PIPELINE_STEPS,
  validateProfileSettingsForm,
  validateReorderQuantity,
} from "@/lib/customer-helpers";

describe("Frontend Customer Dashboard Modules & Reorder Client (Step 7.2)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("validates profile & organization billing updates cleanly against backend rules", () => {
    const invalid = validateProfileSettingsForm(
      {
        full_name: " ",
        phone: "12",
        organization_name: "",
        billing_email: "not-an-email",
        tax_number: "",
      },
      true
    );
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.errors.full_name).toBeDefined();
      expect(invalid.errors.phone).toBeDefined();
      expect(invalid.errors.organization_name).toBeDefined();
      expect(invalid.errors.billing_email).toBeDefined();
    }

    const ownerValid = validateProfileSettingsForm(
      {
        full_name: "Alex Mercer",
        phone: " ",
        organization_name: "Apex Race Events",
        billing_email: "accounts@apexevents.example",
        tax_number: "GB99887766",
      },
      true
    );
    expect(ownerValid).toEqual({
      ok: true,
      payload: {
        full_name: "Alex Mercer",
        phone: null,
        organization: {
          name: "Apex Race Events",
          billing_email: "accounts@apexevents.example",
          tax_number: "GB99887766",
        },
      },
    });

    const buyerRestricted = validateProfileSettingsForm(
      {
        full_name: "Buyer User",
        phone: "+44 7700 900111",
        organization_name: "Apex Race Events",
        billing_email: "",
        tax_number: "",
      },
      false
    );
    expect(buyerRestricted).toEqual({
      ok: true,
      payload: {
        full_name: "Buyer User",
        phone: "+44 7700 900111",
      },
    });
  });

  it("validates reorder quantity tweaks cleanly and maps pipeline & division labels", () => {
    expect(validateReorderQuantity("")).toEqual({ valid: true });
    expect(validateReorderQuantity("100")).toEqual({ valid: true, quantity: 100 });
    expect(validateReorderQuantity("0").valid).toBe(false);
    expect(validateReorderQuantity("12.5").valid).toBe(false);
    expect(validateReorderQuantity("1000001").valid).toBe(false);

    expect(ORDER_PIPELINE_STEPS).toHaveLength(6);
    expect(getOrderStageIndex("quote")).toBe(0);
    expect(getOrderStageIndex("completed")).toBe(5);
    expect(getOrderStageDisplay("production").tone).toBe("accent");
    expect(getPaymentStatusDisplay("paid").tone).toBe("success");
    expect(formatDivisionLabel("race_event_numbers")).toBe("Race & Event Numbers");
    expect(formatDivisionLabel("custom_packaging")).toBe("Custom Packaging");
  });

  it("executes customerApi dashboard, orders, detail, and 1-click reorder calls with Bearer JWT", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              account: {
                user: {
                  id: "u1",
                  email: "cust@example.com",
                  full_name: "Cust One",
                  phone: null,
                  role: "customer",
                },
                organization: {
                  id: "org1",
                  name: "Cust Org",
                  billing_email: null,
                  tax_number: null,
                  is_corporate: false,
                  org_role: "owner",
                },
              },
              stats: {
                total_orders: 1,
                active_proofs_needing_review: 1,
                saved_designs_count: 1,
                paid_invoices_count: 1,
                reorderable_orders_count: 1,
              },
              active_proofs: [],
              recent_orders: [],
              saved_designs: [],
              recent_invoices: [],
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: { orders: [], total: 0, limit: 20, offset: 0 },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              orderId: "ord-new",
              orderNumber: "ORD-20261204-NEW1",
              invoiceNumber: "INV-20261204-NEW1",
              checkoutUrl: "https://checkout.stripe.com/c/pay/cs_test_123",
              stripeSessionId: "cs_test_123",
              stage: "quote",
              paymentStatus: "unpaid",
              reorderedFromOrderId: "ord-1",
              pricing: {
                currency: "GBP",
                quantity: 100,
                unit_price_net: 1.5,
                subtotal_net: 150,
                discount_percent: 18,
                discount_amount: 27,
                net_after_discount: 123,
                vat_rate: 0.2,
                vat_amount: 24.6,
                total_gross: 147.6,
                effective_unit_gross: 1.48,
                applied_tier: null,
              },
              items: [],
              xeroSyncStatus: "pending",
            },
          }),
          { status: 201, headers: { "Content-Type": "application/json" } }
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

    const dash = await customerApi.getDashboard("jwt-cust-1");
    expect(dash.stats.total_orders).toBe(1);

    await customerApi.listOrders("jwt-cust-1", { stage: "proof", limit: 20 });
    expect(String(fetchMock.mock.calls[1]?.[0])).toContain(
      "/api/v1/customer/orders?stage=proof&limit=20"
    );

    const reordered = await customerApi.reorderOrder(
      "ord-1",
      { quantity: 100 },
      "jwt-cust-1"
    );
    expect(reordered.orderId).toBe("ord-new");
    expect(reordered.pricing.total_gross).toBe(147.6);
    const reorderReqInit = fetchMock.mock.calls[2]?.[1];
    expect((reorderReqInit?.headers as Headers).get("Authorization")).toBe(
      "Bearer jwt-cust-1"
    );

    await expect(
      customerApi.getOrderDetail("ord-other", "jwt-cust-1")
    ).rejects.toBeInstanceOf(ApiClientError);
  });

  it("excludes production_files and /admin references across all Customer Dashboard components", () => {
    const dashboardDir = path.resolve(process.cwd(), "src/components/dashboard");
    const files = fs.readdirSync(dashboardDir);
    const inspected = [
      ...files.map((file) => path.join(dashboardDir, file)),
      path.resolve(process.cwd(), "src/app/dashboard/page.tsx"),
      path.resolve(process.cwd(), "src/lib/api/customer.ts"),
      path.resolve(process.cwd(), "src/types/customer.ts"),
    ];

    for (const filePath of inspected) {
      const content = fs.readFileSync(filePath, "utf8");
      const codeOnly = content.replace(/\/\*[\s\S]*?\*\//g, "");
      expect(codeOnly, filePath).not.toContain("production_files");
      expect(codeOnly, filePath).not.toContain("production-files");
      expect(codeOnly, filePath).not.toContain('"/admin');
    }
  });
});
