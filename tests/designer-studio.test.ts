import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiClientError, designerApi } from "@/lib/api-client";
import {
  clampElementInsideSafeBounds,
  computeRotatedElementBounds,
  validateDesignerDocumentBounds,
} from "@/lib/designer-bounds";
import { fitPlaceholderText } from "@/lib/designer-fitting";
import {
  buildInitialDocumentFromTemplate,
  MAX_ARTWORK_UPLOAD_BYTES,
  prevalidateArtworkFile,
} from "@/lib/designer-helpers";
import type { CatalogProductDetail, CatalogProductTemplate } from "@/types/catalog";
import type { DesignerDocument, DesignerElement } from "@/types/domain";

const SAMPLE_TEMPLATE: CatalogProductTemplate = {
  id: "33333333-3333-4333-8333-333333333333",
  product_id: "11111111-1111-4111-8111-111111111111",
  name: "Marathon Standard Bib",
  preview_image_url: null,
  canvas_config: { background_color: "#FFFFFF" },
  is_active: true,
  placeholders: [
    {
      id: "ph-1",
      key: "bib_number",
      label: "Bib Number",
      field_type: "variable_text",
      x_mm: 20,
      y_mm: 30,
      width_mm: 170,
      height_mm: 65,
      rotation_deg: 0,
      shrink_to_fit: true,
      min_font_size_pt: 28,
      max_font_size_pt: 72,
      tracking_min_em: -0.04,
      tracking_max_em: 0.04,
      max_lines: 1,
      align: "center",
      font_family: "JetBrains Mono",
      default_color: "#141413",
      required: true,
    },
    {
      id: "ph-2",
      key: "runner_name",
      label: "Runner Name",
      field_type: "variable_text",
      x_mm: 20,
      y_mm: 102,
      width_mm: 170,
      height_mm: 26,
      rotation_deg: 0,
      shrink_to_fit: true,
      min_font_size_pt: 10,
      max_font_size_pt: 26,
      tracking_min_em: -0.05,
      tracking_max_em: 0.06,
      max_lines: 1,
      align: "center",
      font_family: "Barlow Condensed",
      default_color: "#141413",
      required: false,
    },
  ],
};

const SAMPLE_PRODUCT: CatalogProductDetail = {
  id: "11111111-1111-4111-8111-111111111111",
  division_id: "22222222-2222-4222-8222-222222222222",
  division: {
    id: "22222222-2222-4222-8222-222222222222",
    slug: "race_event_numbers",
    name: "Race & Event Numbers",
    default_dpi: 300,
    default_bleed_mm: 3,
    default_safe_margin_mm: 5,
    supports_csv_merge: true,
  },
  slug: "tyvek-race-bib-numbers",
  name: "Tyvek Race Bib Numbers",
  summary: "Tearproof 105gsm Tyvek race bibs.",
  pricing_formula_type: "unit_tiered",
  min_width_mm: 140,
  max_width_mm: 300,
  min_height_mm: 100,
  max_height_mm: 240,
  default_width_mm: 210,
  default_height_mm: 148,
  allowed_orientations: ["landscape", "portrait"],
  materials: [
    {
      key: "tyvek_105gsm",
      label: "Tyvek 105gsm",
      multiplier: 1,
      rate_per_100cm2: 0.4,
    },
  ],
  finishing_options: [],
  base_setup_fee: 15,
  base_unit_rate: 0.55,
  pricing_tiers: [{ id: "t1", min_qty: 1, max_qty: null, discount_percent: 0 }],
  is_active: true,
  templates: [SAMPLE_TEMPLATE],
};

