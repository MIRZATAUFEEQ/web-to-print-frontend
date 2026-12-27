"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  History,
  Lock,
  Loader2,
  Paintbrush,
  RefreshCw,
  ShieldCheck,
  Unlock,
  Upload,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SpecTable, type SpecRow } from "@/components/ui/spec-table";
import { useAuth } from "@/context/auth-context";
import {
  ApiClientError,
  catalogApi,
  proofsApi,
} from "@/lib/api-client";
import {
  buildSampleCsvContent,
  extractCsvPreviewRows,
  extractCsvValidationErrors,
  formatProofTimestamp,
  getAuditActionDisplay,
  getProofStatusDisplay,
  validateChangeRequestComment,
  validateCsvUploadFile,
} from "@/lib/proof-helpers";
import type { CatalogDivision, CatalogProductDetail } from "@/types/catalog";
import type {
  CsvRowValidationError,
  CsvUploadResult,
  OrderProofsOverview,
  ProofVersionView,
} from "@/types/proofs";

export interface ProofReviewWorkspaceProps {
  orderId: string;
}

/**
 * Customer Post-Order Proof Review, CSV Variable-Data Merge & Approval Gate workspace (`/orders/[id]/proofs`).
 * Never displays, queries, or links to private `production_files`.
 */
export function ProofReviewWorkspace({ orderId }: ProofReviewWorkspaceProps) {
  const { accessToken } = useAuth();
  const csvFileInputRef = useRef<HTMLInputElement | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [overview, setOverview] = useState<OrderProofsOverview | null>(null);
  const [divisions, setDivisions] = useState<CatalogDivision[]>([]);
  const [productDetail, setProductDetail] = useState<CatalogProductDetail | null>(null);

  const [selectedProofId, setSelectedProofId] = useState<string | null>(null);
  const [approvalChecked, setApprovalChecked] = useState(false);
  const [approvalNote, setApprovalNote] = useState("");
  const [changeComment, setChangeComment] = useState("");

  const [submittingApproval, setSubmittingApproval] = useState(false);
  const [submittingChange, setSubmittingChange] = useState(false);
  const [uploadingCsv, setUploadingCsv] = useState(false);
  const [skipInvalidCsvRows, setSkipInvalidCsvRows] = useState(false);

  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [csvErrors, setCsvErrors] = useState<CsvRowValidationError[]>([]);
  const [csvUploadSummary, setCsvUploadSummary] = useState<CsvUploadResult | null>(null);

  const fetchProofData = useCallback(
    async (isManualRefresh = false, preferredProofId?: string) => {
      if (!accessToken || !orderId) {
        setLoading(false);
        return;
      }

      if (isManualRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setLoadError(null);

      try {
        const [proofOverview, divisionsRes, productsRes] = await Promise.all([
          proofsApi.getOrderProofs(orderId, accessToken),
          catalogApi.listDivisions().catch(() => ({ items: [] as CatalogDivision[] })),
          catalogApi.listProducts().catch(() => ({ items: [] })),
        ]);

        setOverview(proofOverview);
        setDivisions(divisionsRes.items);

        const primaryItem = proofOverview.items[0];
        if (primaryItem) {
          const matchedProduct = productsRes.items.find(
            (p) => p.id === primaryItem.product_id
          );
          if (matchedProduct) {
            const detail = await catalogApi
              .getProductBySlug(matchedProduct.slug)
              .catch(() => null);
            if (detail) {
              setProductDetail(detail.product);
            }
          }
        }

        const nextSelected =
          preferredProofId ??
          proofOverview.items[0]?.latest_proof_id ??
          proofOverview.proofs[0]?.id ??
          null;
        setSelectedProofId(nextSelected);
      } catch (err: unknown) {
        setLoadError(
          err instanceof ApiClientError
            ? err.message
            : "Unable to load order proofs and approval history."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [accessToken, orderId]
  );

  useEffect(() => {
    void fetchProofData(false);
  }, [fetchProofData]);

  const activeItem = overview?.items[0] ?? null;

  const selectedProof: ProofVersionView | null = useMemo(() => {
    if (!overview || overview.proofs.length === 0) {
      return null;
    }
    if (selectedProofId) {
      return (
        overview.proofs.find((p) => p.id === selectedProofId) ??
        overview.proofs[0] ??
        null
      );
    }
    return overview.proofs[0] ?? null;
  }, [overview, selectedProofId]);

  const activeDivision = useMemo(() => {
    if (!activeItem) {
      return null;
    }
    return divisions.find((d) => d.slug === activeItem.division_slug) ?? null;
  }, [activeItem, divisions]);

  const supportsCsvMerge = activeDivision?.supports_csv_merge ?? false;
  const isSelectedLatest =
    selectedProof !== null &&
    activeItem !== null &&
    selectedProof.id === activeItem.latest_proof_id;

  const csvPreviewRows = useMemo(
    () => extractCsvPreviewRows(selectedProof),
    [selectedProof]
  );

  const editInDesignerHref = useMemo(() => {
    if (!activeItem || !overview) {
      return "/designer";
    }
    const params = new URLSearchParams();
    if (activeItem.saved_design_id) {
      params.set("designId", activeItem.saved_design_id);
    } else {
      params.set("productId", activeItem.product_id);
    }
    params.set("orderId", overview.order.id);
    params.set("itemId", activeItem.id);
    return `/designer?${params.toString()}`;
  }, [activeItem, overview]);

  function handleDownloadSampleCsv() {
    if (!activeItem) {
      return;
    }
    const placeholders = productDetail?.templates[0]?.placeholders ?? [];
    const csvText = buildSampleCsvContent(placeholders, activeItem.quantity);
    const blob = new Blob([csvText], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${overview?.order.order_number ?? "order"}-variable-data-template.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function handleCsvSelected(file: File | null) {
    if (!file || !accessToken || !overview || !activeItem) {
      return;
    }

    setActionError(null);
    setActionSuccess(null);
    setCsvErrors([]);

    const check = validateCsvUploadFile(file);
    if (!check.valid) {
      setActionError(check.error);
      return;
    }

    setUploadingCsv(true);
    try {
      const result = await proofsApi.uploadItemCsv(
        overview.order.id,
        activeItem.id,
        file,
        accessToken,
        { skipInvalidRows: skipInvalidCsvRows }
      );
      setCsvUploadSummary(result);
      setCsvErrors(result.skipped_invalid_rows);
      setApprovalChecked(false);
      setActionSuccess(
        `Uploaded ${result.valid_row_count} valid CSV rows (${result.sanitized_cells_count} formula-sanitized). Created pending Proof v${result.proof_revision.proof.version_number} with sample fitted rows 1–${Math.min(3, result.valid_row_count)}.`
      );
      await fetchProofData(true, result.proof_revision.proof.id);
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        const extractedErrors = extractCsvValidationErrors(err.details);
        setCsvErrors(extractedErrors);
        setActionError(err.message);
      } else {
        setActionError("Unable to process CSV variable-data upload.");
      }
    } finally {
      setUploadingCsv(false);
      if (csvFileInputRef.current) {
        csvFileInputRef.current.value = "";
      }
    }
  }

  async function handleRequestChanges() {
    if (!accessToken || !overview || !selectedProof) {
      return;
    }

    setActionError(null);
    setActionSuccess(null);

    const validation = validateChangeRequestComment(changeComment);
    if (!validation.valid) {
      setActionError(validation.error);
      return;
    }

    setSubmittingChange(true);
    try {
      const res = await proofsApi.requestChanges(
        overview.order.id,
        selectedProof.id,
        { comment: validation.comment },
        accessToken
      );
      setChangeComment("");
      setApprovalChecked(false);
      setActionSuccess(
        `Change request logged on Proof v${res.proof.version_number}. Edit in Designer or attach a revised CSV to submit the next version.`
      );
      await fetchProofData(true, res.proof.id);
    } catch (err: unknown) {
      setActionError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to log proof change request."
      );
    } finally {
      setSubmittingChange(false);
    }
  }

  async function handleApproveProof() {
    if (!accessToken || !overview || !selectedProof || !approvalChecked) {
      return;
    }

    setActionError(null);
    setActionSuccess(null);
    setSubmittingApproval(true);
    try {
      const trimmedNote = approvalNote.trim();
      const res = await proofsApi.approveProof(
        overview.order.id,
        selectedProof.id,
        {
          confirmed: true,
          ...(trimmedNote ? { comment: trimmedNote } : {}),
        },
        accessToken
      );
      setApprovalNote("");
      setActionSuccess(
        `Proof v${res.proof.version_number} approved and timestamped (${formatProofTimestamp(res.audit_log.acted_at)}). Print production is now unlocked.`
      );
      await fetchProofData(true, res.proof.id);
    } catch (err: unknown) {
      setActionError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to record proof approval."
      );
    } finally {
      setSubmittingApproval(false);
    }
  }

  if (loading) {
    return (
      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center justify-center px-4 py-16">
        <Card className="flex items-center gap-3 p-6">
          <Loader2 className="h-5 w-5 animate-spin text-accent" aria-hidden="true" />
          <span className="text-sm text-muted">
            Loading versioned order proofs, specs, and approval timeline...
          </span>
        </Card>
      </main>
    );
  }

  if (loadError || !overview) {
    return (
      <main className="mx-auto w-full max-w-4xl px-4 py-12">
        <Card className="space-y-4 p-6">
          <div className="flex items-center gap-2 text-[var(--color-status-error-ink)]">
            <AlertCircle className="h-5 w-5" aria-hidden="true" />
            <h1 className="font-display text-xl font-semibold">
              Unable to load proof review workspace
            </h1>
          </div>
          <p className="text-sm text-muted">
            {loadError ?? "Proof records for this order could not be loaded."}
          </p>
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" onClick={() => void fetchProofData(true)}>
              Retry
            </Button>
            <Link href="/dashboard">
              <Button variant="primary">Back to Dashboard</Button>
            </Link>
          </div>
        </Card>
      </main>
    );
  }

  const specRows: SpecRow[] = selectedProof?.specs
    ? [
        {
          label: "Dimensions",
          value:
            selectedProof.specs.width_mm && selectedProof.specs.height_mm
              ? `${selectedProof.specs.width_mm} × ${selectedProof.specs.height_mm} mm`
              : "Per design configuration",
        },
        { label: "Bleed Allowance", value: `${selectedProof.specs.bleed_mm} mm` },
        { label: "Safe Margin", value: `${selectedProof.specs.safe_margin_mm} mm` },
        { label: "Output Resolution", value: `${selectedProof.specs.dpi} DPI` },
        {
          label: "Material",
          value: selectedProof.specs.material_key ?? "Standard substrate",
        },
        {
          label: "Orientation",
          value: (selectedProof.specs.orientation ?? "landscape").toUpperCase(),
        },
        {
          label: "Finishing",
          value:
            selectedProof.specs.finishing_keys.length > 0
              ? selectedProof.specs.finishing_keys.join(", ")
              : "None",
        },
        {
          label: "Ordered Quantity",
          value: `${selectedProof.specs.quantity ?? activeItem?.quantity ?? 1} units`,
        },
      ]
    : [];

  const statusMeta = selectedProof
    ? getProofStatusDisplay(selectedProof.status)
    : null;

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Top Breadcrumb + Order Header */}
      <div className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
            <Link
              href={`/orders/${encodeURIComponent(overview.order.id)}/invoice`}
              className="inline-flex items-center gap-1.5 font-mono uppercase tracking-wider hover:text-ink"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to VAT Invoice</span>
            </Link>
            <span aria-hidden="true">/</span>
            <Link
              href="/dashboard"
              className="font-mono uppercase tracking-wider hover:text-ink"
            >
              Customer Dashboard
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="neutral">Order {overview.order.order_number}</Badge>
            <Badge tone="accent">Stage: {overview.order.stage.toUpperCase()}</Badge>
            {overview.order.ready_for_production ? (
              <Badge tone="success">
                <Unlock className="h-3 w-3" aria-hidden="true" />
                Approved · Ready for Production
              </Badge>
            ) : (
              <Badge tone="warning">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Awaiting Proof Approval
              </Badge>
            )}
          </div>

          <h1 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            Proof Review &amp; Production Approval Gate
          </h1>
          <p className="max-w-2xl text-sm text-muted">
            Inspect the active print proof specification, upload optional CSV variable
            data, request adjustments, or approve this exact version for production.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            loading={refreshing}
            onClick={() => void fetchProofData(true, selectedProof?.id)}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Refresh</span>
          </Button>
          <Link href={`/orders/${encodeURIComponent(overview.order.id)}/invoice`}>
            <Button variant="secondary" size="sm">
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>VAT Invoice</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* Inline Feedback Banners */}
      {actionError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-industrial border border-red-200 bg-[var(--color-status-error-bg)] px-4 py-3 text-sm text-[var(--color-status-error-ink)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-medium">{actionError}</p>
            {csvErrors.length > 0 ? (
              <ul className="list-disc space-y-1 pl-4 font-mono text-xs">
                {csvErrors.map((errItem) => (
                  <li key={`${errItem.row_number}-${errItem.field}`}>
                    Row {errItem.row_number} (line {errItem.csv_line}, `{errItem.field}`):{" "}
                    {errItem.message}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
      ) : null}

      {actionSuccess ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-industrial border border-emerald-200 bg-[var(--color-status-success-bg)] px-4 py-3 text-sm text-[var(--color-status-success-ink)]"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{actionSuccess}</span>
        </div>
      ) : null}

      {/* Version Strip Selector */}
      {overview.proofs.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2" aria-label="Proof revisions">
          <span className="font-mono text-xs uppercase tracking-wider text-muted">
            Revisions:
          </span>
          {overview.proofs.map((proof) => {
            const isSelected = selectedProof?.id === proof.id;
            const meta = getProofStatusDisplay(proof.status);
            return (
              <button
                key={proof.id}
                type="button"
                onClick={() => {
                  setSelectedProofId(proof.id);
                  setApprovalChecked(false);
                  setActionError(null);
                }}
                className={[
                  "inline-flex items-center gap-2 rounded-industrial border px-3 py-1.5 font-mono text-xs transition-colors focus:outline-none focus:ring-2 focus:ring-accent",
                  isSelected
                    ? "border-ink bg-ink text-white"
                    : "border-border bg-surface text-ink hover:border-ink/40",
                ].join(" ")}
              >
                <span className="font-semibold">v{proof.version_number}</span>
                <Badge tone={meta.tone} className="py-0">
                  {meta.label}
                </Badge>
              </button>
            );
          })}
        </div>
      ) : null}

      {/* Empty Proofs Guard */}
      {!selectedProof || !activeItem ? (
        <Card className="space-y-3 p-6">
          <Badge tone="warning">No Proofs Generated Yet</Badge>
          <p className="text-sm text-muted">
            {overview.order.blocking_reason ??
              "Formal proofs are generated automatically after verified payment webhook capture."}
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Column (7 cols): Visual Proof Preview & CSV Variable-Data Merge */}
          <div className="space-y-6 lg:col-span-7">
            {/* Proof Canvas Preview */}
            <Card className="space-y-4 p-4 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-base font-semibold text-ink">
                    Proof v{selectedProof.version_number} · {activeItem.product_name}
                  </span>
                  {statusMeta ? (
                    <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                  ) : null}
                </div>
                <span className="font-mono text-xs text-muted">
                  {formatProofTimestamp(selectedProof.created_at)}
                </span>
              </div>

              {!isSelectedLatest ? (
                <div className="rounded-industrial border border-amber-200 bg-[var(--color-status-warning-bg)] px-3 py-2 text-xs text-[var(--color-status-warning-ink)]">
                  Viewing historical proof v{selectedProof.version_number}. Select the
                  latest revision above to review or approve for production.
                </div>
              ) : null}

              <div className="overflow-hidden rounded-industrial border border-border bg-canvas p-3 sm:p-5">
                {selectedProof.signed_preview_url ? (
                  <div className="flex justify-center">
                    <Image
                      src={selectedProof.signed_preview_url}
                      alt={`Order ${overview.order.order_number} Proof v${selectedProof.version_number}`}
                      width={800}
                      height={560}
                      unoptimized
                      className="max-h-[460px] w-auto rounded-industrial border border-border bg-white object-contain shadow-sm"
                    />
                  </div>
                ) : (
                  <div className="flex h-64 flex-col items-center justify-center gap-2 text-center text-xs text-muted">
                    <AlertCircle className="h-5 w-5" aria-hidden="true" />
                    <span>Preview image temporarily unavailable. Refresh to renew signed URL.</span>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                <span>
                  What you approve here matches the exact server print-file specification
                  (trim, bleed, and safe-zone fitting).
                </span>
                {selectedProof.customer_comment ? (
                  <span className="font-mono text-ink">
                    Note: &ldquo;{selectedProof.customer_comment}&rdquo;
                  </span>
                ) : null}
              </div>
            </Card>

            {/* CSV Variable-Data Merge Panel (shown when division supports CSV merge) */}
            {supportsCsvMerge ? (
              <Card className="space-y-4 p-4 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <FileSpreadsheet className="h-4 w-4 text-accent" aria-hidden="true" />
                      <h2 className="font-display text-base font-semibold text-ink">
                        CSV Variable-Data Merge
                      </h2>
                      {activeItem.has_csv_variable_data && activeItem.csv_row_count ? (
                        <Badge tone="success">
                          {activeItem.csv_row_count} Rows Attached
                        </Badge>
                      ) : (
                        <Badge tone="neutral">Optional Batch Personalisation</Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted">
                      Upload a `.csv` matching template placeholders (up to{" "}
                      {activeItem.quantity} rows). Attaching a CSV automatically generates
                      a new pending proof revision with fitted sample rows 1–3.
                    </p>
                  </div>

                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleDownloadSampleCsv}
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sample CSV</span>
                  </Button>
                </div>

                {/* Upload Controls */}
                <div className="flex flex-col gap-3 rounded-industrial border border-dashed border-border bg-canvas p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <label
                      htmlFor="csv-batch-upload"
                      className="block font-mono text-xs font-medium uppercase tracking-wider text-ink"
                    >
                      Select Variable-Data `.csv` File
                    </label>
                    <p className="text-xs text-muted">
                      Formula prefixes (`=`, `+`, `-`, `@`) are sanitized automatically;
                      long names apply `shrink_to_fit` and horizontal tracking rules.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={csvFileInputRef}
                      id="csv-batch-upload"
                      type="file"
                      accept=".csv,text/csv"
                      disabled={uploadingCsv || overview.order.stage === "completed"}
                      onChange={(e) => {
                        const file = e.target.files?.[0] ?? null;
                        void handleCsvSelected(file);
                      }}
                      className="sr-only"
                    />
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={uploadingCsv}
                      disabled={overview.order.stage === "completed"}
                      onClick={() => csvFileInputRef.current?.click()}
                    >
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Upload CSV &amp; Update Proof</span>
                    </Button>
                  </div>
                </div>

                <label
                  htmlFor="csv-skip-invalid-rows"
                  className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted"
                >
                  <input
                    id="csv-skip-invalid-rows"
                    name="skip_invalid_rows"
                    type="checkbox"
                    checked={skipInvalidCsvRows}
                    onChange={(e) => setSkipInvalidCsvRows(e.target.checked)}
                    className="h-4 w-4 rounded border-border text-accent focus:ring-accent"
                  />
                  <span>
                    Allow partial merge (skip invalid rows and report row numbers rather
                    than rejecting the entire file)
                  </span>
                </label>

                {csvUploadSummary ? (
                  <div className="rounded-industrial border border-emerald-200 bg-[var(--color-status-success-bg)] px-3 py-2 font-mono text-xs text-[var(--color-status-success-ink)]">
                    Batch summary: {csvUploadSummary.valid_row_count} valid /{" "}
                    {csvUploadSummary.total_rows} total rows ·{" "}
                    {csvUploadSummary.sanitized_cells_count} formula cells neutralized.
                  </div>
                ) : null}

                {/* Sample Rows 1-3 Fitted Preview */}
                {csvPreviewRows.length > 0 ? (
                  <div className="space-y-2">
                    <h3 className="font-mono text-xs font-medium uppercase tracking-wider text-muted">
                      Sample Merged Rows (1–{csvPreviewRows.length}) — Server Fitting Solver Output
                    </h3>
                    <div className="overflow-x-auto rounded-industrial border border-border">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead className="border-b border-border bg-canvas font-mono text-[11px] uppercase tracking-wider text-muted">
                          <tr>
                            <th className="px-3 py-2">Row</th>
                            <th className="px-3 py-2">Merged Values</th>
                            <th className="px-3 py-2">Resolved Typography</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border bg-surface">
                          {csvPreviewRows.map((row) => (
                            <tr key={row.row_number} className="align-top">
                              <td className="px-3 py-2 font-mono font-semibold text-ink tabular-nums">
                                #{row.row_number}
                              </td>
                              <td className="px-3 py-2 font-mono text-ink">
                                {Object.entries(row.values)
                                  .map(([k, v]) => `${k}: ${v}`)
                                  .join(" · ")}
                              </td>
                              <td className="px-3 py-2 font-mono text-[11px] text-muted tabular-nums">
                                {row.fitted_fields
                                  .map(
                                    (f) =>
                                      `${f.placeholder_key}: ${f.resolved_font_size_pt}pt / ${f.resolved_tracking_em}em`
                                  )
                                  .join(" | ")}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : null}
              </Card>
            ) : null}
          </div>

          {/* Right Column (5 cols): Specs Check, Explicit Approval Gate, Change Request & Audit Log */}
          <div className="space-y-6 lg:col-span-5">
            {/* Explicit Approval / Change Request Action Panel */}
            <Card className="space-y-5 p-4 sm:p-6">
              <div className="space-y-1 border-b border-border pb-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-semibold text-ink">
                    Approval Decision (v{selectedProof.version_number})
                  </h2>
                  {statusMeta ? (
                    <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                  ) : null}
                </div>
                <p className="text-xs text-muted">
                  Production outputs remain locked on the server until the latest proof
                  version is explicitly approved.
                </p>
              </div>

              {selectedProof.status === "approved" ? (
                <div className="space-y-3 rounded-industrial border border-emerald-200 bg-[var(--color-status-success-bg)] p-4">
                  <div className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--color-status-success-ink)]">
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    <span>Approved for Print Production</span>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--color-status-success-ink)]">
                    This version passed the customer approval gate. Our print floor will
                    advance this job from <strong>PROOF</strong> to{" "}
                    <strong>PRODUCTION</strong> shortly. Modifying your design or CSV will
                    automatically require re-approval of a new version.
                  </p>
                  <div className="pt-1">
                    <Link href={editInDesignerHref}>
                      <Button variant="secondary" size="sm">
                        <Paintbrush className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Revise Artwork in Designer (Invalidates Approval)</span>
                      </Button>
                    </Link>
                  </div>
                </div>
              ) : selectedProof.status === "changes_requested" || !isSelectedLatest ? (
                <div className="space-y-3 rounded-industrial border border-amber-200 bg-[var(--color-status-warning-bg)] p-4">
                  <div className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--color-status-warning-ink)]">
                    <Clock className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {selectedProof.status === "superseded"
                        ? `v${selectedProof.version_number} Superseded`
                        : "Revision Required Before Approval"}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--color-status-warning-ink)]">
                    {selectedProof.status === "superseded"
                      ? "A newer proof revision exists for this order item. Select the latest revision pill above to review and approve."
                      : "Change notes were recorded on this proof. Reopen the designer to adjust artwork and submit the next proof version before approving."}
                  </p>
                  {selectedProof.status === "changes_requested" ? (
                    <Link href={editInDesignerHref}>
                      <Button variant="primary" size="sm" className="w-full sm:w-auto">
                        <Paintbrush className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          Edit &amp; Submit v{selectedProof.version_number + 1} in Designer
                        </span>
                      </Button>
                    </Link>
                  ) : null}
                </div>
              ) : (
                <>
                  {/* Explicit Approval Form */}
                  <div className="space-y-3 rounded-industrial border border-border bg-canvas p-4">
                    <label
                      htmlFor="proof-approval-confirm"
                      className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-ink"
                    >
                      <input
                        id="proof-approval-confirm"
                        name="approval_confirmed"
                        type="checkbox"
                        checked={approvalChecked}
                        onChange={(e) => setApprovalChecked(e.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 rounded border-border text-accent focus:ring-accent"
                      />
                      <span>
                        <strong>
                          I confirm artwork, spelling, dimensions, and layout are
                          print-ready
                        </strong>{" "}
                        and authorize production from Proof v{selectedProof.version_number}.
                      </span>
                    </label>

                    <div>
                      <label
                        htmlFor="approval-note-input"
                        className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted"
                      >
                        Optional Sign-Off Note
                      </label>
                      <input
                        id="approval-note-input"
                        type="text"
                        maxLength={500}
                        value={approvalNote}
                        onChange={(e) => setApprovalNote(e.target.value)}
                        placeholder="e.g. Colors and race numbers verified"
                        className="h-9 w-full rounded-industrial border border-border bg-surface px-3 text-xs text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                      />
                    </div>

                    <Button
                      variant="primary"
                      className="w-full"
                      disabled={!approvalChecked || submittingChange || uploadingCsv}
                      loading={submittingApproval}
                      onClick={() => void handleApproveProof()}
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      <span>
                        Approve Proof v{selectedProof.version_number} for Production
                      </span>
                    </Button>
                  </div>

                  {/* Change Request Loop */}
                  <div className="space-y-3 border-t border-border pt-4">
                    <h3 className="font-mono text-xs font-medium uppercase tracking-wider text-muted">
                      Need Adjustments? Request Changes
                    </h3>
                    <textarea
                      aria-label="Proof change request feedback"
                      rows={3}
                      maxLength={2000}
                      value={changeComment}
                      onChange={(e) => setChangeComment(e.target.value)}
                      placeholder="Describe specific text, spacing, bleed, or colour adjustments..."
                      className="w-full rounded-industrial border border-border bg-surface px-3 py-2 text-xs text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                    />
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Button
                        variant="secondary"
                        size="sm"
                        className="flex-1"
                        disabled={submittingApproval || uploadingCsv}
                        loading={submittingChange}
                        onClick={() => void handleRequestChanges()}
                      >
                        <span>Request Changes</span>
                      </Button>
                      <Link href={editInDesignerHref} className="flex-1">
                        <Button variant="secondary" size="sm" className="w-full">
                          <Paintbrush className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit &amp; Submit v{selectedProof.version_number + 1}</span>
                        </Button>
                      </Link>
                    </div>
                  </div>
                </>
              )}
            </Card>

            {/* Print Specification Check */}
            {specRows.length > 0 ? (
              <Card className="space-y-3 p-4 sm:p-6">
                <h2 className="font-display text-base font-semibold text-ink">
                  Print Specification Check
                </h2>
                <SpecTable rows={specRows} />
              </Card>
            ) : null}

            {/* Immutable Audit History Timeline */}
            <Card className="space-y-3 p-4 sm:p-6">
              <div className="flex items-center justify-between border-b border-border pb-2.5">
                <div className="flex items-center gap-2">
                  <History className="h-4 w-4 text-accent" aria-hidden="true" />
                  <h2 className="font-display text-base font-semibold text-ink">
                    Proof Audit Timeline
                  </h2>
                </div>
                <span className="font-mono text-xs text-muted">
                  {overview.audit_logs.length} event(s)
                </span>
              </div>

              {overview.audit_logs.length === 0 ? (
                <p className="text-xs text-muted">
                  Initial v1 proof created upon Stripe payment capture. Lifecycle actions
                  will be appended chronologically here.
                </p>
              ) : (
                <ol className="space-y-3">
                  {overview.audit_logs.map((entry) => {
                    const actionMeta = getAuditActionDisplay(entry.action);
                    return (
                      <li
                        key={entry.id}
                        className="rounded-industrial border border-border bg-canvas px-3 py-2.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <Badge tone={actionMeta.tone}>{actionMeta.label}</Badge>
                            {entry.version_number !== null ? (
                              <span className="font-mono font-semibold text-ink">
                                v{entry.version_number}
                              </span>
                            ) : null}
                          </div>
                          <span className="font-mono text-[11px] text-muted tabular-nums">
                            {formatProofTimestamp(entry.acted_at)}
                          </span>
                        </div>
                        <p className="mt-1.5 font-mono text-[11px] text-muted break-all">
                          Actor: {entry.actor_email}
                        </p>
                        {entry.comment ? (
                          <p className="mt-1 text-xs text-ink">{entry.comment}</p>
                        ) : null}
                      </li>
                    );
                  })}
                </ol>
              )}
            </Card>
          </div>
        </div>
      )}
    </main>
  );
}
