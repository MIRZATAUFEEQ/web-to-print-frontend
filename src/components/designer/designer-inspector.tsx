"use client";

import { useRef } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ImagePlus,
  Layers,
  Plus,
  RotateCw,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { clampElementInsideSafeBounds } from "@/lib/designer-bounds";
import { ALLOWED_DESIGNER_FONTS } from "@/lib/designer-fitting";
import {
  ALLOWED_LOGO_EXTENSIONS,
  DESIGNER_COLOR_SWATCHES,
  prevalidateArtworkFile,
} from "@/lib/designer-helpers";
import type { CatalogProductTemplate } from "@/types/catalog";
import type {
  DesignerDocument,
  DesignerElement,
  PlaceholderAlign,
  PlaceholderRule,
} from "@/types/domain";
import type { FitPlaceholderResult } from "@/types/designer";

export interface DesignerInspectorProps {
  document: DesignerDocument;
  templates: readonly CatalogProductTemplate[];
  selectedTemplateId: string | null;
  placeholders: readonly PlaceholderRule[];
  selectedElementId: string | null;
  fittedPlaceholders: Record<string, FitPlaceholderResult>;
  uploadingLogo: boolean;
  onSelectTemplate: (templateId: string) => void;
  onSelectElement: (id: string) => void;
  onAddTextElement: () => void;
  onUploadLogoFile: (file: File) => void;
  onLogoValidationError: (message: string) => void;
  onUpdateElement: (updated: DesignerElement, clamped: boolean) => void;
  onDeleteElement: (id: string) => void;
}

const ALIGN_OPTIONS: ReadonlyArray<{
  value: PlaceholderAlign;
  label: string;
  Icon: typeof AlignLeft;
}> = [
  { value: "left", label: "Left", Icon: AlignLeft },
  { value: "center", label: "Center", Icon: AlignCenter },
  { value: "right", label: "Right", Icon: AlignRight },
];

/**
 * Property inspector & layer toolbox for editing text, typography, colours, logo assets,
 * and safe-area-clamped coordinates on mobile and desktop viewports.
 */
