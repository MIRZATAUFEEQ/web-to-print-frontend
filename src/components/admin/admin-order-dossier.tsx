"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  ExternalLink,
  FileCode2,
  FileSpreadsheet,
  History,
  Lock,
  Printer,
  RefreshCw,
  Upload,
} from "lucide-react";
import { OrderPipelineStepper } from "@/components/dashboard/order-pipeline-stepper";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SpecTable } from "@/components/ui/spec-table";
import { useAuth } from "@/context/auth-context";
import {
  adminApi,
  ApiClientError,
  designerApi,
  proofsApi,
} from "@/lib/api-client";
import {
  evaluateAdminStageAdvanceEligibility,
  formatProductionFileTypeLabel,
  formatUtcTimestamp,
  getReadyForProductionBadge,
} from "@/lib/admin-helpers";
import { formatCurrency } from "@/lib/configurator-helpers";
import {
  formatDivisionLabel,
  getOrderStageDisplay,
  getPaymentStatusDisplay,
} from "@/lib/customer-helpers";
import { getProofStatusDisplay } from "@/lib/proof-helpers";
import type { AdminOrderDetail, AdminProductionFileView } from "@/types/admin";
import { AdminShell } from "./admin-shell";

export interface AdminOrderDossierProps {
  orderId: string;
}

/**
 * Staff job dossier (`/admin/orders/[id]`) with pipeline transitions, approval gate enforcement,
 * proof revision upload, print-file generation/downloads, and archive controls.
 */
