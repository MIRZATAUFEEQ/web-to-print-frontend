"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  FolderOpen,
  Loader2,
  Paintbrush,
  Save,
  Upload,
} from "lucide-react";
import { ArtworkUploaderPanel } from "@/components/designer/artwork-uploader-panel";
import { DesignerCanvas } from "@/components/designer/designer-canvas";
import { DesignerInspector } from "@/components/designer/designer-inspector";
import { ProofPreviewModal } from "@/components/designer/proof-preview-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/auth-context";
import { ApiClientError, catalogApi, designerApi, proofsApi } from "@/lib/api-client";
import { loadPendingConfiguratorState } from "@/lib/configurator-helpers";
import {
  clampElementInsideSafeBounds,
  validateDesignerDocumentBounds,
} from "@/lib/designer-bounds";
import {
  buildInitialDocumentFromTemplate,
  savePendingCheckoutSelection,
} from "@/lib/designer-helpers";
import type {
  CatalogProductDetail,
  CatalogProductSummary,
} from "@/types/catalog";
import type {
  DesignerWorkflowMode,
  ProofPreviewResult,
  SavedDesignConfiguration,
  SavedDesignView,
  UploadedArtworkResult,
} from "@/types/designer";
import type { DesignerDocument, DesignerElement } from "@/types/domain";

function extractCanvasBackground(canvasConfig: unknown): string {
  if (typeof canvasConfig !== "object" || canvasConfig === null || Array.isArray(canvasConfig)) {
    return "#FFFFFF";
  }
  const color = (canvasConfig as Record<string, unknown>).background_color;
  return typeof color === "string" && /^#[0-9a-fA-F]{3,8}$/.test(color.trim())
    ? color.trim()
    : "#FFFFFF";
}

function buildConfigFromParams(
  product: CatalogProductSummary,
  rawParams: {
    widthMm?: string | null;
    heightMm?: string | null;
    orientation?: string | null;
    material?: string | null;
    finishing?: string | null;
    qty?: string | null;
  }
): SavedDesignConfiguration {
  const parsedW = Number(rawParams.widthMm);
  const parsedH = Number(rawParams.heightMm);
  const parsedQty = Number(rawParams.qty);

  const width_mm =
    Number.isFinite(parsedW) &&
    parsedW >= product.min_width_mm &&
    parsedW <= product.max_width_mm
      ? parsedW
      : product.default_width_mm;

  const height_mm =
    Number.isFinite(parsedH) &&
    parsedH >= product.min_height_mm &&
    parsedH <= product.max_height_mm
      ? parsedH
      : product.default_height_mm;

  const orientation =
    rawParams.orientation &&
    product.allowed_orientations.some((o) => o === rawParams.orientation)
      ? (rawParams.orientation as SavedDesignConfiguration["orientation"])
      : product.allowed_orientations[0] ?? "landscape";

  const material_key =
    rawParams.material && product.materials.some((m) => m.key === rawParams.material)
      ? rawParams.material
      : product.materials[0]?.key ?? "";

  const validFinishingSet = new Set(product.finishing_options.map((f) => f.key));
  const finishing_keys = rawParams.finishing
    ? rawParams.finishing
        .split(",")
        .map((k) => k.trim())
        .filter((k) => validFinishingSet.has(k))
    : [];

  const quantity =
    Number.isInteger(parsedQty) && parsedQty >= 1 ? parsedQty : 50;

  return {
    width_mm,
    height_mm,
    orientation,
    material_key,
    finishing_keys,
    quantity,
  };
}

/**
 * Interactive Web-to-Print Designer & Finished Artwork Upload Workspace (`/designer`).
 */