export function DesignerInspector({
  document,
  templates,
  selectedTemplateId,
  placeholders,
  selectedElementId,
  fittedPlaceholders,
  uploadingLogo,
  onSelectTemplate,
  onSelectElement,
  onAddTextElement,
  onUploadLogoFile,
  onLogoValidationError,
  onUpdateElement,
  onDeleteElement,
}: DesignerInspectorProps) {
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const selectedElement =
    document.elements.find((el) => el.id === selectedElementId) ??
    document.elements[0] ??
    null;

  const selectedRule = selectedElement?.placeholder_key
    ? placeholders.find((p) => p.key === selectedElement.placeholder_key)
    : undefined;

  const selectedFit = selectedElement
    ? fittedPlaceholders[selectedElement.placeholder_key ?? selectedElement.id]
    : undefined;

  const minFontPt = selectedRule?.min_font_size_pt ?? 6;
  const maxFontPt = selectedRule?.max_font_size_pt ?? 120;

  function patchGeometry(patch: Partial<DesignerElement>) {
    if (!selectedElement) {
      return;
    }
    const candidate: DesignerElement = {
      ...selectedElement,
      ...patch,
    };
    const { element, clamped } = clampElementInsideSafeBounds(candidate, document);
    onUpdateElement(element, clamped);
  }

  function nudgeSelected(dx: number, dy: number) {
    if (!selectedElement) {
      return;
    }
    patchGeometry({
      x_mm: selectedElement.x_mm + dx,
      y_mm: selectedElement.y_mm + dy,
    });
  }

  return (
    <div className="space-y-4">
      {/* Template loader & Quick Add */}
      <Card className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-ink">
            <Layers className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            Template & Elements
          </span>
          <span className="font-mono text-[11px] text-muted">
            {document.elements.length} layer{document.elements.length === 1 ? "" : "s"}
          </span>
        </div>

        {templates.length > 0 ? (
          <div className="space-y-1">
            <label
              htmlFor="template-selector"
              className="block font-sans text-[11px] font-medium uppercase tracking-wider text-muted"
            >
              Active Template
            </label>
            <select
              id="template-selector"
              value={selectedTemplateId ?? ""}
              onChange={(e) => {
                if (e.target.value) {
                  onSelectTemplate(e.target.value);
                }
              }}
              className="min-h-[40px] w-full rounded-industrial border border-border bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
            >
              {templates.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.name} ({tpl.placeholders.length} zones)
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" size="sm" onClick={onAddTextElement}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Text</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            loading={uploadingLogo}
            onClick={() => logoInputRef.current?.click()}
          >
            <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Upload Logo</span>
          </Button>
          <input
            ref={logoInputRef}
            id="designer-logo-upload"
            name="logo_file"
            aria-label="Upload PNG or SVG logo asset"
            type="file"
            accept=".png,.svg,image/png,image/svg+xml"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) {
                return;
              }
              const check = prevalidateArtworkFile(file, ALLOWED_LOGO_EXTENSIONS);
              if (!check.ok) {
                onLogoValidationError(check.message);
                return;
              }
              onUploadLogoFile(file);
            }}
          />
        </div>

        {/* Selectable layer tabs */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {document.elements.map((el) => {
            const active = selectedElement?.id === el.id;
            const rule = el.placeholder_key
              ? placeholders.find((p) => p.key === el.placeholder_key)
              : undefined;
            const label =
              rule?.label ??
              (el.type === "logo" ? "Logo Artwork" : el.text?.slice(0, 14) || el.id);

            return (
              <button
                key={el.id}
                type="button"
                onClick={() => onSelectElement(el.id)}
                className={[
                  "rounded-industrial border px-2.5 py-1 font-mono text-[11px] transition-colors",
                  active
                    ? "border-accent bg-accent/10 font-semibold text-accent"
                    : "border-border bg-canvas text-ink hover:border-ink/40",
                ].join(" ")}
              >
                {label}
              </button>
            );
          })}
        </div>
      </Card>

      {/* Selected element controls */}
      {selectedElement ? (
        <Card className="space-y-4 p-4">
          <div className="flex items-center justify-between gap-2 border-b border-border pb-2.5">
            <div>
              <p className="font-display text-sm font-semibold text-ink">
                {selectedRule?.label ?? `Layer: ${selectedElement.id}`}
              </p>
              <p className="font-mono text-[11px] uppercase text-muted">
                {selectedElement.type}
                {selectedRule?.required ? " · Required" : ""}
              </p>
            </div>

            {selectedRule?.required ? (
              <Badge tone="neutral">Locked Zone</Badge>
            ) : (
              <button
                type="button"
                onClick={() => onDeleteElement(selectedElement.id)}
                aria-label={`Remove ${selectedElement.id}`}
                className="inline-flex h-8 items-center gap-1 rounded-industrial border border-red-200 px-2.5 font-mono text-[11px] text-red-700 hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Delete</span>
              </button>
            )}
          </div>

          {/* Text & Fitting Inspector */}
          {selectedElement.type !== "logo" ? (
            <div className="space-y-3">
              <div className="space-y-1">
                <label
                  htmlFor="inspector-text-input"
                  className="block font-sans text-xs font-medium uppercase tracking-wider text-ink"
                >
                  Placeholder Text
                </label>
                <textarea
                  id="inspector-text-input"
                  rows={2}
                  maxLength={500}
                  value={selectedElement.text ?? ""}
                  onChange={(e) =>
                    onUpdateElement(
                      { ...selectedElement, text: e.target.value },
                      false
                    )
                  }
                  className="w-full rounded-industrial border border-border bg-surface px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </div>

              {selectedFit ? (
                <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-industrial border border-border bg-canvas px-2.5 py-2 text-[11px] font-mono">
                  <span className="text-muted">
                    Resolved:{" "}
                    <strong className="text-ink">
                      {selectedFit.resolved_font_size_pt}pt
                    </strong>{" "}
                    · Track:{" "}
                    <strong className="text-ink">
                      {selectedFit.resolved_tracking_em}em
                    </strong>
                  </span>
                  {selectedFit.fits ? (
                    <Badge tone="success">
                      {selectedRule?.shrink_to_fit &&
                      selectedFit.resolved_font_size_pt <
                        (selectedElement.font_size_pt ?? maxFontPt)
                        ? "Shrink-to-Fit Active"
                        : "Fits Bounds"}
                    </Badge>
                  ) : (
                    <Badge tone="error">Overflow</Badge>
                  )}
                </div>
              ) : null}

              {/* Font family & preferred max font size */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label
                    htmlFor="inspector-font-family"
                    className="block font-sans text-[11px] font-medium uppercase tracking-wider text-muted"
                  >
                    Font Family
                  </label>
                  <select
                    id="inspector-font-family"
                    value={
                      selectedElement.font_family ??
                      selectedRule?.font_family ??
                      "Inter"
                    }
                    onChange={(e) =>
                      onUpdateElement(
                        { ...selectedElement, font_family: e.target.value },
                        false
                      )
                    }
                    className="min-h-[40px] w-full rounded-industrial border border-border bg-surface px-2.5 text-xs text-ink focus:outline-none focus:ring-2 focus:ring-accent"
                  >
                    {ALLOWED_DESIGNER_FONTS.map((font) => (
                      <option key={font} value={font}>
                        {font}
                      </option>
                    ))}
                  </select>
                </div>

                <Input
                  label={`Size (${minFontPt}–${maxFontPt}pt)`}
                  type="number"
                  step={0.5}
                  min={minFontPt}
                  max={maxFontPt}
                  value={selectedElement.font_size_pt ?? maxFontPt}
                  onChange={(e) => {
                    const parsed = Number(e.target.value);
                    if (!Number.isFinite(parsed)) {
                      return;
                    }
                    const clampedPt = Math.min(
                      Math.max(parsed, minFontPt),
                      maxFontPt
                    );
                    onUpdateElement(
                      { ...selectedElement, font_size_pt: clampedPt },
                      false
                    );
                  }}
                />
              </div>

              {/* Alignment & Color swatches */}
              <div className="space-y-2">
                <span className="block font-sans text-[11px] font-medium uppercase tracking-wider text-muted">
                  Alignment & Colour
                </span>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex rounded-industrial border border-border bg-canvas p-0.5">
                    {ALIGN_OPTIONS.map(({ value, label, Icon }) => {
                      const active =
                        (selectedElement.align ?? selectedRule?.align ?? "left") ===
                        value;
                      return (
                        <button
                          key={value}
                          type="button"
                          aria-label={`Align ${label}`}
                          onClick={() =>
                            onUpdateElement(
                              { ...selectedElement, align: value },
                              false
                            )
                          }
                          className={[
                            "inline-flex h-8 w-8 items-center justify-center rounded-industrial transition-colors",
                            active
                              ? "bg-accent text-white"
                              : "text-muted hover:text-ink",
                          ].join(" ")}
                        >
                          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {DESIGNER_COLOR_SWATCHES.map((swatch) => {
                      const active =
                        (selectedElement.color ?? "#141413").toUpperCase() ===
                        swatch.toUpperCase();
                      return (
                        <button
                          key={swatch}
                          type="button"
                          aria-label={`Set colour ${swatch}`}
                          onClick={() =>
                            onUpdateElement(
                              { ...selectedElement, color: swatch },
                              false
                            )
                          }
                          className={[
                            "h-6 w-6 rounded-industrial border transition-transform",
                            active
                              ? "scale-110 ring-2 ring-accent ring-offset-1"
                              : "border-border",
                          ].join(" ")}
                          style={{ backgroundColor: swatch }}
                        />
                      );
                    })}
                    <input
                      type="color"
                      aria-label="Custom text colour"
                      value={selectedElement.color ?? "#141413"}
                      onChange={(e) =>
                        onUpdateElement(
                          { ...selectedElement, color: e.target.value },
                          false
                        )
                      }
                      className="h-6 w-8 cursor-pointer rounded border border-border bg-surface p-0"
                    />
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-2 rounded-industrial border border-border bg-canvas p-3 text-xs text-muted">
              <p className="font-mono text-[11px] text-ink">
                {selectedElement.asset_path
                  ? `Linked File: ${selectedElement.asset_path.split("/").pop()}`
                  : "No logo image attached yet."}
              </p>
              <Button
                variant="secondary"
                size="sm"
                loading={uploadingLogo}
                onClick={() => logoInputRef.current?.click()}
              >
                <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {selectedElement.asset_path ? "Replace PNG/SVG Logo" : "Upload PNG/SVG Logo"}
                </span>
              </Button>
            </div>
          )}

          {/* Print-area geometry & accessible nudge buttons */}
          <div className="space-y-2 border-t border-border pt-3">
            <div className="flex items-center justify-between">
              <span className="font-sans text-[11px] font-medium uppercase tracking-wider text-muted">
                Safe-Zone Position & Transform (mm / deg)
              </span>
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Nudge left 1mm"
                  onClick={() => nudgeSelected(-1, 0)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded border border-border bg-canvas text-ink hover:border-ink/40"
                >
                  <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Nudge up 1mm"
                  onClick={() => nudgeSelected(0, -1)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded border border-border bg-canvas text-ink hover:border-ink/40"
                >
                  <ArrowUp className="h-3 w-3" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Nudge down 1mm"
                  onClick={() => nudgeSelected(0, 1)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded border border-border bg-canvas text-ink hover:border-ink/40"
                >
                  <ArrowDown className="h-3 w-3" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Nudge right 1mm"
                  onClick={() => nudgeSelected(1, 0)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded border border-border bg-canvas text-ink hover:border-ink/40"
                >
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Input
                label="X (mm)"
                type="number"
                step={0.5}
                value={selectedElement.x_mm}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (Number.isFinite(val)) patchGeometry({ x_mm: val });
                }}
              />
              <Input
                label="Y (mm)"
                type="number"
                step={0.5}
                value={selectedElement.y_mm}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (Number.isFinite(val)) patchGeometry({ y_mm: val });
                }}
              />
              <Input
                label="Width (mm)"
                type="number"
                step={0.5}
                min={4}
                value={selectedElement.width_mm}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (Number.isFinite(val)) patchGeometry({ width_mm: val });
                }}
              />
              <Input
                label="Height (mm)"
                type="number"
                step={0.5}
                min={4}
                value={selectedElement.height_mm}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (Number.isFinite(val)) patchGeometry({ height_mm: val });
                }}
              />
            </div>

            <div className="flex items-end gap-2">
              <Input
                label="Rotation (°)"
                type="number"
                step={5}
                min={-180}
                max={180}
                value={selectedElement.rotation_deg}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (Number.isFinite(val)) patchGeometry({ rotation_deg: val });
                }}
              />
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  patchGeometry({
                    rotation_deg: ((selectedElement.rotation_deg + 15 + 180) % 360) - 180,
                  })
                }
              >
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>+15°</span>
              </Button>
            </div>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