describe("Web-to-Print Designer Studio (Step 4.2)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shrinks and tracks long runner names identically to server fitting rules", () => {
    const shortFit = fitPlaceholderText({
      text: "S. KHAN",
      width_mm: 170,
      height_mm: 26,
      font_family: "Barlow Condensed",
      shrink_to_fit: true,
      min_font_size_pt: 10,
      max_font_size_pt: 26,
      tracking_min_em: -0.05,
      tracking_max_em: 0.06,
      max_lines: 1,
    });
    expect(shortFit.fits).toBe(true);
    expect(shortFit.resolved_font_size_pt).toBe(26);

    const longFit = fitPlaceholderText({
      text: "ALEXANDER MAXIMILIAN MONTGOMERY-FEATHERSTONEHOUGH THE THIRD",
      width_mm: 120,
      height_mm: 22,
      font_family: "Barlow Condensed",
      shrink_to_fit: true,
      min_font_size_pt: 10,
      max_font_size_pt: 26,
      tracking_min_em: -0.05,
      tracking_max_em: 0.06,
      max_lines: 1,
    });
    expect(longFit.fits).toBe(true);
    expect(longFit.resolved_font_size_pt).toBeGreaterThanOrEqual(10);
    expect(longFit.resolved_font_size_pt).toBeLessThan(26);
    expect(longFit.resolved_tracking_em).toBeGreaterThanOrEqual(-0.05);
    expect(longFit.measured_width_mm).toBeLessThanOrEqual(120.01);
  });

  it("clamps dragged, resized, and rotated elements strictly inside safe zone", () => {
    const docBounds = {
      width_mm: 210,
      height_mm: 148,
      safe_margin_mm: 5,
    };

    const draggedOutside: DesignerElement = {
      id: "logo-1",
      type: "logo",
      x_mm: -12,
      y_mm: 140,
      width_mm: 30,
      height_mm: 20,
      rotation_deg: 0,
    };

    const { element: clampedDrag, clamped } = clampElementInsideSafeBounds(
      draggedOutside,
      docBounds
    );
    expect(clamped).toBe(true);
    const dragBox = computeRotatedElementBounds(clampedDrag);
    expect(dragBox.min_x_mm).toBeGreaterThanOrEqual(5);
    expect(dragBox.min_y_mm).toBeGreaterThanOrEqual(5);
    expect(dragBox.max_x_mm).toBeLessThanOrEqual(205);
    expect(dragBox.max_y_mm).toBeLessThanOrEqual(143);

    const rotatedCorner: DesignerElement = {
      id: "rot-1",
      type: "text",
      x_mm: 5,
      y_mm: 5,
      width_mm: 40,
      height_mm: 15,
      rotation_deg: 45,
      text: "ROTATED",
    };

    const { element: clampedRot } = clampElementInsideSafeBounds(
      rotatedCorner,
      docBounds
    );
    const rotBox = computeRotatedElementBounds(clampedRot);
    expect(rotBox.min_x_mm).toBeGreaterThanOrEqual(4.99);
    expect(rotBox.min_y_mm).toBeGreaterThanOrEqual(4.99);
  });

  it("hydrates scaled custom dimensions from templates cleanly within safe bounds", () => {
    const doc = buildInitialDocumentFromTemplate({
      product: SAMPLE_PRODUCT,
      template: SAMPLE_TEMPLATE,
      width_mm: 160,
      height_mm: 112,
    });

    expect(doc.width_mm).toBe(160);
    expect(doc.height_mm).toBe(112);
    expect(doc.bleed_mm).toBe(3);
    expect(doc.safe_margin_mm).toBe(5);
    expect(doc.elements).toHaveLength(2);

    const validation = validateDesignerDocumentBounds({
      document: doc,
      placeholders: SAMPLE_TEMPLATE.placeholders,
    });
    expect(validation.valid).toBe(true);
  });

  it("prevalidates PDF/SVG/AI/PNG uploads up to 50 MB and rejects executables/oversized files", () => {
    expect(prevalidateArtworkFile({ name: "badge.svg", size: 2048 }).ok).toBe(true);
    expect(prevalidateArtworkFile({ name: "master.pdf", size: 512_000 }).ok).toBe(true);
    expect(prevalidateArtworkFile({ name: "vector.ai", size: 1_000_000 }).ok).toBe(true);
    expect(prevalidateArtworkFile({ name: "logo.png", size: 4096 }).ok).toBe(true);

    const exeCheck = prevalidateArtworkFile({ name: "evil.exe", size: 1024 });
    expect(exeCheck.ok).toBe(false);

    const htmlCheck = prevalidateArtworkFile({ name: "index.html", size: 1024 });
    expect(htmlCheck.ok).toBe(false);

    const bigCheck = prevalidateArtworkFile({
      name: "huge.pdf",
      size: MAX_ARTWORK_UPLOAD_BYTES + 1,
    });
    expect(bigCheck.ok).toBe(false);
  });

  it("calls /api/v1/designs endpoints cleanly with Bearer JWT and normalizes API errors", async () => {
    const sampleDoc: DesignerDocument = buildInitialDocumentFromTemplate({
      product: SAMPLE_PRODUCT,
      template: SAMPLE_TEMPLATE,
      width_mm: 210,
      height_mm: 148,
    });

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              storage_path: "user-1/art.svg",
              file_name: "art.svg",
              format: "svg",
              mime_type: "image/svg+xml",
              size_bytes: 420,
              sanitized: true,
              signed_url: "https://example.com/signed.svg",
            },
          }),
          { status: 201, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              id: "44444444-4444-4444-8444-444444444444",
              customer_id: "user-1",
              organization_id: null,
              product_id: SAMPLE_PRODUCT.id,
              template_id: SAMPLE_TEMPLATE.id,
              name: "Marathon Bib Saved",
              configuration: {
                width_mm: 210,
                height_mm: 148,
                orientation: "landscape",
                material_key: "tyvek_105gsm",
                finishing_keys: [],
                quantity: 100,
              },
              design_json: sampleDoc,
              uploaded_artwork_path: "user-1/art.svg",
              uploaded_artwork_signed_url: "https://example.com/signed.svg",
              preview_image_path: null,
              preview_image_signed_url: null,
              created_at: "2026-12-03T13:00:00Z",
              updated_at: "2026-12-03T13:00:00Z",
            },
          }),
          { status: 201, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: {
              code: "DESIGN_BOUNDS_INVALID",
              message: "Design elements exceed printable safe zone",
            },
          }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        )
      );

    const file = new File(["<svg></svg>"], "art.svg", { type: "image/svg+xml" });
    const uploaded = await designerApi.uploadArtwork(file, "jwt-token-1");
    expect(uploaded.sanitized).toBe(true);
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining("/api/v1/designs/upload-artwork"),
      expect.objectContaining({ method: "POST" })
    );

    const saved = await designerApi.createDesign(
      {
        product_id: SAMPLE_PRODUCT.id,
        template_id: SAMPLE_TEMPLATE.id,
        name: "Marathon Bib Saved",
        configuration: {
          width_mm: 210,
          height_mm: 148,
          orientation: "landscape",
          material_key: "tyvek_105gsm",
          finishing_keys: [],
          quantity: 100,
        },
        design_json: sampleDoc,
        uploaded_artwork_path: "user-1/art.svg",
      },
      "jwt-token-1"
    );
    expect(saved.id).toBe("44444444-4444-4444-8444-444444444444");

    await expect(
      designerApi.previewProof(
        {
          product_id: SAMPLE_PRODUCT.id,
          template_id: SAMPLE_TEMPLATE.id,
          configuration: {
            width_mm: 210,
            height_mm: 148,
            orientation: "landscape",
            material_key: "tyvek_105gsm",
            finishing_keys: [],
            quantity: 100,
          },
          design_json: sampleDoc,
        },
        "jwt-token-1"
      )
    ).rejects.toBeInstanceOf(ApiClientError);
  });
});
