"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Layers3,
  PackagePlus,
  Plus,
  RefreshCw,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/context/auth-context";
import { adminApi, ApiClientError, catalogApi } from "@/lib/api-client";
import {
  validateAdminDivisionInput,
  validateAdminProductInput,
  validateAdminTemplateInput,
} from "@/lib/admin-helpers";
import type {
  CatalogDivision,
  CatalogProductDetail,
  CatalogProductSummary,
} from "@/types/catalog";
import {
  PLACEHOLDER_ALIGNMENTS,
  PLACEHOLDER_FIELD_TYPES,
  PRICING_FORMULA_TYPES,
  PRODUCT_ORIENTATIONS,
  type PlaceholderAlign,
  type PlaceholderFieldType,
  type PricingFormulaType,
  type ProductOrientation,
} from "@/types/domain";
import { AdminShell } from "./admin-shell";

type CatalogTab = "divisions" | "products" | "templates";

/**
 * Admin Catalog, Division, Parameter-Driven Product & Template Manager (`/admin/catalog`).
 * Powers PRD §14 catalog extensibility cleanly without code edits or SKU duplication.
 */
export function AdminCatalogManager() {
  const { accessToken } = useAuth();

  const [activeTab, setActiveTab] = useState<CatalogTab>("divisions");
  const [divisions, setDivisions] = useState<CatalogDivision[]>([]);
  const [products, setProducts] = useState<CatalogProductSummary[]>([]);
  const [selectedProductDetail, setSelectedProductDetail] =
    useState<CatalogProductDetail | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Division editor state
  const [editingDivisionId, setEditingDivisionId] = useState<string | null>(null);
  const [divSlug, setDivSlug] = useState("");
  const [divName, setDivName] = useState("");
  const [divTagline, setDivTagline] = useState("");
  const [divDpi, setDivDpi] = useState("300");
  const [divBleed, setDivBleed] = useState("3");
  const [divSafe, setDivSafe] = useState("4");
  const [divCsv, setDivCsv] = useState(false);

  // Product editor state
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [prodDivisionSlug, setProdDivisionSlug] = useState("labels_stickers");
  const [prodSlug, setProdSlug] = useState("");
  const [prodName, setProdName] = useState("");
  const [prodSummary, setProdSummary] = useState("");
  const [prodFormula, setProdFormula] =
    useState<PricingFormulaType>("area_tiered");
  const [prodMinW, setProdMinW] = useState("20");
  const [prodMaxW, setProdMaxW] = useState("500");
  const [prodMinH, setProdMinH] = useState("20");
  const [prodMaxH, setProdMaxH] = useState("500");
  const [prodDefW, setProdDefW] = useState("100");
  const [prodDefH, setProdDefH] = useState("100");
  const [prodOrientation, setProdOrientation] =
    useState<ProductOrientation>("landscape");
  const [prodSetupFee, setProdSetupFee] = useState("5");
  const [prodUnitRate, setProdUnitRate] = useState("0.45");
  const [prodMatKey, setProdMatKey] = useState("matte_vinyl");
  const [prodMatLabel, setProdMatLabel] = useState("Matte Vinyl (100gsm)");
  const [prodMatRate, setProdMatRate] = useState("0.85");
  const [prodXeroAccount, setProdXeroAccount] = useState("200");
  const [prodXeroTax, setProdXeroTax] = useState("OUTPUT2");

  // Template creator state
  const [tplProductSlug, setTplProductSlug] = useState("");
  const [tplName, setTplName] = useState("");
  const [phKey, setPhKey] = useState("headline");
  const [phLabel, setPhLabel] = useState("Primary Headline");
  const [phType, setPhType] = useState<PlaceholderFieldType>("text");
  const [phX, setPhX] = useState("10");
  const [phY, setPhY] = useState("10");
  const [phW, setPhW] = useState("80");
  const [phH, setPhH] = useState("24");
  const [phMinPt, setPhMinPt] = useState("8");
  const [phMaxPt, setPhMaxPt] = useState("28");
  const [phShrink, setPhShrink] = useState(true);
  const [phAlign, setPhAlign] = useState<PlaceholderAlign>("center");

  const loadCatalog = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const [divRes, prodRes] = await Promise.all([
        catalogApi.listDivisions({ ...(signal ? { signal } : {}) }),
        catalogApi.listProducts(undefined, { ...(signal ? { signal } : {}) }),
      ]);
      setDivisions(divRes.items);
      setProducts(prodRes.items);
      const firstDiv = divRes.items[0]?.slug;
      const firstProd = prodRes.items[0]?.slug;
      if (firstDiv) {
        setProdDivisionSlug((prev) => prev || firstDiv);
      }
      if (firstProd) {
        setTplProductSlug((prev) => prev || firstProd);
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to load catalog records."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadCatalog(controller.signal);
    return () => controller.abort();
  }, [loadCatalog]);

  useEffect(() => {
    if (!tplProductSlug) {
      setSelectedProductDetail(null);
      return;
    }
    const controller = new AbortController();
    catalogApi
      .getProductBySlug(tplProductSlug, { signal: controller.signal })
      .then((res) => setSelectedProductDetail(res.product))
      .catch(() => setSelectedProductDetail(null));
    return () => controller.abort();
  }, [tplProductSlug]);

  const startEditDivision = (div: CatalogDivision): void => {
    setEditingDivisionId(div.id);
    setDivSlug(div.slug);
    setDivName(div.name);
    setDivTagline(div.tagline ?? "");
    setDivDpi(String(div.default_dpi));
    setDivBleed(String(div.default_bleed_mm));
    setDivSafe(String(div.default_safe_margin_mm));
    setDivCsv(div.supports_csv_merge);
    setSuccessMsg(null);
    setError(null);
  };

  const resetDivisionForm = (): void => {
    setEditingDivisionId(null);
    setDivSlug("");
    setDivName("");
    setDivTagline("");
    setDivDpi("300");
    setDivBleed("3");
    setDivSafe("4");
    setDivCsv(false);
  };

  const handleSaveDivision = async (
    event: React.FormEvent<HTMLFormElement>
  ): Promise<void> => {
    event.preventDefault();
    if (!accessToken) {
      return;
    }
    const validated = validateAdminDivisionInput({
      slug: divSlug,
      name: divName,
      tagline: divTagline || undefined,
      default_dpi: Number(divDpi),
      default_bleed_mm: Number(divBleed),
      default_safe_margin_mm: Number(divSafe),
      supports_csv_merge: divCsv,
      sort_order: divisions.length + 1,
      is_active: true,
    });

    if (!validated.ok) {
      setError(validated.error);
      return;
    }

    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      if (editingDivisionId) {
        const res = await adminApi.updateDivision(
          editingDivisionId,
          {
            name: validated.data.name,
            tagline: validated.data.tagline,
            default_dpi: validated.data.default_dpi,
            default_bleed_mm: validated.data.default_bleed_mm,
            default_safe_margin_mm: validated.data.default_safe_margin_mm,
            supports_csv_merge: validated.data.supports_csv_merge,
          },
          accessToken
        );
        setSuccessMsg(`Updated division '${res.division.name}'.`);
      } else {
        const res = await adminApi.createDivision(validated.data, accessToken);
        setSuccessMsg(`Created division '${res.division.name}'.`);
      }
      resetDivisionForm();
      await loadCatalog();
    } catch (err: unknown) {
      setError(
        err instanceof ApiClientError ? err.message : "Failed saving division."
      );
    } finally {
      setSaving(false);
    }
  };

  const startEditProduct = (prod: CatalogProductSummary): void => {
    setEditingProductId(prod.id);
    setProdDivisionSlug(prod.division.slug);
    setProdSlug(prod.slug);
    setProdName(prod.name);
    setProdSummary(prod.summary ?? "");
    setProdFormula(prod.pricing_formula_type);
    setProdMinW(String(prod.min_width_mm));
    setProdMaxW(String(prod.max_width_mm));
    setProdMinH(String(prod.min_height_mm));
    setProdMaxH(String(prod.max_height_mm));
    setProdDefW(String(prod.default_width_mm));
    setProdDefH(String(prod.default_height_mm));
    setProdOrientation(prod.allowed_orientations[0] ?? "landscape");
    setProdSetupFee(String(prod.base_setup_fee));
    setProdUnitRate(String(prod.base_unit_rate));
    const mat = prod.materials[0];
    if (mat) {
      setProdMatKey(mat.key);
      setProdMatLabel(mat.label);
      setProdMatRate(String(mat.rate_per_100cm2));
    }
    setSuccessMsg(null);
    setError(null);
  };

  const resetProductForm = (): void => {
    setEditingProductId(null);
    setProdSlug("");
    setProdName("");
    setProdSummary("");
  };

  const handleSaveProduct = async (
    event: React.FormEvent<HTMLFormElement>
  ): Promise<void> => {
    event.preventDefault();
    if (!accessToken) {
      return;
    }

    const validated = validateAdminProductInput({
      division_slug: prodDivisionSlug,
      slug: prodSlug,
      name: prodName,
      summary: prodSummary || undefined,
      pricing_formula_type: prodFormula,
      min_width_mm: Number(prodMinW),
      max_width_mm: Number(prodMaxW),
      min_height_mm: Number(prodMinH),
      max_height_mm: Number(prodMaxH),
      default_width_mm: Number(prodDefW),
      default_height_mm: Number(prodDefH),
      allowed_orientations: [prodOrientation],
      materials: [
        {
          key: prodMatKey,
          label: prodMatLabel,
          multiplier: 1,
          rate_per_100cm2: Number(prodMatRate),
        },
      ],
      pricing_tiers: [
        { min_qty: 1, max_qty: 24, discount_percent: 0 },
        { min_qty: 25, max_qty: 99, discount_percent: 10 },
        { min_qty: 100, max_qty: null, discount_percent: 18 },
      ],
      base_setup_fee: Number(prodSetupFee),
      base_unit_rate: Number(prodUnitRate),
      xero_account_code: prodXeroAccount,
      xero_tax_type: prodXeroTax,
      is_active: true,
    });

    if (!validated.ok) {
      setError(validated.error);
      return;
    }

    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      if (editingProductId) {
        const res = await adminApi.updateProduct(
          editingProductId,
          {
            name: validated.data.name,
            summary: validated.data.summary,
            min_width_mm: validated.data.min_width_mm,
            max_width_mm: validated.data.max_width_mm,
            min_height_mm: validated.data.min_height_mm,
            max_height_mm: validated.data.max_height_mm,
            default_width_mm: validated.data.default_width_mm,
            default_height_mm: validated.data.default_height_mm,
            base_setup_fee: validated.data.base_setup_fee,
            base_unit_rate: validated.data.base_unit_rate,
          },
          accessToken
        );
        setSuccessMsg(`Updated SKU-less product '${res.product.name}'.`);
      } else {
        const res = await adminApi.createProduct(validated.data, accessToken);
        setSuccessMsg(`Created SKU-less product '${res.product.name}'.`);
      }
      resetProductForm();
      await loadCatalog();
    } catch (err: unknown) {
      setError(
        err instanceof ApiClientError ? err.message : "Failed saving product."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCreateTemplate = async (
    event: React.FormEvent<HTMLFormElement>
  ): Promise<void> => {
    event.preventDefault();
    if (!accessToken) {
      return;
    }

    const validated = validateAdminTemplateInput({
      product_slug: tplProductSlug,
      name: tplName,
      placeholders: [
        {
          key: phKey,
          label: phLabel,
          field_type: phType,
          x_mm: Number(phX),
          y_mm: Number(phY),
          width_mm: Number(phW),
          height_mm: Number(phH),
          shrink_to_fit: phShrink,
          min_font_size_pt: Number(phMinPt),
          max_font_size_pt: Number(phMaxPt),
          tracking_min_em: -0.04,
          tracking_max_em: 0.08,
          max_lines: 2,
          align: phAlign,
          font_family: "Space Grotesk",
          default_color: "#141413",
          required: true,
        },
      ],
    });

    if (!validated.ok) {
      setError(validated.error);
      return;
    }

    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await adminApi.createTemplate(validated.data, accessToken);
      setSuccessMsg(
        `Created template '${res.template.name}' with ${res.template.placeholders.length} placeholder rule(s).`
      );
      setTplName("");
      const detail = await catalogApi.getProductBySlug(tplProductSlug);
      setSelectedProductDetail(detail.product);
    } catch (err: unknown) {
      setError(
        err instanceof ApiClientError ? err.message : "Failed creating template."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell
      title="Catalog, Parameters & Templates"
      subtitle="Manage divisions, SKU-less parameter ranges, volume tiers, and printable placeholder rules without schema or code changes."
      actions={
        <Button
          variant="secondary"
          size="sm"
          onClick={() => void loadCatalog()}
          disabled={loading}
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reload Catalog</span>
        </Button>
      }
    >
      <div
        role="tablist"
        aria-label="Catalog management tabs"
        className="flex flex-wrap gap-2"
      >
        {(
          [
            { id: "divisions", label: `Divisions (${divisions.length})` },
            { id: "products", label: `SKU-less Products (${products.length})` },
            { id: "templates", label: "Templates & Placeholders" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={activeTab === tab.id}
            onClick={() => {
              setActiveTab(tab.id);
              setError(null);
              setSuccessMsg(null);
            }}
            className={[
              "rounded-industrial border px-4 py-2 font-display text-xs font-medium transition-colors",
              activeTab === tab.id
                ? "border-accent bg-accent text-white"
                : "border-border bg-surface text-ink hover:border-ink/40",
            ].join(" ")}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-industrial border border-red-200 bg-[var(--color-status-error-bg)] px-4 py-3 text-sm text-[var(--color-status-error-ink)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      {successMsg ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-industrial border border-emerald-200 bg-[var(--color-status-success-bg)] px-4 py-3 text-sm text-[var(--color-status-success-ink)]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{successMsg}</span>
        </div>
      ) : null}

      {/* DIVISIONS TAB */}
      {activeTab === "divisions" ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            {divisions.map((div) => (
              <Card key={div.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-sm font-semibold text-ink">
                      {div.name}
                    </h2>
                    <Badge tone="neutral">{div.slug}</Badge>
                    {div.supports_csv_merge ? (
                      <Badge tone="accent">CSV Ready</Badge>
                    ) : null}
                  </div>
                  <p className="font-mono text-xs text-muted tabular-nums">
                    {div.default_dpi} DPI · {div.default_bleed_mm} mm bleed ·{" "}
                    {div.default_safe_margin_mm} mm safe · {div.product_count} products
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => startEditDivision(div)}
                >
                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Edit</span>
                </Button>
              </Card>
            ))}
          </div>

          <Card className="space-y-4 p-5 lg:col-span-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-display text-base font-semibold text-ink">
                <Layers3 className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>
                  {editingDivisionId ? "Edit Division Specs" : "Add New Division"}
                </span>
              </h2>
              {editingDivisionId ? (
                <Button variant="ghost" size="sm" onClick={resetDivisionForm}>
                  Cancel
                </Button>
              ) : null}
            </div>

            <form onSubmit={(e) => void handleSaveDivision(e)} className="space-y-3">
              <div>
                <label htmlFor="div-slug" className="mb-1 block text-xs font-medium text-ink">
                  Division Slug (snake_case)
                </label>
                <input
                  id="div-slug"
                  type="text"
                  required
                  disabled={Boolean(editingDivisionId)}
                  value={divSlug}
                  onChange={(e) => setDivSlug(e.target.value)}
                  placeholder="e.g. packaging_sleeves"
                  className="h-10 w-full rounded-industrial border border-border bg-surface px-3 font-mono text-xs text-ink disabled:bg-canvas"
                />
              </div>

              <div>
                <label htmlFor="div-name" className="mb-1 block text-xs font-medium text-ink">
                  Division Name
                </label>
                <input
                  id="div-name"
                  type="text"
                  required
                  value={divName}
                  onChange={(e) => setDivName(e.target.value)}
                  placeholder="e.g. Packaging Sleeves"
                  className="h-10 w-full rounded-industrial border border-border bg-surface px-3 text-sm text-ink"
                />
              </div>

              <div>
                <label htmlFor="div-tagline" className="mb-1 block text-xs font-medium text-ink">
                  Tagline
                </label>
                <input
                  id="div-tagline"
                  type="text"
                  value={divTagline}
                  onChange={(e) => setDivTagline(e.target.value)}
                  placeholder="Short commercial subtitle"
                  className="h-10 w-full rounded-industrial border border-border bg-surface px-3 text-sm text-ink"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label htmlFor="div-dpi" className="mb-1 block font-mono text-[10px] uppercase text-muted">
                    DPI
                  </label>
                  <input
                    id="div-dpi"
                    type="number"
                    min={72}
                    max={2400}
                    value={divDpi}
                    onChange={(e) => setDivDpi(e.target.value)}
                    className="h-9 w-full rounded-industrial border border-border bg-surface px-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="div-bleed" className="mb-1 block font-mono text-[10px] uppercase text-muted">
                    Bleed mm
                  </label>
                  <input
                    id="div-bleed"
                    type="number"
                    step="0.5"
                    min={0}
                    max={50}
                    value={divBleed}
                    onChange={(e) => setDivBleed(e.target.value)}
                    className="h-9 w-full rounded-industrial border border-border bg-surface px-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="div-safe" className="mb-1 block font-mono text-[10px] uppercase text-muted">
                    Safe mm
                  </label>
                  <input
                    id="div-safe"
                    type="number"
                    step="0.5"
                    min={0}
                    max={50}
                    value={divSafe}
                    onChange={(e) => setDivSafe(e.target.value)}
                    className="h-9 w-full rounded-industrial border border-border bg-surface px-2 font-mono text-xs"
                  />
                </div>
              </div>

              <label
                htmlFor="div-supports-csv"
                className="inline-flex cursor-pointer items-center gap-2 text-xs text-ink"
              >
                <input
                  id="div-supports-csv"
                  name="supports_csv_merge"
                  type="checkbox"
                  checked={divCsv}
                  onChange={(e) => setDivCsv(e.target.checked)}
                  className="h-4 w-4 rounded border-border accent-accent"
                />
                <span>Supports CSV Variable-Data Merge</span>
              </label>

              <Button type="submit" variant="primary" size="md" className="w-full" loading={saving}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{editingDivisionId ? "Save Division Updates" : "Create Division"}</span>
              </Button>
            </form>
          </Card>
        </div>
      ) : null}

      {/* PRODUCTS TAB */}
      {activeTab === "products" ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            {products.map((prod) => (
              <Card key={prod.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-sm font-semibold text-ink">
                      {prod.name}
                    </h2>
                    <Badge tone="neutral">{prod.division.name}</Badge>
                    <Badge tone="accent">{prod.pricing_formula_type}</Badge>
                  </div>
                  <p className="font-mono text-xs text-muted tabular-nums">
                    {prod.min_width_mm}–{prod.max_width_mm} × {prod.min_height_mm}–
                    {prod.max_height_mm} mm · Setup £{prod.base_setup_fee.toFixed(2)} · Unit £
                    {prod.base_unit_rate.toFixed(2)} · {prod.pricing_tiers.length} tiers
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => startEditProduct(prod)}
                >
                  <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Edit</span>
                </Button>
              </Card>
            ))}
          </div>

          <Card className="space-y-4 p-5 lg:col-span-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-display text-base font-semibold text-ink">
                <PackagePlus className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>
                  {editingProductId ? "Edit Product Bounds" : "New SKU-less Product"}
                </span>
              </h2>
              {editingProductId ? (
                <Button variant="ghost" size="sm" onClick={resetProductForm}>
                  Cancel
                </Button>
              ) : null}
            </div>

            <form onSubmit={(e) => void handleSaveProduct(e)} className="space-y-3">
              <div>
                <label htmlFor="prod-division" className="mb-1 block text-xs font-medium text-ink">
                  Division
                </label>
                <select
                  id="prod-division"
                  value={prodDivisionSlug}
                  disabled={Boolean(editingProductId)}
                  onChange={(e) => setProdDivisionSlug(e.target.value)}
                  className="h-10 w-full rounded-industrial border border-border bg-surface px-2.5 text-sm text-ink disabled:bg-canvas"
                >
                  {divisions.map((div) => (
                    <option key={div.id} value={div.slug}>
                      {div.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <label htmlFor="prod-slug" className="mb-1 block text-xs font-medium text-ink">
                    Slug (kebab-case)
                  </label>
                  <input
                    id="prod-slug"
                    type="text"
                    required
                    disabled={Boolean(editingProductId)}
                    value={prodSlug}
                    onChange={(e) => setProdSlug(e.target.value)}
                    placeholder="custom-poly-tags"
                    className="h-10 w-full rounded-industrial border border-border bg-surface px-2.5 font-mono text-xs disabled:bg-canvas"
                  />
                </div>
                <div>
                  <label htmlFor="prod-formula" className="mb-1 block text-xs font-medium text-ink">
                    Pricing Formula
                  </label>
                  <select
                    id="prod-formula"
                    value={prodFormula}
                    disabled={Boolean(editingProductId)}
                    onChange={(e) => setProdFormula(e.target.value as PricingFormulaType)}
                    className="h-10 w-full rounded-industrial border border-border bg-surface px-2 font-mono text-xs disabled:bg-canvas"
                  >
                    {PRICING_FORMULA_TYPES.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="prod-name" className="mb-1 block text-xs font-medium text-ink">
                  Product Name
                </label>
                <input
                  id="prod-name"
                  type="text"
                  required
                  value={prodName}
                  onChange={(e) => setProdName(e.target.value)}
                  placeholder="Custom Poly Event Tags"
                  className="h-10 w-full rounded-industrial border border-border bg-surface px-3 text-sm"
                />
              </div>

              <div>
                <label htmlFor="prod-summary" className="mb-1 block text-xs font-medium text-ink">
                  Summary
                </label>
                <input
                  id="prod-summary"
                  type="text"
                  value={prodSummary}
                  onChange={(e) => setProdSummary(e.target.value)}
                  placeholder="Weatherproof print specification"
                  className="h-10 w-full rounded-industrial border border-border bg-surface px-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-3 gap-2 font-mono text-[10px] uppercase text-muted">
                <div>
                  <label htmlFor="prod-min-w" className="mb-1 block">Min W</label>
                  <input id="prod-min-w" type="number" value={prodMinW} onChange={(e) => setProdMinW(e.target.value)} className="h-9 w-full rounded-industrial border border-border bg-surface px-2 text-xs text-ink" />
                </div>
                <div>
                  <label htmlFor="prod-def-w" className="mb-1 block">Def W</label>
                  <input id="prod-def-w" type="number" value={prodDefW} onChange={(e) => setProdDefW(e.target.value)} className="h-9 w-full rounded-industrial border border-border bg-surface px-2 text-xs text-ink" />
                </div>
                <div>
                  <label htmlFor="prod-max-w" className="mb-1 block">Max W</label>
                  <input id="prod-max-w" type="number" value={prodMaxW} onChange={(e) => setProdMaxW(e.target.value)} className="h-9 w-full rounded-industrial border border-border bg-surface px-2 text-xs text-ink" />
                </div>
                <div>
                  <label htmlFor="prod-min-h" className="mb-1 block">Min H</label>
                  <input id="prod-min-h" type="number" value={prodMinH} onChange={(e) => setProdMinH(e.target.value)} className="h-9 w-full rounded-industrial border border-border bg-surface px-2 text-xs text-ink" />
                </div>
                <div>
                  <label htmlFor="prod-def-h" className="mb-1 block">Def H</label>
                  <input id="prod-def-h" type="number" value={prodDefH} onChange={(e) => setProdDefH(e.target.value)} className="h-9 w-full rounded-industrial border border-border bg-surface px-2 text-xs text-ink" />
                </div>
                <div>
                  <label htmlFor="prod-max-h" className="mb-1 block">Max H</label>
                  <input id="prod-max-h" type="number" value={prodMaxH} onChange={(e) => setProdMaxH(e.target.value)} className="h-9 w-full rounded-industrial border border-border bg-surface px-2 text-xs text-ink" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="prod-setup" className="mb-1 block font-mono text-[10px] uppercase text-muted">Setup Fee (£)</label>
                  <input id="prod-setup" type="number" step="0.01" value={prodSetupFee} onChange={(e) => setProdSetupFee(e.target.value)} className="h-9 w-full rounded-industrial border border-border bg-surface px-2 font-mono text-xs" />
                </div>
                <div>
                  <label htmlFor="prod-unit" className="mb-1 block font-mono text-[10px] uppercase text-muted">Unit Rate (£)</label>
                  <input id="prod-unit" type="number" step="0.01" value={prodUnitRate} onChange={(e) => setProdUnitRate(e.target.value)} className="h-9 w-full rounded-industrial border border-border bg-surface px-2 font-mono text-xs" />
                </div>
              </div>

              {!editingProductId ? (
                <div className="space-y-2 border-t border-border pt-2">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="prod-orient" className="mb-1 block text-xs text-muted">Default Orientation</label>
                      <select
                        id="prod-orient"
                        value={prodOrientation}
                        onChange={(e) => setProdOrientation(e.target.value as ProductOrientation)}
                        className="h-9 w-full rounded-industrial border border-border bg-surface px-2 font-mono text-xs"
                      >
                        {PRODUCT_ORIENTATIONS.map((o) => (
                          <option key={o} value={o}>{o}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="prod-xero" className="mb-1 block text-xs text-muted">Xero Account / Tax</label>
                      <div className="flex gap-1">
                        <input id="prod-xero" type="text" value={prodXeroAccount} onChange={(e) => setProdXeroAccount(e.target.value)} className="h-9 w-1/2 rounded-industrial border border-border px-2 font-mono text-xs" />
                        <input aria-label="Xero tax type" type="text" value={prodXeroTax} onChange={(e) => setProdXeroTax(e.target.value)} className="h-9 w-1/2 rounded-industrial border border-border px-2 font-mono text-xs" />
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label htmlFor="mat-key" className="mb-1 block font-mono text-[10px] uppercase text-muted">Material Key</label>
                      <input id="mat-key" type="text" value={prodMatKey} onChange={(e) => setProdMatKey(e.target.value)} className="h-9 w-full rounded-industrial border border-border px-2 font-mono text-xs" />
                    </div>
                    <div>
                      <label htmlFor="mat-label" className="mb-1 block font-mono text-[10px] uppercase text-muted">Label</label>
                      <input id="mat-label" type="text" value={prodMatLabel} onChange={(e) => setProdMatLabel(e.target.value)} className="h-9 w-full rounded-industrial border border-border px-2 text-xs" />
                    </div>
                    <div>
                      <label htmlFor="mat-rate" className="mb-1 block font-mono text-[10px] uppercase text-muted">Rate/100cm²</label>
                      <input id="mat-rate" type="number" step="0.01" value={prodMatRate} onChange={(e) => setProdMatRate(e.target.value)} className="h-9 w-full rounded-industrial border border-border px-2 font-mono text-xs" />
                    </div>
                  </div>
                </div>
              ) : null}

              <Button type="submit" variant="primary" size="md" className="w-full" loading={saving}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{editingProductId ? "Save Product Parameters" : "Create SKU-less Product"}</span>
              </Button>
            </form>
          </Card>
        </div>
      ) : null}

      {/* TEMPLATES TAB */}
      {activeTab === "templates" ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <Card className="p-4">
              <label htmlFor="tpl-inspect-product" className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted">
                Select Product to Inspect Templates
              </label>
              <select
                id="tpl-inspect-product"
                value={tplProductSlug}
                onChange={(e) => setTplProductSlug(e.target.value)}
                className="h-10 w-full rounded-industrial border border-border bg-surface px-3 text-sm text-ink"
              >
                {products.map((prod) => (
                  <option key={prod.id} value={prod.slug}>
                    {prod.name} ({prod.division.name})
                  </option>
                ))}
              </select>
            </Card>

            {selectedProductDetail?.templates.map((tpl) => (
              <Card key={tpl.id} className="space-y-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-semibold text-ink">
                    {tpl.name}
                  </h3>
                  <Badge tone="neutral">
                    {tpl.placeholders.length} placeholder
                    {tpl.placeholders.length === 1 ? "" : "s"}
                  </Badge>
                </div>
                <div className="space-y-2">
                  {tpl.placeholders.map((ph) => (
                    <div
                      key={ph.id}
                      className="rounded-industrial border border-border bg-canvas px-3 py-2 font-mono text-[11px]"
                    >
                      <span className="font-semibold text-ink">{ph.key}</span> ({ph.field_type}) ·
                      box ({ph.x_mm}, {ph.y_mm}) {ph.width_mm}×{ph.height_mm} mm · font{" "}
                      {ph.min_font_size_pt}–{ph.max_font_size_pt} pt ·{" "}
                      {ph.shrink_to_fit ? "shrink-to-fit" : "fixed"}
                    </div>
                  ))}
                </div>
              </Card>
            ))}
          </div>

          <Card className="space-y-4 p-5 lg:col-span-5">
            <h2 className="font-display text-base font-semibold text-ink">
              Add Template & Placeholder Fitting Rule
            </h2>
            <form onSubmit={(e) => void handleCreateTemplate(e)} className="space-y-3">
              <div>
                <label htmlFor="tpl-name" className="mb-1 block text-xs font-medium text-ink">
                  Template Name
                </label>
                <input
                  id="tpl-name"
                  type="text"
                  required
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  placeholder="2026 Championship Layout"
                  className="h-10 w-full rounded-industrial border border-border bg-surface px-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="ph-key" className="mb-1 block font-mono text-[10px] uppercase text-muted">Placeholder Key</label>
                  <input id="ph-key" type="text" value={phKey} onChange={(e) => setPhKey(e.target.value)} className="h-9 w-full rounded-industrial border border-border px-2 font-mono text-xs" />
                </div>
                <div>
                  <label htmlFor="ph-label" className="mb-1 block font-mono text-[10px] uppercase text-muted">Label</label>
                  <input id="ph-label" type="text" value={phLabel} onChange={(e) => setPhLabel(e.target.value)} className="h-9 w-full rounded-industrial border border-border px-2 text-xs" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="ph-type" className="mb-1 block font-mono text-[10px] uppercase text-muted">Field Type</label>
                  <select id="ph-type" value={phType} onChange={(e) => setPhType(e.target.value as PlaceholderFieldType)} className="h-9 w-full rounded-industrial border border-border bg-surface px-2 font-mono text-xs">
                    {PLACEHOLDER_FIELD_TYPES.map((ft) => (
                      <option key={ft} value={ft}>{ft}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="ph-align" className="mb-1 block font-mono text-[10px] uppercase text-muted">Align</label>
                  <select id="ph-align" value={phAlign} onChange={(e) => setPhAlign(e.target.value as PlaceholderAlign)} className="h-9 w-full rounded-industrial border border-border bg-surface px-2 font-mono text-xs">
                    {PLACEHOLDER_ALIGNMENTS.map((a) => (
                      <option key={a} value={a}>{a}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2 font-mono text-[10px] uppercase text-muted">
                <div>
                  <label htmlFor="ph-x" className="mb-1 block">X mm</label>
                  <input id="ph-x" type="number" value={phX} onChange={(e) => setPhX(e.target.value)} className="h-9 w-full rounded-industrial border border-border px-2 text-xs text-ink" />
                </div>
                <div>
                  <label htmlFor="ph-y" className="mb-1 block">Y mm</label>
                  <input id="ph-y" type="number" value={phY} onChange={(e) => setPhY(e.target.value)} className="h-9 w-full rounded-industrial border border-border px-2 text-xs text-ink" />
                </div>
                <div>
                  <label htmlFor="ph-w" className="mb-1 block">W mm</label>
                  <input id="ph-w" type="number" value={phW} onChange={(e) => setPhW(e.target.value)} className="h-9 w-full rounded-industrial border border-border px-2 text-xs text-ink" />
                </div>
                <div>
                  <label htmlFor="ph-h" className="mb-1 block">H mm</label>
                  <input id="ph-h" type="number" value={phH} onChange={(e) => setPhH(e.target.value)} className="h-9 w-full rounded-industrial border border-border px-2 text-xs text-ink" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="ph-min-pt" className="mb-1 block font-mono text-[10px] uppercase text-muted">Min Font pt</label>
                  <input id="ph-min-pt" type="number" value={phMinPt} onChange={(e) => setPhMinPt(e.target.value)} className="h-9 w-full rounded-industrial border border-border px-2 font-mono text-xs" />
                </div>
                <div>
                  <label htmlFor="ph-max-pt" className="mb-1 block font-mono text-[10px] uppercase text-muted">Max Font pt</label>
                  <input id="ph-max-pt" type="number" value={phMaxPt} onChange={(e) => setPhMaxPt(e.target.value)} className="h-9 w-full rounded-industrial border border-border px-2 font-mono text-xs" />
                </div>
              </div>

              <label
                htmlFor="ph-shrink-to-fit"
                className="inline-flex cursor-pointer items-center gap-2 text-xs text-ink"
              >
                <input
                  id="ph-shrink-to-fit"
                  name="shrink_to_fit"
                  type="checkbox"
                  checked={phShrink}
                  onChange={(e) => setPhShrink(e.target.checked)}
                  className="h-4 w-4 rounded border-border accent-accent"
                />
                <span>Enable Shrink-to-Fit Fitting Rule</span>
              </label>

              <Button type="submit" variant="primary" size="md" className="w-full" loading={saving}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Create Template</span>
              </Button>
            </form>
          </Card>
        </div>
      ) : null}
    </AdminShell>
  );
}
