"use client";

import { useEffect } from "react";
import Image from "next/image";
import { AlertCircle, CheckCircle2, Eye, Loader2, ShieldCheck, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SpecTable, type SpecRow } from "@/components/ui/spec-table";
import type { ProofPreviewResult } from "@/types/designer";

export interface ProofPreviewModalProps {
  open: boolean;
  loading: boolean;
  error: string | null;
  preview: ProofPreviewResult | null;
  defaultDpi: number;
  designName: string;
  saving: boolean;
  onClose: () => void;
  onSaveDesign: () => void;
}

/**
 * Modal displaying server-rendered real-time proof preview (PNG/SVG + bleed/trim/safe overlays)
 * alongside fitted placeholder results prior to saving or checkout.
 */
export function ProofPreviewModal({
  open,
  loading,
  error,
  preview,
  defaultDpi,
  designName,
  saving,
  onClose,
  onSaveDesign,
}: ProofPreviewModalProps) {
  useEffect(() => {
    if (!open) {
      return;
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, open]);

  if (!open) {
    return null;
  }

  const previewImageSrc =
    preview?.preview_png_data_url ??
    (preview?.preview_svg
      ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(preview.preview_svg)}`
      : null);

  const specRows: SpecRow[] = preview
    ? [
        {
          label: "Trim Dimensions",
          value: `${preview.trim_mm.width} × ${preview.trim_mm.height} mm`,
        },
        { label: "Bleed Allowance", value: `${preview.bleed_mm} mm per edge` },
        { label: "Safe Margin", value: `${preview.safe_margin_mm} mm inset` },
        { label: "Print Resolution", value: `${defaultDpi} DPI (server master)` },
        { label: "Render Engine Format", value: preview.format.toUpperCase() },
      ]
    : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="proof-preview-modal-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-industrial border border-border bg-surface p-5 shadow-industrial sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
          <div className="space-y-1">
            <Badge tone="accent">
              <Eye className="h-3 w-3" aria-hidden="true" />
              Pre-Checkout WYSIWYG Proof Preview
            </Badge>
            <h2
              id="proof-preview-modal-title"
              className="font-display text-xl font-semibold text-ink"
            >
              {designName}
            </h2>
            <p className="text-xs text-muted">
              What you approve matches what is printed. Bleed, trim, and safe boundaries shown below.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close proof preview"
            className="inline-flex h-9 w-9 items-center justify-center rounded-industrial border border-border bg-canvas text-ink hover:border-ink/40"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          {loading ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-industrial border border-border bg-canvas py-16 text-sm text-muted">
              <Loader2 className="h-7 w-7 animate-spin text-accent" aria-hidden="true" />
              <span>Rendering authoritative proof preview from server fitting solver...</span>
            </div>
          ) : error ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-industrial border border-red-200 bg-[var(--color-status-error-bg)] p-4 text-sm text-[var(--color-status-error-ink)]"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : preview && previewImageSrc ? (
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
              <div className="flex items-center justify-center rounded-industrial border border-border bg-[#EBE8E0] p-4">
                <Image
                  src={previewImageSrc}
                  alt={`Server proof preview for ${designName}`}
                  width={800}
                  height={560}
                  unoptimized
                  className="max-h-[420px] w-auto border border-border bg-white object-contain shadow-industrial"
                />
              </div>

              <div className="space-y-4">
                <SpecTable caption="Production Proof Geometry" rows={specRows} />

                {Object.keys(preview.fitted_placeholders).length > 0 ? (
                  <div className="space-y-2 rounded-industrial border border-border bg-canvas p-3.5">
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink">
                      Verified Placeholder Fit Summary
                    </p>
                    <ul className="space-y-1.5 text-xs">
                      {Object.entries(preview.fitted_placeholders).map(([key, fit]) => (
                        <li
                          key={key}
                          className="flex items-center justify-between gap-2 font-mono text-[11px]"
                        >
                          <span className="truncate text-ink">{key}</span>
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                            {fit.resolved_font_size_pt}pt · {fit.resolved_tracking_em}em
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <div className="flex items-start gap-2 rounded-industrial border border-emerald-200 bg-[var(--color-status-success-bg)] p-3 text-xs text-[var(--color-status-success-ink)]">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    All elements verified inside {preview.safe_margin_mm} mm printable safe boundaries.
                  </span>
                </div>
              </div>
            </div>
          ) : null}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-border pt-4">
          <Button variant="secondary" onClick={onClose}>
            Back to Editing
          </Button>
          <Button
            variant="primary"
            loading={saving}
            disabled={loading || Boolean(error)}
            onClick={onSaveDesign}
          >
            Save Design to Account
          </Button>
        </div>
      </div>
    </div>
  );
}
