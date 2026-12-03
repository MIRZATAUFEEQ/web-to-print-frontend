import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiClientError, proofsApi } from "@/lib/api-client";
import {
  buildSampleCsvContent,
  extractCsvPreviewRows,
  extractCsvValidationErrors,
  formatProofTimestamp,
  MAX_CSV_UPLOAD_BYTES,
  validateChangeRequestComment,
  validateCsvUploadFile,
} from "@/lib/proof-helpers";

describe("Frontend Proof Review, CSV Variable-Data Upload & Approval UX (Step 6.3)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("validates change request comments cleanly", () => {
    expect(validateChangeRequestComment("   ")).toEqual({
      valid: false,
      error: "Enter specific revision notes (at least 3 characters).",
    });
    expect(validateChangeRequestComment("ok")).toEqual({
      valid: false,
      error: "Enter specific revision notes (at least 3 characters).",
    });
    expect(validateChangeRequestComment("  Shift bib title 3mm right  ")).toEqual({
      valid: true,
      comment: "Shift bib title 3mm right",
    });
  });

  it("validates CSV file extension, MIME type, and 10 MB limit", () => {
    expect(validateCsvUploadFile({ name: "empty.csv", size: 0, type: "text/csv" }).valid).toBe(false);
    expect(
      validateCsvUploadFile({
        name: "huge.csv",
        size: MAX_CSV_UPLOAD_BYTES + 1,
        type: "text/csv",
      }).valid
    ).toBe(false);
    expect(
      validateCsvUploadFile({
        name: "payload.exe",
        size: 1024,
        type: "application/x-msdownload",
      }).valid
    ).toBe(false);
    expect(
      validateCsvUploadFile({
        name: "runners.csv",
        size: 512,
        type: "text/csv",
      })
    ).toEqual({ valid: true });
  });

  it("builds sample RFC 4180 CSV templates from product variable_text placeholders", () => {
    const csv = buildSampleCsvContent(
      [
        { key: "sponsor_logo", field_type: "logo" },
        { key: "event_title", field_type: "text" },
        { key: "bib_number", field_type: "variable_text" },
        { key: "runner_name", field_type: "variable_text" },
      ],
      100
    );

    const lines = csv.trim().split("\n");
    expect(lines).toHaveLength(4);
    expect(lines[0]).toBe("bib_number,runner_name");
    expect(lines[1]).toContain("1001");
  });

  it("extracts sample fitted CSV rows and row-level validation errors safely", () => {
    const previewRows = extractCsvPreviewRows({
      source_snapshot: {
        csv_preview_rows: [
          {
            row_number: 1,
            values: { bib_number: "1001", runner_name: "ALICE WALKER" },
            fitted_fields: [
              {
                placeholder_key: "runner_name",
                value: "ALICE WALKER",
                resolved_font_size_pt: 24,
                resolved_tracking_em: 0,
                lines: ["ALICE WALKER"],
                fits: true,
              },
            ],
          },
        ],
      },
    });
    expect(previewRows).toHaveLength(1);
    expect(previewRows[0]?.fitted_fields[0]?.resolved_font_size_pt).toBe(24);

    const parsedErrors = extractCsvValidationErrors({
      errors: [
        {
          row_number: 4,
          csv_line: 5,
          field: "runner_name",
          code: "TEXT_OVERFLOW",
          value_preview: "VERY LONG NAME...",
          message: "Row 4 overflows placeholder safe zone at 12pt",
        },
      ],
    });
    expect(parsedErrors).toHaveLength(1);
    expect(parsedErrors[0]?.row_number).toBe(4);
    expect(parsedErrors[0]?.code).toBe("TEXT_OVERFLOW");
    expect(formatProofTimestamp("2026-12-03T14:05:09Z")).toContain("UTC");
  });

  it("executes proofsApi endpoints with Bearer JWT, multipart CSV upload, and normalized errors", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              order: {
                id: "ord-1",
                order_number: "ORD-20261203-AA11",
                stage: "proof",
                payment_status: "paid",
                ready_for_production: false,
                blocking_reason: "Pending v1 review",
                created_at: "2026-12-03T12:00:00Z",
                updated_at: "2026-12-03T12:00:00Z",
              },
              items: [],
              proofs: [],
              audit_logs: [],
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: {
              code: "CSV_VALIDATION_FAILED",
              message: "1 of 2 CSV row(s) failed validation",
              details: {
                errors: [
                  {
                    row_number: 2,
                    csv_line: 3,
                    field: "bib_number",
                    code: "REQUIRED_VALUE_MISSING",
                    value_preview: "",
                    message: "Missing bib_number on row 2",
                  },
                ],
              },
            },
          }),
          { status: 422, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              order_id: "ord-1",
              order_number: "ORD-20261203-AA11",
              stage: "proof",
              ready_for_production: true,
              proof: {
                id: "prf-2",
                order_id: "ord-1",
                order_item_id: "itm-1",
                version_number: 2,
                status: "approved",
                proof_file_path: "orders/ORD-1/proof_v2.png",
                signed_preview_url: "https://example.com/signed",
                source_snapshot: {},
                customer_comment: "Looks crisp",
                created_by: "user-1",
                created_at: "2026-12-03T12:10:00Z",
                specs: null,
              },
              audit_log: {
                id: "log-1",
                proof_version_id: "prf-2",
                version_number: 2,
                order_id: "ord-1",
                action: "approved",
                actor_user_id: "user-1",
                actor_email: "runner@example.com",
                comment: "Looks crisp",
                acted_at: "2026-12-03T12:10:00Z",
              },
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    const overview = await proofsApi.getOrderProofs("ord-1", "jwt-token-1");
    expect(overview.order.order_number).toBe("ORD-20261203-AA11");

    const file = new File(["bib_number\n\n"], "bad.csv", { type: "text/csv" });
    await expect(
      proofsApi.uploadItemCsv("ord-1", "itm-1", file, "jwt-token-1")
    ).rejects.toMatchObject({
      status: 422,
      code: "CSV_VALIDATION_FAILED",
    });

    const approved = await proofsApi.approveProof(
      "ord-1",
      "prf-2",
      { confirmed: true, comment: "Looks crisp" },
      "jwt-token-1"
    );
    expect(approved.ready_for_production).toBe(true);
    expect(approved.proof.status).toBe("approved");

    const thirdInit = fetchMock.mock.calls[2]?.[1];
    expect((thirdInit?.headers as Headers).get("Authorization")).toBe(
      "Bearer jwt-token-1"
    );
    expect(ApiClientError).toBeDefined();
  });
});