export function DesignerWorkspace() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { accessToken } = useAuth();
  const orderIdParam = searchParams.get("orderId");
  const orderItemIdParam = searchParams.get("itemId");
  const initialDesignIdParam = searchParams.get("designId");

  const [booting, setBooting] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);

  const [availableProducts, setAvailableProducts] = useState<CatalogProductSummary[]>([]);
  const [productDetail, setProductDetail] = useState<CatalogProductDetail | null>(null);
  const [configuration, setConfiguration] = useState<SavedDesignConfiguration | null>(null);
  const [document, setDocument] = useState<DesignerDocument | null>(null);
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);

  const [mode, setMode] = useState<DesignerWorkflowMode>("design");
  const [activeDesignId, setActiveDesignId] = useState<string | null>(null);
  const [designName, setDesignName] = useState("Custom Print Design");
  const [savedDesigns, setSavedDesigns] = useState<SavedDesignView[]>([]);

  const [uploadedArtwork, setUploadedArtwork] = useState<UploadedArtworkResult | null>(null);
  const [uploadedArtworkPath, setUploadedArtworkPath] = useState<string | null>(null);
  const [logoSignedUrls, setLogoSignedUrls] = useState<Record<string, string>>({});

  const [uploadingArtwork, setUploadingArtwork] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [checkoutReadyNotice, setCheckoutReadyNotice] = useState<string | null>(null);

  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewResult, setPreviewResult] = useState<ProofPreviewResult | null>(null);

  const hydrateWorkspace = useCallback(async () => {
    if (!accessToken) {
      return;
    }

    setBooting(true);
    setBootError(null);

    try {
      const paramDesignId = searchParams.get("designId");
      const paramProductSlug = searchParams.get("productSlug");
      const paramProductId = searchParams.get("productId");
      const paramMode = searchParams.get("mode");
      const pendingConfig = loadPendingConfiguratorState();

      const [productsRes, savedList] = await Promise.all([
        catalogApi.listProducts(),
        designerApi.listDesigns(accessToken).catch(() => [] as SavedDesignView[]),
      ]);

      setAvailableProducts(productsRes.items);
      setSavedDesigns(savedList);

      if (paramDesignId) {
        const saved = await designerApi.getDesignById(paramDesignId, accessToken);
        const matchedProduct = productsRes.items.find((p) => p.id === saved.product_id);
        if (!matchedProduct) {
          throw new Error("The product linked to this saved design is unavailable.");
        }
        const { product } = await catalogApi.getProductBySlug(matchedProduct.slug);

        setProductDetail(product);
        setConfiguration(saved.configuration);
        setDocument(saved.design_json);
        setSelectedElementId(saved.design_json.elements[0]?.id ?? null);
        setActiveDesignId(saved.id);
        setDesignName(saved.name);
        setUploadedArtworkPath(saved.uploaded_artwork_path);

        if (saved.uploaded_artwork_path && saved.uploaded_artwork_signed_url) {
          setLogoSignedUrls((prev) => ({
            ...prev,
            [saved.uploaded_artwork_path as string]: saved.uploaded_artwork_signed_url as string,
          }));
        }

        const hasLogoOnly =
          saved.uploaded_artwork_path &&
          saved.design_json.elements.every((el) => el.type === "logo");
        setMode(hasLogoOnly ? "upload" : "design");
        return;
      }

      const productByIdSlug = paramProductId
        ? productsRes.items.find((p) => p.id === paramProductId)?.slug
        : undefined;
      const targetSlug =
        paramProductSlug ??
        productByIdSlug ??
        pendingConfig?.productSlug ??
        productsRes.items[0]?.slug;
      if (!targetSlug) {
        throw new Error("No active products are configured yet.");
      }

      const { product } = await catalogApi.getProductBySlug(targetSlug);
      const nextConfig = buildConfigFromParams(product, {
        widthMm:
          searchParams.get("widthMm") ??
          (pendingConfig ? String(pendingConfig.widthMm) : null),
        heightMm:
          searchParams.get("heightMm") ??
          (pendingConfig ? String(pendingConfig.heightMm) : null),
        orientation:
          searchParams.get("orientation") ?? pendingConfig?.orientation ?? null,
        material:
          searchParams.get("material") ?? pendingConfig?.materialKey ?? null,
        finishing:
          searchParams.get("finishing") ??
          (pendingConfig ? pendingConfig.finishingKeys.join(",") : null),
        qty:
          searchParams.get("qty") ??
          (pendingConfig ? String(pendingConfig.quantity) : null),
      });

      const defaultTemplate = product.templates[0] ?? null;
      const initialDoc = buildInitialDocumentFromTemplate({
        product,
        template: defaultTemplate,
        width_mm: nextConfig.width_mm,
        height_mm: nextConfig.height_mm,
      });

      setProductDetail(product);
      setConfiguration(nextConfig);
      setDocument(initialDoc);
      setSelectedElementId(initialDoc.elements[0]?.id ?? null);
      setActiveDesignId(null);
      setDesignName(`${product.name} — ${nextConfig.width_mm}×${nextConfig.height_mm}mm`);
      setUploadedArtwork(null);
      setUploadedArtworkPath(null);

      const resolvedMode =
        paramMode ?? pendingConfig?.mode ?? "design";
      setMode(resolvedMode === "upload" ? "upload" : "design");
    } catch (err: unknown) {
      setBootError(
        err instanceof Error
          ? err.message
          : "Failed to initialize designer workspace"
      );
    } finally {
      setBooting(false);
    }
  }, [accessToken, searchParams]);

  useEffect(() => {
    void hydrateWorkspace();
  }, [hydrateWorkspace]);

  const activeTemplate = useMemo(() => {
    if (!productDetail || !document?.template_id) {
      return productDetail?.templates[0] ?? null;
    }
    return (
      productDetail.templates.find((tpl) => tpl.id === document.template_id) ?? null
    );
  }, [document?.template_id, productDetail]);

  const activePlaceholders = useMemo(
    () => activeTemplate?.placeholders ?? [],
    [activeTemplate]
  );

  const boundsEvaluation = useMemo(() => {
    if (!document) {
      return null;
    }
    return validateDesignerDocumentBounds({
      document,
      placeholders: activePlaceholders,
    });
  }, [activePlaceholders, document]);

  const handleElementChange = useCallback(
    (updated: DesignerElement) => {
      setDocument((prev) => {
        if (!prev) {
          return prev;
        }
        return {
          ...prev,
          elements: prev.elements.map((el) =>
            el.id === updated.id ? updated : el
          ),
        };
      });
      setStatusMessage(null);
      setActionError(null);
    },
    []
  );

  function handleSelectTemplate(templateId: string) {
    if (!productDetail || !configuration) {
      return;
    }
    const chosen = productDetail.templates.find((t) => t.id === templateId) ?? null;
    const rebuilt = buildInitialDocumentFromTemplate({
      product: productDetail,
      template: chosen,
      width_mm: configuration.width_mm,
      height_mm: configuration.height_mm,
    });
    setDocument(rebuilt);
    setSelectedElementId(rebuilt.elements[0]?.id ?? null);
    setStatusMessage(`Loaded template "${chosen?.name ?? "Blank"}"`);
    setActionError(null);
  }

  function handleAddTextElement() {
    if (!document) {
      return;
    }
    const id = `el-text-${Date.now().toString(36).slice(-4)}`;
    const newEl: DesignerElement = {
      id,
      type: "text",
      x_mm: document.safe_margin_mm + 4,
      y_mm: document.safe_margin_mm + 4,
      width_mm: Math.max(16, Math.round(document.width_mm * 0.45)),
      height_mm: Math.max(10, Math.round(Math.min(18, document.height_mm * 0.2))),
      rotation_deg: 0,
      text: "NEW TEXT LINE",
      font_family: "Inter",
      font_size_pt: 16,
      tracking_em: 0,
      color: "#141413",
      align: "center",
    };

    const { element: clamped } = clampElementInsideSafeBounds(newEl, document);
    setDocument({
      ...document,
      elements: [...document.elements, clamped],
    });
    setSelectedElementId(clamped.id);
    setActionError(null);
  }

  async function handleUploadLogoForCanvas(file: File) {
    if (!accessToken || !document) {
      return;
    }

    setUploadingLogo(true);
    setActionError(null);
    try {
      const uploaded = await designerApi.uploadArtwork(file, accessToken);
      setUploadedArtwork(uploaded);
      setUploadedArtworkPath(uploaded.storage_path);
      if (uploaded.signed_url) {
        setLogoSignedUrls((prev) => ({
          ...prev,
          [uploaded.storage_path]: uploaded.signed_url as string,
        }));
      }

      const selected = document.elements.find((e) => e.id === selectedElementId);
      if (selected && selected.type === "logo") {
        handleElementChange({ ...selected, asset_path: uploaded.storage_path });
      } else {
        const logoSlot = document.elements.find((e) => e.type === "logo");
        if (logoSlot) {
          handleElementChange({ ...logoSlot, asset_path: uploaded.storage_path });
          setSelectedElementId(logoSlot.id);
        } else {
          const boxSize = Math.max(12, Math.min(40, Math.round(document.width_mm * 0.25)));
          const added: DesignerElement = {
            id: `el-logo-${Date.now().toString(36).slice(-4)}`,
            type: "logo",
            x_mm: document.safe_margin_mm + 4,
            y_mm: document.safe_margin_mm + 4,
            width_mm: boxSize,
            height_mm: boxSize,
            rotation_deg: 0,
            asset_path: uploaded.storage_path,
          };
          const { element: clamped } = clampElementInsideSafeBounds(added, document);
          setDocument({ ...document, elements: [...document.elements, clamped] });
          setSelectedElementId(clamped.id);
        }
      }

      setStatusMessage(`Uploaded and placed "${uploaded.file_name}" safely inside printable zone.`);
    } catch (err: unknown) {
      setActionError(
        err instanceof ApiClientError
          ? err.message
          : "Logo upload failed. Please check file type and size."
      );
    } finally {
      setUploadingLogo(false);
    }
  }

  async function handleUploadFinishedArtwork(file: File) {
    if (!accessToken) {
      return;
    }

    setUploadingArtwork(true);
    setActionError(null);
    try {
      const uploaded = await designerApi.uploadArtwork(file, accessToken);
      setUploadedArtwork(uploaded);
      setUploadedArtworkPath(uploaded.storage_path);
      if (uploaded.signed_url) {
        setLogoSignedUrls((prev) => ({
          ...prev,
          [uploaded.storage_path]: uploaded.signed_url as string,
        }));
      }
      setStatusMessage(`Artwork "${uploaded.file_name}" validated and stored privately.`);
    } catch (err: unknown) {
      setActionError(
        err instanceof ApiClientError
          ? err.message
          : "Artwork upload failed."
      );
    } finally {
      setUploadingArtwork(false);
    }
  }

  function handleDeleteElement(id: string) {
    if (!document) {
      return;
    }
    const nextElements = document.elements.filter((e) => e.id !== id);
    setDocument({
      ...document,
      elements: nextElements,
    });
    if (selectedElementId === id) {
      setSelectedElementId(nextElements[0]?.id ?? null);
    }
  }

  async function handleOpenProofPreview() {
    if (!accessToken || !productDetail || !configuration || !document) {
      return;
    }

    setActionError(null);
    setPreviewError(null);

    if (mode === "upload" && !uploadedArtworkPath) {
      setActionError("Upload a finished PDF, SVG, AI, or PNG file before previewing proof.");
      return;
    }

    if (mode === "design" && boundsEvaluation && !boundsEvaluation.valid) {
      const firstIssue = boundsEvaluation.violations[0]?.message ?? "Fix layout bounds errors before previewing.";
      setActionError(firstIssue);
      return;
    }

    setPreviewOpen(true);
    setPreviewLoading(true);
    try {
      const proofDoc: DesignerDocument =
        mode === "upload"
          ? {
              ...document,
              template_id: null,
              elements: [
                {
                  id: "uploaded-artwork-master",
                  type: "logo",
                  x_mm: document.safe_margin_mm,
                  y_mm: document.safe_margin_mm,
                  width_mm: Math.max(8, document.width_mm - document.safe_margin_mm * 2),
                  height_mm: Math.max(8, document.height_mm - document.safe_margin_mm * 2),
                  rotation_deg: 0,
                  asset_path: uploadedArtworkPath ?? undefined,
                },
              ],
            }
          : document;

      const result = await designerApi.previewProof(
        {
          product_id: productDetail.id,
          template_id: proofDoc.template_id,
          configuration,
          design_json: proofDoc,
          uploaded_artwork_path: uploadedArtworkPath,
          include_png: true,
        },
        accessToken
      );
      setPreviewResult(result);
    } catch (err: unknown) {
      setPreviewError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to render server proof preview."
      );
    } finally {
      setPreviewLoading(false);
    }
  }

  async function persistCurrentDesign(): Promise<SavedDesignView | null> {
    if (!accessToken || !productDetail || !configuration || !document) {
      return null;
    }

    const trimmedName = designName.trim();
    if (trimmedName.length < 2) {
      setActionError("Enter a design title (at least 2 characters) before saving.");
      return null;
    }

    if (mode === "upload" && !uploadedArtworkPath) {
      setActionError("Upload finished artwork before saving this upload job.");
      return null;
    }

    if (mode === "design" && boundsEvaluation && !boundsEvaluation.valid) {
      setActionError(
        boundsEvaluation.violations[0]?.message ??
          "Fix safe-zone or placeholder bounds issues before saving."
      );
      return null;
    }

    const docToSave: DesignerDocument =
      mode === "upload"
        ? {
            ...document,
            template_id: null,
            elements: [
              {
                id: "uploaded-artwork-master",
                type: "logo",
                x_mm: document.safe_margin_mm,
                y_mm: document.safe_margin_mm,
                width_mm: Math.max(8, document.width_mm - document.safe_margin_mm * 2),
                height_mm: Math.max(8, document.height_mm - document.safe_margin_mm * 2),
                rotation_deg: 0,
                asset_path: uploadedArtworkPath ?? undefined,
              },
            ],
          }
        : document;

    setSaving(true);
    setActionError(null);
    setCheckoutReadyNotice(null);

    try {
      const saved = activeDesignId
        ? await designerApi.updateDesign(
            activeDesignId,
            {
              template_id: docToSave.template_id,
              name: trimmedName,
              configuration,
              design_json: docToSave,
              uploaded_artwork_path: uploadedArtworkPath,
            },
            accessToken
          )
        : await designerApi.createDesign(
            {
              product_id: productDetail.id,
              template_id: docToSave.template_id,
              name: trimmedName,
              configuration,
              design_json: docToSave,
              uploaded_artwork_path: uploadedArtworkPath,
            },
            accessToken
          );

      setActiveDesignId(saved.id);
      setDocument(saved.design_json);
      setSavedDesigns((prev) => [
        saved,
        ...prev.filter((existing) => existing.id !== saved.id),
      ]);
      setStatusMessage(
        orderIdParam
          ? `Design "${saved.name}" updated — order proof revision created.`
          : `Design "${saved.name}" saved cleanly to your account.`
      );
      setPreviewOpen(false);
      const nextQuery = new URLSearchParams({ designId: saved.id });
      if (orderIdParam) {
        nextQuery.set("orderId", orderIdParam);
      }
      if (orderItemIdParam) {
        nextQuery.set("itemId", orderItemIdParam);
      }
      router.replace(`/designer?${nextQuery.toString()}`);
      return saved;
    } catch (err: unknown) {
      setActionError(
        err instanceof ApiClientError
          ? err.message
          : "Failed to save design."
      );
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmitOrderProofRevision() {
    if (!accessToken || !orderIdParam) {
      return;
    }
    const wasAlreadyLinkedDesign = Boolean(initialDesignIdParam);
    const saved = await persistCurrentDesign();
    if (!saved) {
      return;
    }

    if (!wasAlreadyLinkedDesign) {
      setSaving(true);
      try {
        await proofsApi.createRevision(
          orderIdParam,
          {
            ...(orderItemIdParam ? { order_item_id: orderItemIdParam } : {}),
            saved_design_id: saved.id,
            design_json: saved.design_json,
            ...(saved.uploaded_artwork_path
              ? { uploaded_artwork_path: saved.uploaded_artwork_path }
              : {}),
            note: `Submitted revised artwork "${saved.name}" from designer`,
          },
          accessToken
        );
      } catch (err: unknown) {
        setActionError(
          err instanceof ApiClientError
            ? err.message
            : "Unable to create order proof revision."
        );
        setSaving(false);
        return;
      } finally {
        setSaving(false);
      }
    }

    router.push(`/orders/${encodeURIComponent(orderIdParam)}/proofs`);
  }

  async function handleProceedToCheckout() {
    if (!productDetail) {
      return;
    }
    const saved = await persistCurrentDesign();
    if (!saved) {
      return;
    }

    savePendingCheckoutSelection({
      design_id: saved.id,
      product_id: saved.product_id,
      product_slug: productDetail.slug,
      configuration: saved.configuration,
      uploaded_artwork_path: saved.uploaded_artwork_path,
    });

    setCheckoutReadyNotice(
      `Design "${saved.name}" saved — opening transactional checkout...`
    );
    router.push(`/checkout?designId=${encodeURIComponent(saved.id)}`);
  }

  if (booting) {
    return (
      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center justify-center px-4 py-16">
        <Card className="flex items-center gap-3 p-6">
          <Loader2 className="h-5 w-5 animate-spin text-accent" aria-hidden="true" />
          <span className="text-sm text-muted">
            Loading product rules, template bounds, and saved designs...
          </span>
        </Card>
      </main>
    );
  }

  if (bootError || !productDetail || !configuration || !document) {
    return (
      <main className="mx-auto w-full max-w-4xl px-4 py-12">
        <Card className="space-y-4 p-6">
          <Badge tone="error">Designer Load Error</Badge>
          <p className="text-sm text-ink">{bootError ?? "Unable to load product configuration."}</p>
          <Link href="/calculator">
            <Button variant="primary">Configure a Product First</Button>
          </Link>
        </Card>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6 sm:px-6 sm:py-8">
      {/* Top breadcrumb + saved designs switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {orderIdParam ? (
          <Link
            href={`/orders/${encodeURIComponent(orderIdParam)}/proofs`}
            className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-accent hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Order Proofs</span>
          </Link>
        ) : (
          <Link
            href={`/products/${encodeURIComponent(productDetail.slug)}`}
            className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-muted hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to {productDetail.name}</span>
          </Link>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {savedDesigns.length > 0 ? (
            <div className="flex items-center gap-2">
              <FolderOpen className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
              <select
                aria-label="Load saved design"
                value={activeDesignId ?? ""}
                onChange={(e) => {
                  if (e.target.value) {
                    router.push(`/designer?designId=${encodeURIComponent(e.target.value)}`);
                  }
                }}
                className="h-9 max-w-[220px] rounded-industrial border border-border bg-surface px-2.5 font-mono text-xs text-ink focus:outline-none focus:ring-2 focus:ring-accent"
              >
                <option value="">Load Saved Design ({savedDesigns.length})</option>
                {savedDesigns.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {availableProducts.length > 1 ? (
            <select
              aria-label="Switch configured product"
              value={productDetail.slug}
              onChange={(e) => {
                if (e.target.value) {
                  router.push(`/designer?productSlug=${encodeURIComponent(e.target.value)}`);
                }
              }}
              className="h-9 max-w-[230px] rounded-industrial border border-border bg-surface px-2.5 font-mono text-xs text-ink focus:outline-none focus:ring-2 focus:ring-accent"
            >
              {availableProducts.map((item) => (
                <option key={item.id} value={item.slug}>
                  {item.name}
                </option>
              ))}
            </select>
          ) : null}
        </div>
      </div>

      {/* Workspace Header Bar */}
      <Card className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="accent">{productDetail.division.name}</Badge>
              <Badge tone="neutral" className="font-mono">
                {configuration.width_mm} × {configuration.height_mm} mm · {configuration.quantity} units
              </Badge>
              {activeDesignId ? <Badge tone="success">Saved Design Linked</Badge> : null}
            </div>

            <div className="max-w-lg">
              <Input
                label="Design Name"
                value={designName}
                maxLength={140}
                onChange={(e) => setDesignName(e.target.value)}
                placeholder="e.g. Trail Marathon Bib v1"
              />
            </div>
          </div>

          {/* Mode switcher + Primary actions */}
          <div className="flex flex-col gap-3 sm:items-end">
            <div
              role="tablist"
              aria-label="Artwork Creation Mode"
              className="inline-flex rounded-industrial border border-border bg-canvas p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === "design"}
                onClick={() => {
                  setMode("design");
                  setActionError(null);
                }}
                className={[
                  "inline-flex items-center gap-1.5 rounded-industrial px-3 py-1.5 font-mono text-xs font-medium transition-colors",
                  mode === "design"
                    ? "bg-ink text-white"
                    : "text-muted hover:text-ink",
                ].join(" ")}
              >
                <Paintbrush className="h-3.5 w-3.5" aria-hidden="true" />
                <span>In-Browser Designer</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={mode === "upload"}
                onClick={() => {
                  setMode("upload");
                  setActionError(null);
                }}
                className={[
                  "inline-flex items-center gap-1.5 rounded-industrial px-3 py-1.5 font-mono text-xs font-medium transition-colors",
                  mode === "upload"
                    ? "bg-ink text-white"
                    : "text-muted hover:text-ink",
                ].join(" ")}
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Upload Finished Artwork</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => void handleOpenProofPreview()}>
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Proof Preview</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                loading={saving}
                onClick={() => void persistCurrentDesign()}
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{activeDesignId ? "Update Saved Design" : "Save Design"}</span>
              </Button>
              {orderIdParam ? (
                <Button
                  variant="primary"
                  size="sm"
                  loading={saving}
                  onClick={() => void handleSubmitOrderProofRevision()}
                >
                  <span>Submit Revised Proof &amp; Return</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              ) : (
                <Button
                  variant="primary"
                  size="sm"
                  loading={saving}
                  onClick={() => void handleProceedToCheckout()}
                >
                  <span>Save &amp; Proceed to Checkout</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Inline status/error alerts */}
        {actionError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-industrial border border-red-200 bg-[var(--color-status-error-bg)] px-3.5 py-2.5 text-xs text-[var(--color-status-error-ink)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{actionError}</span>
          </div>
        ) : null}

        {statusMessage ? (
          <div
            role="status"
            className="flex items-center gap-2 rounded-industrial border border-emerald-200 bg-[var(--color-status-success-bg)] px-3.5 py-2.5 text-xs text-[var(--color-status-success-ink)]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{statusMessage}</span>
          </div>
        ) : null}

        {checkoutReadyNotice ? (
          <div
            role="status"
            data-testid="checkout-ready-banner"
            className="flex flex-wrap items-center justify-between gap-2 rounded-industrial border border-accent/30 bg-accent/10 px-4 py-3 text-xs text-ink"
          >
            <span>{checkoutReadyNotice}</span>
            <Link
              href={`/designer?designId=${encodeURIComponent(activeDesignId ?? "")}`}
              className="font-mono font-semibold text-accent underline"
            >
              Reload Link Preserved
            </Link>
          </div>
        ) : null}
      </Card>

      {/* Active Mode Surface */}
      {mode === "design" ? (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.45fr)_380px]">
          <div className="min-w-0">
            <DesignerCanvas
              document={document}
              placeholders={activePlaceholders}
              selectedElementId={selectedElementId}
              fittedPlaceholders={boundsEvaluation?.fitted_placeholders ?? {}}
              logoSignedUrls={logoSignedUrls}
              defaultDpi={productDetail.division.default_dpi}
              backgroundHex={extractCanvasBackground(activeTemplate?.canvas_config)}
              onSelectElement={setSelectedElementId}
              onChangeElement={handleElementChange}
            />
          </div>

          <div className="min-w-0">
            <DesignerInspector
              document={document}
              templates={productDetail.templates}
              selectedTemplateId={activeTemplate?.id ?? null}
              placeholders={activePlaceholders}
              selectedElementId={selectedElementId}
              fittedPlaceholders={boundsEvaluation?.fitted_placeholders ?? {}}
              uploadingLogo={uploadingLogo}
              onSelectTemplate={handleSelectTemplate}
              onSelectElement={setSelectedElementId}
              onAddTextElement={handleAddTextElement}
              onUploadLogoFile={(file) => void handleUploadLogoForCanvas(file)}
              onLogoValidationError={(msg) => setActionError(msg)}
              onUpdateElement={handleElementChange}
              onDeleteElement={handleDeleteElement}
            />
          </div>
        </div>
      ) : (
        <ArtworkUploaderPanel
          widthMm={configuration.width_mm}
          heightMm={configuration.height_mm}
          bleedMm={document.bleed_mm}
          safeMarginMm={document.safe_margin_mm}
          defaultDpi={productDetail.division.default_dpi}
          uploadedArtwork={uploadedArtwork}
          uploading={uploadingArtwork}
          errorMessage={actionError}
          onUploadFile={(file) => void handleUploadFinishedArtwork(file)}
          onValidationError={(msg) => setActionError(msg)}
          onInsertLogoOnCanvas={() => {
            if (!uploadedArtworkPath) {
              return;
            }
            const existingLogo = document.elements.find((e) => e.type === "logo");
            if (existingLogo) {
              handleElementChange({
                ...existingLogo,
                asset_path: uploadedArtworkPath,
              });
              setSelectedElementId(existingLogo.id);
            }
            setMode("design");
          }}
          onOpenProofPreview={() => void handleOpenProofPreview()}
        />
      )}

      {/* Pre-Checkout WYSIWYG Proof Preview Modal */}
      <ProofPreviewModal
        open={previewOpen}
        loading={previewLoading}
        error={previewError}
        preview={previewResult}
        defaultDpi={productDetail.division.default_dpi}
        designName={designName}
        saving={saving}
        onClose={() => setPreviewOpen(false)}
        onSaveDesign={() => void persistCurrentDesign()}
      />
    </main>
  );
}
