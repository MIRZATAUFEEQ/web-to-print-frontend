"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  FileCode2,
  FileSpreadsheet,
  Loader2,
  ShieldCheck,
  UploadCloud,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SpecTable, type SpecRow } from "@/components/ui/spec-table";
import {
  ALLOWED_ARTWORK_EXTENSIONS,
  formatBytesCompact,
  prevalidateArtworkFile,
} from "@/lib/designer-helpers";
import type { UploadedArtworkResult } from "@/types/designer";

export interface ArtworkUploaderPanelProps {
  widthMm: number;
  heightMm: number;
  bleedMm: number;
  safeMarginMm: number;
  defaultDpi: number;
  uploadedArtwork: UploadedArtworkResult | null;
  uploading: boolean;
  errorMessage: string | null;
  onUploadFile: (file: File) => void;
  onValidationError: (message: string) => void;
  onInsertLogoOnCanvas?: () => void;
  onOpenProofPreview: () => void;
}

/**
 * Finished artwork uploader (`PDF`, `SVG`, `AI`, `PNG` up to 50 MB) displaying
 * product trim/bleed/DPI specs, sanitized storage verification, and preview thumbnail.
 */
export function ArtworkUploaderPanel({
  widthMm,
  heightMm,
  bleedMm,
  safeMarginMm,
  defaultDpi,
  uploadedArtwork,
  uploading,
  errorMessage,
  onUploadFile,
  onValidationError,
  onInsertLogoOnCanvas,
  onOpenProofPreview,
}: ArtworkUploaderPanelProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [draggingOver, setDraggingOver] = useState(false);

  const specRows: SpecRow[] = [
    { label: "Final Trim Size", value: `${widthMm} × ${heightMm} mm` },
    {
      label: "Artboard with Bleed",
      value: `${widthMm + bleedMm * 2} × ${heightMm + bleedMm * 2} mm (+${bleedMm} mm/side)`,
    },
    { label: "Safe Margin", value: `${safeMarginMm} mm inside trim edge` },
    { label: "Target Print DPI", value: `${defaultDpi} DPI minimum` },
    { label: "Accepted Formats", value: "PDF, SVG, AI, PNG (max 50 MB)" },
  ];

  const estimatedPngDpi =
    uploadedArtwork?.dimensions_px && widthMm > 0
      ? Math.round(uploadedArtwork.dimensions_px.width / (widthMm / 25.4))
      : null;

  function handleSelectedFile(file: File | undefined) {
    if (!file) {
      return;
    }
    const check = prevalidateArtworkFile(file, ALLOWED_ARTWORK_EXTENSIONS);
    if (!check.ok) {
      onValidationError(check.message);
      return;
    }
    onUploadFile(file);
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <Card className="space-y-4 p-5 sm:p-6">
        <div className="space-y-1">
          <Badge tone="accent">Upload Print-Ready File</Badge>
          <h2 className="font-display text-xl font-semibold text-ink">
            Upload Finished Artwork
          </h2>
          <p className="text-sm text-muted">
            Submit vector PDF, Illustrator (.ai), sanitized SVG, or high-resolution PNG
            up to 50 MB. Files are validated by MIME + binary signature and stored privately.
          </p>
        </div>

        {/* Drag & drop dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDraggingOver(true);
          }}
          onDragLeave={() => setDraggingOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDraggingOver(false);
            handleSelectedFile(e.dataTransfer.files[0]);
          }}
          className={[
            "flex flex-col items-center justify-center gap-3 rounded-industrial border-2 border-dashed px-6 py-10 text-center transition-colors",
            draggingOver
              ? "border-accent bg-accent/5"
              : "border-border bg-canvas hover:border-ink/40",
          ].join(" ")}
        >
          {uploading ? (
            <Loader2 className="h-8 w-8 animate-spin text-accent" aria-hidden="true" />
          ) : (
            <UploadCloud className="h-8 w-8 text-accent" aria-hidden="true" />
          )}

          <div className="space-y-1">
            <p className="font-display text-sm font-medium text-ink">
              {uploading
                ? "Validating signature & encrypting into private storage..."
                : "Drag and drop artwork file here, or browse"}
            </p>
            <p className="font-mono text-xs text-muted">
              .PDF · .SVG · .AI · .PNG · Max 50 MB
            </p>
          </div>

          <Button
            variant="secondary"
            size="sm"
            loading={uploading}
            onClick={() => inputRef.current?.click()}
          >
            Choose Artwork File
          </Button>

          <input
            ref={inputRef}
            id="finished-artwork-upload"
            name="artwork_file"
            aria-label="Upload finished print artwork file (PDF, SVG, AI, PNG)"
            data-testid="finished-artwork-file-input"
            type="file"
            accept=".pdf,.svg,.ai,.png,application/pdf,image/svg+xml,image/png,application/postscript"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              handleSelectedFile(file);
            }}
          />
        </div>

        {errorMessage ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-industrial border border-red-200 bg-[var(--color-status-error-bg)] p-3 text-xs text-[var(--color-status-error-ink)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        ) : null}

        {uploadedArtwork ? (
          <div
            data-testid="uploaded-artwork-summary"
            className="space-y-3 rounded-industrial border border-emerald-200 bg-[var(--color-status-success-bg)] p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--color-status-success-ink)]">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{uploadedArtwork.file_name}</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge tone="success">{uploadedArtwork.format.toUpperCase()}</Badge>
                <Badge tone="neutral">{formatBytesCompact(uploadedArtwork.size_bytes)}</Badge>
                {uploadedArtwork.sanitized ? (
                  <Badge tone="success">
                    <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                    SVG Sanitized
                  </Badge>
                ) : null}
              </div>
            </div>

            {uploadedArtwork.dimensions_px ? (
              <p className="font-mono text-xs text-ink">
                Raster Dimensions:{" "}
                <strong>
                  {uploadedArtwork.dimensions_px.width} × {uploadedArtwork.dimensions_px.height} px
                </strong>
                {estimatedPngDpi !== null ? (
                  <span className="ml-2 text-muted">
                    (~{estimatedPngDpi} DPI at {widthMm}mm width
                    {estimatedPngDpi < defaultDpi
                      ? ` — below recommended ${defaultDpi} DPI`
                      : " — meets target DPI"}
                    )
                  </span>
                ) : null}
              </p>
            ) : null}

            {/* Preview thumbnail for raster/SVG signed URLs */}
            {uploadedArtwork.signed_url &&
            (uploadedArtwork.format === "png" || uploadedArtwork.format === "svg") ? (
              <div className="flex justify-center overflow-hidden rounded-industrial border border-border bg-white p-3">
                <Image
                  src={uploadedArtwork.signed_url}
                  alt={`Preview of ${uploadedArtwork.file_name}`}
                  width={uploadedArtwork.dimensions_px?.width ?? 320}
                  height={uploadedArtwork.dimensions_px?.height ?? 200}
                  unoptimized
                  className="max-h-48 w-auto object-contain"
                />
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-industrial border border-border bg-surface px-3 py-2 font-mono text-xs text-ink">
                <FileCode2 className="h-4 w-4 text-accent" aria-hidden="true" />
                <span>
                  Vector master stored safely ({uploadedArtwork.mime_type}). Use
                  Proof Preview to inspect placement against trim & bleed guides.
                </span>
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              <Button variant="primary" size="sm" onClick={onOpenProofPreview}>
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Real-Time Proof Preview</span>
              </Button>
              {onInsertLogoOnCanvas &&
              (uploadedArtwork.format === "png" || uploadedArtwork.format === "svg") ? (
                <Button variant="secondary" size="sm" onClick={onInsertLogoOnCanvas}>
                  <span>Use on Designer Canvas</span>
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}
      </Card>

      {/* Right-hand artwork print specifications */}
      <Card className="space-y-4 p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="h-4 w-4 text-accent" aria-hidden="true" />
          <h3 className="font-display text-base font-semibold text-ink">
            Print-Ready Guidelines
          </h3>
        </div>
        <SpecTable caption="Division & Product Constraints" rows={specRows} />
        <p className="text-xs leading-relaxed text-muted">
          Keep critical logos and typography inside the{" "}
          <strong className="text-ink">{safeMarginMm} mm</strong> safe margin inset so
          guillotine trimming, cable-tie punches, or laser kerf never clip important detail.
        </p>
      </Card>
    </div>
  );
}
