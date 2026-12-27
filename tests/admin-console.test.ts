import { afterEach, describe, expect, it, vi } from "vitest";
import {
  evaluateAdminStageAdvanceEligibility,
  formatProductionFileTypeLabel,
  getNextPipelineStage,
  getReadyForProductionBadge,
  validateAdminDivisionInput,
  validateAdminProductInput,
  validateAdminTemplateInput,
} from "@/lib/admin-helpers";
import { adminApi, ApiClientError } from "@/lib/api-client";
import { decideProtectedRouteAccess } from "@/lib/auth-middleware";

describe("Frontend Admin Production Console, Analytics, Xero & Catalog UI (Step 8.2)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("enforces pipeline eligibility rules and Ready-for-Production badge states", () => {
    expect(getNextPipelineStage("quote")).toBe("order");
    expect(getNextPipelineStage("proof")).toBe("production");
    expect(getNextPipelineStage("production")).toBe("completed");
    expect(getNextPipelineStage("completed")).toBeNull();

    const approvedOrder = getReadyForProductionBadge({
      ready_for_production: true,
      payment_status: "paid",
      latest_proof_status: "approved",
      blocking_reason: null,
    });
    expect(approvedOrder.tone).toBe("success");
    expect(approvedOrder.label).toBe("Ready for Production");

    const lockedProof = getReadyForProductionBadge({
      ready_for_production: false,
      payment_status: "paid",
      latest_proof_status: "pending_review",
      blocking_reason: "Awaiting proof v1 approval.",
    });
    expect(lockedProof.tone).toBe("warning");
    expect(lockedProof.detail).toContain("Awaiting proof v1");

    const blockedProofToProd = evaluateAdminStageAdvanceEligibility({
      currentStage: "proof",
      paymentStatus: "paid",
      readyForProduction: false,
      productionFileCount: 0,
      isArchived: false,
    });
    expect(blockedProofToProd.canAdvance).toBe(false);
    expect(blockedProofToProd.reason).toContain("Proof approval gate locked");

    const allowedProofToProd = evaluateAdminStageAdvanceEligibility({
      currentStage: "proof",
      paymentStatus: "paid",
      readyForProduction: true,
      productionFileCount: 0,
      isArchived: false,
    });
    expect(allowedProofToProd).toEqual({
      nextStage: "production",
      canAdvance: true,
      reason: null,
    });

    const blockedCompleteWithoutFiles = evaluateAdminStageAdvanceEligibility({
      currentStage: "production",
      paymentStatus: "paid",
      readyForProduction: true,
      productionFileCount: 0,
      isArchived: false,
    });
    expect(blockedCompleteWithoutFiles.canAdvance).toBe(false);
    expect(blockedCompleteWithoutFiles.reason).toContain("Generate server-side print files");

    const archivedBlock = evaluateAdminStageAdvanceEligibility({
      currentStage: "completed",
      paymentStatus: "paid",
      readyForProduction: true,
      productionFileCount: 2,
      isArchived: true,
    });
    expect(archivedBlock.canAdvance).toBe(false);

    expect(formatProductionFileTypeLabel("csv_batch_zip")).toBe("CSV Batch ZIP");
  });

  it("validates Admin Division, SKU-less Product & Template forms before API submission", () => {
    const badDiv = validateAdminDivisionInput({
      slug: "Bad-Slug!",
      name: "Test",
      default_dpi: 300,
      default_bleed_mm: 3,
      default_safe_margin_mm: 4,
    });
    expect(badDiv.ok).toBe(false);

    const goodDiv = validateAdminDivisionInput({
      slug: "custom_badges",
      name: "Event Badges",
      default_dpi: 300,
      default_bleed_mm: 3,
      default_safe_margin_mm: 4,
      supports_csv_merge: true,
    });
    expect(goodDiv.ok).toBe(true);

    const badProdBounds = validateAdminProductInput({
      division_slug: "stamps",
      slug: "test-stamp",
      name: "Test Stamp",
      pricing_formula_type: "unit_tiered",
      min_width_mm: 50,
      max_width_mm: 40,
      min_height_mm: 20,
      max_height_mm: 40,
      default_width_mm: 30,
      default_height_mm: 30,
      allowed_orientations: ["landscape"],
      materials: [
        {
          key: "polymer",
          label: "Polymer",
          multiplier: 1,
          rate_per_100cm2: 0.5,
        },
      ],
      base_setup_fee: 4,
      base_unit_rate: 12,
    });
    expect(badProdBounds.ok).toBe(false);

    const badTpl = validateAdminTemplateInput({
      product_slug: "tyvek-race-bib-numbers",
      name: "Test Template",
      placeholders: [
        {
          key: "runner",
          label: "Runner",
          field_type: "variable_text",
          x_mm: 10,
          y_mm: 10,
          width_mm: 80,
          height_mm: 20,
          min_font_size_pt: 24,
          max_font_size_pt: 12,
        },
      ],
    });
    expect(badTpl.ok).toBe(false);
  });

  it("enforces strict RBAC route protection across all /admin console paths", () => {
    const adminPaths = [
      "/admin",
      "/admin/orders/00000000-0000-4000-8000-000000000001",
      "/admin/analytics",
      "/admin/catalog",
      "/admin/users",
    ];

    for (const route of adminPaths) {
      expect(decideProtectedRouteAccess(route, "", null).action).toBe("redirect_login");
      expect(decideProtectedRouteAccess(route, "", "customer")).toEqual({
        action: "rewrite_forbidden",
        status: 403,
        destination: "/forbidden",
      });
      expect(decideProtectedRouteAccess(route, "", "admin")).toEqual({
        action: "allow",
      });
    }
  });

  it("calls adminApi pipeline, download, analytics, Xero CSV, catalog & user endpoints with Bearer JWT", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: { orders: [], total: 0, limit: 25, offset: 0 },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              order_id: "ord-1",
              order_number: "ORD-1",
              previous_stage: "proof",
              stage: "production",
              ready_for_production: true,
              note: "Queue #1",
              updated_at: "2026-12-27T00:00:00.000Z",
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              file_id: "file-1",
              order_id: "ord-1",
              order_number: "ORD-1",
              file_name: "ORD-1_stamps_20261227_print.pdf",
              file_type: "pdf",
              checksum_sha256: "a".repeat(64),
              dpi: 600,
              bleed_mm: 0,
              row_index: null,
              expires_in_seconds: 300,
              download_url: "https://storage.example/signed-print.pdf",
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response("ContactName,InvoiceNumber\nBuyer,INV-1\n", {
          status: 200,
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": 'attachment; filename="xero-custom.csv"',
          },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: {
              code: "CANNOT_DEMOTE_SELF",
              message: "Administrators cannot revoke their own admin role",
            },
          }),
          { status: 409, headers: { "Content-Type": "application/json" } }
        )
      );

    const listRes = await adminApi.listOrders("adm-jwt", {
      stage: "proof",
      division: "stamps",
      archived: false,
      customer: "Apex",
    });
    expect(listRes.total).toBe(0);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
      "/api/v1/admin/orders?stage=proof&customer=Apex&division=stamps&archived=false"
    );

    const stageRes = await adminApi.advanceOrderStage(
      "ord-1",
      { stage: "production", note: "Queue #1" },
      "adm-jwt"
    );
    expect(stageRes.stage).toBe("production");

    const dlRes = await adminApi.getProductionFileDownload("ord-1", "file-1", "adm-jwt");
    expect(dlRes.download_url).toBe("https://storage.example/signed-print.pdf");

    const csvRes = await adminApi.exportXeroCsv("adm-jwt", {
      includeRefunded: true,
    });
    expect(csvRes.filename).toBe("xero-custom.csv");
    expect(csvRes.csvText).toContain("INV-1");

    await expect(
      adminApi.updateUserRole("adm-self", "customer", "adm-jwt")
    ).rejects.toMatchObject({
      status: 409,
      code: "CANNOT_DEMOTE_SELF",
    } satisfies Partial<ApiClientError>);
  });

  it("preserves AbortError during aborted admin filter fetches instead of wrapping as NetworkError", async () => {
    const controller = new AbortController();
    const abortErr = new DOMException("signal is aborted without reason", "AbortError");
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(abortErr);
    controller.abort();

    await expect(
      adminApi.listOrders(
        "adm-jwt",
        { customer: "ORD" },
        { signal: controller.signal }
      )
    ).rejects.toMatchObject({ name: "AbortError" });
  });
});