export function AdminOrderDossier({ orderId }: AdminOrderDossierProps) {
  const { accessToken } = useAuth();

  const [detail, setDetail] = useState<AdminOrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [stageNote, setStageNote] = useState("");
  const [advancingStage, setAdvancingStage] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [generatingFiles, setGeneratingFiles] = useState(false);
  const [downloadingFileId, setDownloadingFileId] = useState<string | null>(null);

  const [selectedItemId, setSelectedItemId] = useState("");
  const [revisionFile, setRevisionFile] = useState<File | null>(null);
  const [submittingRevision, setSubmittingRevision] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const loadOrderDetail = useCallback(
    async (signal?: AbortSignal) => {
      if (!accessToken) {
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const res = await adminApi.getOrderDetail(orderId, accessToken, {
          ...(signal ? { signal } : {}),
        });
        setDetail(res);
        if (!selectedItemId && res.items[0]?.id) {
          setSelectedItemId(res.items[0].id);
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
        setError(
          err instanceof ApiClientError
            ? err.message
            : "Unable to load admin job dossier."
        );
      } finally {
        setLoading(false);
      }
    },
    [accessToken, orderId, selectedItemId]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadOrderDetail(controller.signal);
    return () => controller.abort();
  }, [loadOrderDetail, reloadTick]);

  const stageEligibility = useMemo(() => {
    if (!detail) {
      return null;
    }
    return evaluateAdminStageAdvanceEligibility({
      currentStage: detail.stage,
      paymentStatus: detail.payment_status,
      readyForProduction: detail.approval_gate.ready_for_production,
      productionFileCount: detail.production_files.length,
      isArchived: detail.is_archived,
    });
  }, [detail]);

  const handleAdvanceStage = async (): Promise<void> => {
    if (!accessToken || !detail || !stageEligibility?.nextStage) {
      return;
    }
    setAdvancingStage(true);
    setError(null);
    setStatusMessage(null);
    try {
      const updated = await adminApi.advanceOrderStage(
        detail.id,
        {
          stage: stageEligibility.nextStage,
          ...(stageNote.trim().length > 0 ? { note: stageNote.trim() } : {}),
        },
        accessToken
      );
      setStageNote("");
      setStatusMessage(
        `Advanced ${updated.order_number} from '${updated.previous_stage}' to '${updated.stage}'.`
      );
      setReloadTick((v) => v + 1);
    } catch (err: unknown) {
      setError(
        err instanceof ApiClientError
          ? `${err.code}: ${err.message}`
          : "Stage transition failed."
      );
    } finally {
      setAdvancingStage(false);
    }
  };

  const handleArchiveToggle = async (): Promise<void> => {
    if (!accessToken || !detail) {
      return;
    }
    setArchiving(true);
    setError(null);
    setStatusMessage(null);
    try {
      const nextArchived = !detail.is_archived;
      const res = await adminApi.archiveOrder(detail.id, nextArchived, accessToken);
      setStatusMessage(
        `${res.order_number} ${res.is_archived ? "archived" : "restored from archive"}.`
      );
      setReloadTick((v) => v + 1);
    } catch (err: unknown) {
      setError(
        err instanceof ApiClientError
          ? `${err.code}: ${err.message}`
          : "Failed toggling archive state."
      );
    } finally {
      setArchiving(false);
    }
  };

  const handleGeneratePrintFiles = async (): Promise<void> => {
    if (!accessToken || !detail) {
      return;
    }
    setGeneratingFiles(true);
    setError(null);
    setStatusMessage(null);
    try {
      const res = await adminApi.generatePrintFiles(detail.id, accessToken);
      setStatusMessage(
        `Generated ${res.generated_count} high-resolution print output${res.generated_count === 1 ? "" : "s"} in private production-files storage.`
      );
      setReloadTick((v) => v + 1);
    } catch (err: unknown) {
      setError(
        err instanceof ApiClientError
          ? `${err.code}: ${err.message}`
          : "Print-file generation failed."
      );
    } finally {
      setGeneratingFiles(false);
    }
  };

  const handleDownloadFile = async (file: AdminProductionFileView): Promise<void> => {
    if (!accessToken || !detail) {
      return;
    }
    setDownloadingFileId(file.id);
    setError(null);
    try {
      const download = await adminApi.getProductionFileDownload(
        detail.id,
        file.id,
        accessToken
      );
      window.open(download.download_url, "_blank", "noopener,noreferrer");
      setStatusMessage(
        `Signed download link issued for ${download.file_name} (expires in ${download.expires_in_seconds}s).`
      );
    } catch (err: unknown) {
      setError(
        err instanceof ApiClientError
          ? `${err.code}: ${err.message}`
          : "Failed retrieving signed production download URL."
      );
    } finally {
      setDownloadingFileId(null);
    }
  };

  const handleUploadRevisedProof = async (
    event: React.FormEvent<HTMLFormElement>
  ): Promise<void> => {
    event.preventDefault();
    if (!accessToken || !detail) {
      return;
    }
    const targetItemId = selectedItemId || detail.items[0]?.id;
    if (!targetItemId) {
      setError("No line item found on order for proof revision.");
      return;
    }

    setSubmittingRevision(true);
    setError(null);
    setStatusMessage(null);
    try {
      let uploadedPath: string | undefined;
      if (revisionFile) {
        const uploaded = await designerApi.uploadArtwork(revisionFile, accessToken);
        uploadedPath = uploaded.storage_path;
      }

      const targetItem = detail.items.find((it) => it.id === targetItemId);
      const created = await proofsApi.createRevision(
        detail.id,
        {
          order_item_id: targetItemId,
          ...(uploadedPath
            ? { uploaded_artwork_path: uploadedPath }
            : targetItem?.design_json
              ? { design_json: targetItem.design_json }
              : {}),
        },
        accessToken
      );

      setRevisionFile(null);
      setStatusMessage(
        `Submitted revised Proof v${created.proof.version_number} for customer review.`
      );
      setReloadTick((v) => v + 1);
    } catch (err: unknown) {
      setError(
        err instanceof ApiClientError
          ? `${err.code}: ${err.message}`
          : "Failed creating revised proof version."
      );
    } finally {
      setSubmittingRevision(false);
    }
  };

  const readyMeta = detail ? getReadyForProductionBadge(detail) : null;

  return (
    <AdminShell
      title={detail ? `Job Dossier · ${detail.order_number}` : "Admin Job Dossier"}
      subtitle="Verify proof approval state, advance pipeline stages cleanly, issue revised proofs, and download high-resolution server print outputs."
      actions={
        <>
          <Link
            href="/admin"
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-industrial border border-border bg-surface px-3.5 font-display text-xs font-medium text-ink hover:border-ink/40"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Pipeline</span>
          </Link>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setReloadTick((v) => v + 1)}
            disabled={loading}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Refresh</span>
          </Button>
        </>
      }
    >
      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-industrial border border-red-200 bg-[var(--color-status-error-bg)] px-4 py-3 text-sm text-[var(--color-status-error-ink)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      {statusMessage ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-industrial border border-emerald-200 bg-[var(--color-status-success-bg)] px-4 py-3 text-sm text-[var(--color-status-success-ink)]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      ) : null}

      {loading || !detail ? (
        <Card className="p-8 text-center text-sm text-muted">
          {loading ? "Loading production dossier..." : "Order dossier unavailable."}
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Status Badges & Ready-for-Production Gate Banner */}
          <Card className="space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={getOrderStageDisplay(detail.stage).tone}>
                  {getOrderStageDisplay(detail.stage).label}
                </Badge>
                <Badge tone={getPaymentStatusDisplay(detail.payment_status).tone}>
                  {getPaymentStatusDisplay(detail.payment_status).label}
                </Badge>
                {readyMeta ? (
                  <Badge tone={readyMeta.tone}>
                    {detail.approval_gate.ready_for_production ? (
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{readyMeta.label}</span>
                  </Badge>
                ) : null}
                {detail.is_archived ? <Badge tone="neutral">Archived</Badge> : null}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/orders/${detail.id}/invoice`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-industrial border border-border bg-surface px-3 font-display text-xs font-medium text-ink hover:border-ink/40"
                >
                  <span>VAT Invoice</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </Link>
                {detail.stage === "completed" ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={archiving}
                    onClick={() => void handleArchiveToggle()}
                  >
                    {detail.is_archived ? (
                      <ArchiveRestore className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{detail.is_archived ? "Unarchive Job" : "Archive Completed"}</span>
                  </Button>
                ) : null}
              </div>
            </div>

            <OrderPipelineStepper stage={detail.stage} />

            <div
              className={[
                "rounded-industrial border px-4 py-3 text-xs leading-relaxed",
                detail.approval_gate.ready_for_production
                  ? "border-emerald-200 bg-[var(--color-status-success-bg)] text-[var(--color-status-success-ink)]"
                  : "border-amber-200 bg-[var(--color-status-warning-bg)] text-[var(--color-status-warning-ink)]",
              ].join(" ")}
            >
              <strong className="font-semibold">
                {detail.approval_gate.ready_for_production
                  ? "Production Gate Unlocked:"
                  : "Production Gate Locked:"}
              </strong>{" "}
              {readyMeta?.detail}
            </div>
          </Card>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left column: Stage Control + Production File Downloads */}
            <div className="space-y-6 lg:col-span-6">
              <Card className="space-y-4 p-5">
                <h2 className="font-display text-base font-semibold text-ink">
                  Advance Pipeline Stage
                </h2>

                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="stage-transition-note"
                      className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted"
                    >
                      Operator Transition Note (Optional)
                    </label>
                    <input
                      id="stage-transition-note"
                      type="text"
                      maxLength={500}
                      value={stageNote}
                      onChange={(e) => setStageNote(e.target.value)}
                      placeholder="e.g. Sent to Roland plotter queue #2"
                      className="h-10 w-full rounded-industrial border border-border bg-surface px-3 text-sm text-ink placeholder:text-muted/70 focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/25"
                    />
                  </div>

                  {stageEligibility?.reason ? (
                    <p className="rounded-industrial border border-border bg-canvas px-3 py-2 text-xs text-muted">
                      {stageEligibility.reason}
                    </p>
                  ) : null}

                  <Button
                    variant="primary"
                    size="md"
                    className="w-full"
                    loading={advancingStage}
                    disabled={!stageEligibility?.canAdvance}
                    onClick={() => void handleAdvanceStage()}
                  >
                    <span>
                      {stageEligibility?.nextStage
                        ? `Advance Stage → ${getOrderStageDisplay(stageEligibility.nextStage).label}`
                        : "Pipeline Completed"}
                    </span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </Card>

              <Card className="space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-semibold text-ink">
                      Production File Downloads
                    </h2>
                    <p className="text-xs text-muted">
                      Private high-resolution outputs (<code className="font-mono">OrderID_ProductType_Date_Output</code>).
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={generatingFiles}
                    disabled={!detail.approval_gate.ready_for_production}
                    onClick={() => void handleGeneratePrintFiles()}
                  >
                    <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {detail.production_files.length > 0
                        ? "Regenerate Print Files"
                        : "Generate Print Files"}
                    </span>
                  </Button>
                </div>

                {!detail.approval_gate.ready_for_production ? (
                  <div className="rounded-industrial border border-border bg-canvas p-4 text-xs text-muted">
                    Print generation & downloads stay locked until payment is paid and the
                    latest proof version is approved (<code className="font-mono">409 PROOF_NOT_APPROVED</code>).
                  </div>
                ) : detail.production_files.length === 0 ? (
                  <div className="rounded-industrial border border-border bg-canvas p-4 text-xs text-muted">
                    Proof is approved. Click <strong>Generate Print Files</strong> to
                    render server PDF, raster PNG, and CSV batch outputs.
                  </div>
                ) : (
                  <ul className="divide-y divide-border rounded-industrial border border-border">
                    {detail.production_files.map((file) => (
                      <li
                        key={file.id}
                        className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge tone="neutral">
                              {formatProductionFileTypeLabel(file.file_type)}
                            </Badge>
                            <Badge tone="neutral">
                              {file.dpi} DPI · {file.bleed_mm} mm bleed
                            </Badge>
                            {file.row_index !== null ? (
                              <Badge tone="accent">Row {file.row_index}</Badge>
                            ) : null}
                          </div>
                          <p className="truncate font-mono text-xs font-medium text-ink">
                            {file.file_name}
                          </p>
                          <p className="truncate font-mono text-[10px] text-muted">
                            SHA-256: {file.checksum_sha256.slice(0, 20)}...
                          </p>
                        </div>

                        <Button
                          variant="primary"
                          size="sm"
                          loading={downloadingFileId === file.id}
                          onClick={() => void handleDownloadFile(file)}
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Download</span>
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>

            {/* Right column: Customer Specs + Proofs + Audit Trail */}
            <div className="space-y-6 lg:col-span-6">
              <Card className="space-y-4 p-5">
                <h2 className="font-display text-base font-semibold text-ink">
                  Customer, Accounting & Item Specs
                </h2>

                <SpecTable
                  rows={[
                    { label: "Order / Invoice", value: `${detail.order_number} / ${detail.invoice_number}` },
                    { label: "Customer", value: `${detail.customer.full_name || "Customer"} (${detail.customer.email})` },
                    { label: "Organization", value: detail.organization.name },
                    {
                      label: "Financial Totals",
                      value: `${formatCurrency(detail.total_gross, detail.currency)} inc. VAT`,
                      note: `Net ${formatCurrency(detail.subtotal_net - detail.discount_total, detail.currency)} + VAT (${Math.round(detail.vat_rate * 100)}%) ${formatCurrency(detail.vat_amount, detail.currency)}`,
                    },
                    { label: "Xero Sync", value: detail.xero_sync_status.toUpperCase() },
                  ]}
                />

                <div className="space-y-3">
                  {detail.items.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-industrial border border-border bg-canvas p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-display text-sm font-semibold text-ink">
                          {item.product_name}
                        </span>
                        <Badge tone="neutral">
                          {formatDivisionLabel(item.division_slug)}
                        </Badge>
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-3 font-mono text-[11px] text-muted tabular-nums">
                        <span>
                          {item.configuration.width_mm} × {item.configuration.height_mm} mm
                        </span>
                        <span>{item.configuration.orientation}</span>
                        <span>Qty {item.quantity}</span>
                        <span>Material: {item.configuration.material_key}</span>
                        <span>Xero: {item.xero_account_code} / {item.xero_tax_type}</span>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        {item.has_csv_variable_data ? (
                          <Badge tone="accent">
                            <FileSpreadsheet className="h-3 w-3" aria-hidden="true" />
                            <span>CSV Rows: {item.csv_row_count ?? 0}</span>
                          </Badge>
                        ) : null}
                        {item.uploaded_artwork_signed_url ? (
                          <a
                            href={item.uploaded_artwork_signed_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-mono text-[11px] text-accent underline underline-offset-4"
                          >
                            <FileCode2 className="h-3 w-3" aria-hidden="true" />
                            <span>View Uploaded Artwork</span>
                          </a>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="space-y-4 p-5">
                <h2 className="font-display text-base font-semibold text-ink">
                  Proof Versions (v1, v2...) & Revision Uploader
                </h2>

                {detail.proofs.length === 0 ? (
                  <p className="text-xs text-muted">
                    No proof versions generated yet (order has not captured payment).
                  </p>
                ) : (
                  <div className="space-y-3">
                    {detail.proofs.map((proof) => {
                      const proofBadge = getProofStatusDisplay(proof.status);
                      return (
                        <div
                          key={proof.id}
                          className="rounded-industrial border border-border bg-canvas p-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-semibold text-ink">
                                Proof v{proof.version_number}
                              </span>
                              <Badge tone={proofBadge.tone}>{proofBadge.label}</Badge>
                            </div>
                            <span className="font-mono text-[11px] text-muted">
                              {formatUtcTimestamp(proof.created_at)}
                            </span>
                          </div>
                          {proof.customer_comment ? (
                            <p className="mt-1.5 text-xs text-ink">
                              Customer note: “{proof.customer_comment}”
                            </p>
                          ) : null}
                          {proof.signed_preview_url ? (
                            <div className="mt-2">
                              <a
                                href={proof.signed_preview_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-accent underline underline-offset-4"
                              >
                                <span>Open Signed Proof v{proof.version_number} Preview</span>
                                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                              </a>
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                )}

                <form
                  onSubmit={(e) => void handleUploadRevisedProof(e)}
                  className="space-y-3 border-t border-border pt-4"
                >
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
                    Issue New Proof Revision (v2, v3...)
                  </p>
                  {detail.items.length > 1 ? (
                    <select
                      aria-label="Order item for revised proof"
                      value={selectedItemId}
                      onChange={(e) => setSelectedItemId(e.target.value)}
                      className="h-10 w-full rounded-industrial border border-border bg-surface px-2.5 text-xs text-ink"
                    >
                      {detail.items.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.product_name} (Qty {item.quantity})
                        </option>
                      ))}
                    </select>
                  ) : null}
                  <div>
                    <label
                      htmlFor="admin-revised-artwork"
                      className="mb-1 block text-xs text-muted"
                    >
                      Optional replacement artwork (PDF, SVG, AI, PNG)
                    </label>
                    <input
                      id="admin-revised-artwork"
                      type="file"
                      accept=".pdf,.svg,.ai,.png"
                      onChange={(e) => setRevisionFile(e.target.files?.[0] ?? null)}
                      className="block w-full text-xs text-ink file:mr-3 file:rounded-industrial file:border file:border-border file:bg-surface file:px-3 file:py-1.5 file:font-mono file:text-xs"
                    />
                  </div>
                  <Button
                    type="submit"
                    variant="secondary"
                    size="sm"
                    loading={submittingRevision}
                    disabled={detail.is_archived || detail.payment_status !== "paid"}
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Submit Revised Proof Revision</span>
                  </Button>
                </form>

                {detail.audit_logs.length > 0 ? (
                  <div className="space-y-2 border-t border-border pt-4">
                    <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-muted">
                      <History className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Approval & Audit History</span>
                    </div>
                    <ul className="space-y-1.5 text-xs">
                      {detail.audit_logs.map((log) => (
                        <li
                          key={log.id}
                          className="rounded-industrial border border-border bg-canvas px-3 py-2"
                        >
                          <div className="flex flex-wrap justify-between gap-1 font-mono text-[11px]">
                            <span className="font-semibold text-ink">
                              {log.action.toUpperCase()}
                              {log.version_number !== null ? ` · v${log.version_number}` : ""}
                            </span>
                            <span className="text-muted">
                              {formatUtcTimestamp(log.acted_at)}
                            </span>
                          </div>
                          <p className="text-muted">Actor: {log.actor_email}</p>
                          {log.comment ? (
                            <p className="mt-0.5 text-ink">“{log.comment}”</p>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </Card>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
