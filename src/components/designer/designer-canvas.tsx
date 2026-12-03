"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Maximize2, ShieldCheck, ZoomIn, ZoomOut } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { clampElementInsideSafeBounds, getSafeAreaBounds } from "@/lib/designer-bounds";
import { DESIGNER_MM_PER_PT, fitPlaceholderText } from "@/lib/designer-fitting";
import type {
  DesignerDocument,
  DesignerElement,
  PlaceholderAlign,
  PlaceholderRule,
} from "@/types/domain";
import type { FitPlaceholderResult } from "@/types/designer";

export interface DesignerCanvasProps {
  document: DesignerDocument;
  placeholders: readonly PlaceholderRule[];
  selectedElementId: string | null;
  fittedPlaceholders: Record<string, FitPlaceholderResult>;
  logoSignedUrls: Record<string, string>;
  defaultDpi: number;
  backgroundHex?: string;
  onSelectElement: (id: string) => void;
  onChangeElement: (updated: DesignerElement, wasClamped: boolean) => void;
}

interface PointerInteractionState {
  mode: "move" | "resize";
  elementId: string;
  startClientX: number;
  startClientY: number;
  initialElement: DesignerElement;
  scaleMmPerPxX: number;
  scaleMmPerPxY: number;
}

function getSvgTextAnchor(align: PlaceholderAlign | undefined): {
  anchor: "start" | "middle" | "end";
  offsetX: (w: number) => number;
} {
  switch (align) {
    case "center":
      return { anchor: "middle", offsetX: (w) => w / 2 };
    case "right":
      return { anchor: "end", offsetX: (w) => w };
    default:
      return { anchor: "start", offsetX: () => 0 };
  }
}

/**
 * Scaled millimetre SVG/HTML5 interactive designer canvas displaying Bleed, Trim, and
 * Safe Margin guides with pointer-clamped move/resize and keyboard arrow nudging.
 */
export function DesignerCanvas({
  document,
  placeholders,
  selectedElementId,
  fittedPlaceholders,
  logoSignedUrls,
  defaultDpi,
  backgroundHex = "#FFFFFF",
  onSelectElement,
  onChangeElement,
}: DesignerCanvasProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [zoomPercent, setZoomPercent] = useState<number>(100);
  const [clampNotice, setClampNotice] = useState<string | null>(null);
  const interactionRef = useRef<PointerInteractionState | null>(null);

  const totalWidthMm = Math.max(10, document.width_mm + document.bleed_mm * 2);
  const totalHeightMm = Math.max(10, document.height_mm + document.bleed_mm * 2);
  const safe = useMemo(() => getSafeAreaBounds(document), [document]);
  const safeWidthMm = Math.max(1, safe.safe_right_mm - safe.safe_left_mm);
  const safeHeightMm = Math.max(1, safe.safe_bottom_mm - safe.safe_top_mm);

  const placeholderByKey = useMemo(() => {
    const map = new Map<string, PlaceholderRule>();
    for (const rule of placeholders) {
      map.set(rule.key, rule);
    }
    return map;
  }, [placeholders]);

  const showClampFeedback = useCallback((clamped: boolean) => {
    if (clamped) {
      setClampNotice(`Clamped inside ${document.safe_margin_mm}mm printable safe zone`);
    } else {
      setClampNotice(null);
    }
  }, [document.safe_margin_mm]);

  useEffect(() => {
    if (!clampNotice) {
      return;
    }
    const timer = window.setTimeout(() => setClampNotice(null), 2200);
    return () => window.clearTimeout(timer);
  }, [clampNotice]);

  useEffect(() => {
    function handleWindowPointerMove(event: PointerEvent) {
      const current = interactionRef.current;
      if (!current) {
        return;
      }

      const deltaMmX = (event.clientX - current.startClientX) * current.scaleMmPerPxX;
      const deltaMmY = (event.clientY - current.startClientY) * current.scaleMmPerPxY;

      const candidate: DesignerElement =
        current.mode === "move"
          ? {
              ...current.initialElement,
              x_mm: current.initialElement.x_mm + deltaMmX,
              y_mm: current.initialElement.y_mm + deltaMmY,
            }
          : {
              ...current.initialElement,
              width_mm: Math.max(4, current.initialElement.width_mm + deltaMmX),
              height_mm: Math.max(4, current.initialElement.height_mm + deltaMmY),
            };

      const { element: clampedEl, clamped } = clampElementInsideSafeBounds(
        candidate,
        document
      );
      showClampFeedback(clamped);
      onChangeElement(clampedEl, clamped);
    }

    function handleWindowPointerUp() {
      interactionRef.current = null;
    }

    window.addEventListener("pointermove", handleWindowPointerMove);
    window.addEventListener("pointerup", handleWindowPointerUp);
    window.addEventListener("pointercancel", handleWindowPointerUp);
    return () => {
      window.removeEventListener("pointermove", handleWindowPointerMove);
      window.removeEventListener("pointerup", handleWindowPointerUp);
      window.removeEventListener("pointercancel", handleWindowPointerUp);
    };
  }, [document, onChangeElement, showClampFeedback]);

  function startPointerInteraction(
    event: React.PointerEvent<SVGElement>,
    mode: "move" | "resize",
    element: DesignerElement
  ) {
    event.stopPropagation();
    onSelectElement(element.id);

    const svgEl = svgRef.current;
    if (!svgEl) {
      return;
    }
    const rect = svgEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }

    interactionRef.current = {
      mode,
      elementId: element.id,
      startClientX: event.clientX,
      startClientY: event.clientY,
      initialElement: element,
      scaleMmPerPxX: totalWidthMm / rect.width,
      scaleMmPerPxY: totalHeightMm / rect.height,
    };
  }

  function handleElementKeyDown(
    event: React.KeyboardEvent<SVGGElement>,
    element: DesignerElement
  ) {
    const stepMm = event.shiftKey ? 5 : 1;
    let dx = 0;
    let dy = 0;

    if (event.key === "ArrowLeft") dx = -stepMm;
    else if (event.key === "ArrowRight") dx = stepMm;
    else if (event.key === "ArrowUp") dy = -stepMm;
    else if (event.key === "ArrowDown") dy = stepMm;
    else return;

    event.preventDefault();
    const { element: clampedEl, clamped } = clampElementInsideSafeBounds(
      {
        ...element,
        x_mm: element.x_mm + dx,
        y_mm: element.y_mm + dy,
      },
      document
    );
    showClampFeedback(clamped);
    onChangeElement(clampedEl, clamped);
  }

  return (
    <div className="space-y-3">
      {/* Canvas toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-industrial border border-border bg-surface px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="neutral" className="font-mono">
            Trim: {document.width_mm} × {document.height_mm} mm
          </Badge>
          <Badge tone="accent" className="font-mono">
            Bleed: +{document.bleed_mm} mm
          </Badge>
          <Badge tone="success" className="font-mono">
            Safe Inset: {document.safe_margin_mm} mm · {defaultDpi} DPI
          </Badge>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoomPercent((z) => Math.max(60, z - 15))}
            aria-label="Zoom out canvas"
            className="inline-flex h-8 w-8 items-center justify-center rounded-industrial border border-border bg-canvas text-ink hover:border-ink/40"
          >
            <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <span className="min-w-[3.2rem] text-center font-mono text-xs tabular-nums text-muted">
            {zoomPercent}%
          </span>
          <button
            type="button"
            onClick={() => setZoomPercent((z) => Math.min(160, z + 15))}
            aria-label="Zoom in canvas"
            className="inline-flex h-8 w-8 items-center justify-center rounded-industrial border border-border bg-canvas text-ink hover:border-ink/40"
          >
            <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setZoomPercent(100)}
            aria-label="Reset zoom to fit"
            className="inline-flex h-8 items-center gap-1 rounded-industrial border border-border bg-canvas px-2 font-mono text-[11px] uppercase text-ink hover:border-ink/40"
          >
            <Maximize2 className="h-3 w-3" aria-hidden="true" />
            <span>Fit</span>
          </button>
        </div>
      </div>

      {/* Print-zone legend + boundary clamp status */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
        <div className="flex flex-wrap items-center gap-4 font-mono text-[11px] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 border border-dashed border-[#E84A27] bg-[#E84A27]/15" />
            Bleed Edge
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 border border-ink" />
            Trim Cut Line
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 border border-dashed border-emerald-700" />
            Printable Safe Zone
          </span>
        </div>

        {clampNotice ? (
          <span
            role="status"
            className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-accent"
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            {clampNotice}
          </span>
        ) : (
          <span className="font-mono text-[11px] text-muted">
            Tip: Drag elements or use Arrow keys (Shift = 5mm)
          </span>
        )}
      </div>

      {/* Scaled interactive SVG workspace */}
      <div className="relative overflow-auto rounded-industrial border border-border bg-[#EBE8E0] p-4 sm:p-6">
        <div
          className="mx-auto transition-[max-width] duration-150"
          style={{
            width: `${zoomPercent}%`,
            maxWidth: `${Math.round(680 * (zoomPercent / 100))}px`,
            minWidth: "240px",
          }}
        >
          <svg
            ref={svgRef}
            data-testid="designer-canvas-svg"
            viewBox={`0 0 ${totalWidthMm} ${totalHeightMm}`}
            className="h-auto w-full touch-none select-none shadow-industrial"
            role="img"
            aria-label={`Printable artwork canvas ${document.width_mm} by ${document.height_mm} millimetres`}
          >
            {/* Full bleed sheet background */}
            <rect
              x={0}
              y={0}
              width={totalWidthMm}
              height={totalHeightMm}
              fill={backgroundHex}
            />

            {/* Outer bleed highlight zone when bleed > 0 */}
            {document.bleed_mm > 0 ? (
              <rect
                x={0.15}
                y={0.15}
                width={totalWidthMm - 0.3}
                height={totalHeightMm - 0.3}
                fill="none"
                stroke="#E84A27"
                strokeWidth={0.45}
                strokeDasharray="1.8 1.2"
              />
            ) : null}

            {/* Trim cut line */}
            <rect
              x={document.bleed_mm}
              y={document.bleed_mm}
              width={document.width_mm}
              height={document.height_mm}
              fill="none"
              stroke="#141413"
              strokeWidth={0.45}
            />

            {/* Safe margin guide */}
            <rect
              x={document.bleed_mm + document.safe_margin_mm}
              y={document.bleed_mm + document.safe_margin_mm}
              width={safeWidthMm}
              height={safeHeightMm}
              fill="none"
              stroke="#047857"
              strokeWidth={0.4}
              strokeDasharray="1.4 1.2"
            />

            {/* Design elements */}
            {document.elements.map((element) => {
              const isSelected = element.id === selectedElementId;
              const centerX = document.bleed_mm + element.x_mm + element.width_mm / 2;
              const centerY = document.bleed_mm + element.y_mm + element.height_mm / 2;
              const transform =
                `translate(${centerX}, ${centerY}) ` +
                `rotate(${element.rotation_deg}) ` +
                `translate(${-element.width_mm / 2}, ${-element.height_mm / 2})`;

              const rule = element.placeholder_key
                ? placeholderByKey.get(element.placeholder_key)
                : undefined;

              const fitKey = element.placeholder_key ?? element.id;
              const fit: FitPlaceholderResult | undefined =
                element.type === "logo"
                  ? undefined
                  : fittedPlaceholders[fitKey] ??
                    fitPlaceholderText({
                      text: element.text ?? "",
                      width_mm: element.width_mm,
                      height_mm: element.height_mm,
                      font_family: element.font_family ?? rule?.font_family ?? "Inter",
                      shrink_to_fit: rule?.shrink_to_fit ?? true,
                      min_font_size_pt:
                        rule?.min_font_size_pt ?? Math.min(6, element.font_size_pt ?? 12),
                      max_font_size_pt:
                        rule?.max_font_size_pt ?? Math.max(6, element.font_size_pt ?? 24),
                      tracking_min_em: rule?.tracking_min_em ?? -0.05,
                      tracking_max_em: rule?.tracking_max_em ?? 0.25,
                      max_lines: rule?.max_lines ?? 6,
                      preferred_font_size_pt: element.font_size_pt,
                      preferred_tracking_em: element.tracking_em,
                    });

              const resolvedFontPt =
                fit?.resolved_font_size_pt ?? element.font_size_pt ?? 14;
              const resolvedTrackingEm =
                fit?.resolved_tracking_em ?? element.tracking_em ?? 0;
              const fontSizeMm = resolvedFontPt * DESIGNER_MM_PER_PT;
              const lineStepMm = fontSizeMm * 1.18;
              const lines = fit?.lines ?? (element.text ? [element.text] : []);
              const { anchor, offsetX } = getSvgTextAnchor(element.align ?? rule?.align);
              const anchorX = offsetX(element.width_mm);
              const blockHeightMm =
                lines.length <= 1
                  ? fontSizeMm * 0.85
                  : fontSizeMm * 0.85 + (lines.length - 1) * lineStepMm;
              const startBaselineY = Math.max(
                fontSizeMm * 0.85,
                (element.height_mm - blockHeightMm) / 2 + fontSizeMm * 0.85
              );

              const logoUrl = element.asset_path
                ? logoSignedUrls[element.asset_path]
                : undefined;
              const hasOverflow = fit ? !fit.fits : false;

              const strokeColor = hasOverflow
                ? "#DC2626"
                : isSelected
                  ? "#E84A27"
                  : "#94A3B8";

              return (
                <g
                  key={element.id}
                  data-testid={`canvas-element-${element.id}`}
                  transform={transform}
                  tabIndex={0}
                  role="button"
                  aria-label={`${element.type} element ${element.placeholder_key ?? element.id}`}
                  onPointerDown={(e) => startPointerInteraction(e, "move", element)}
                  onKeyDown={(e) => handleElementKeyDown(e, element)}
                  onFocus={() => onSelectElement(element.id)}
                  style={{ cursor: "grab", outline: "none" }}
                >
                  {/* Hit box & selection border */}
                  <rect
                    x={0}
                    y={0}
                    width={element.width_mm}
                    height={element.height_mm}
                    fill={element.type === "logo" ? "#F8FAFC" : "transparent"}
                    fillOpacity={element.type === "logo" ? 0.55 : 0}
                    stroke={strokeColor}
                    strokeWidth={isSelected || hasOverflow ? 0.55 : 0.25}
                    strokeDasharray={isSelected ? undefined : "1 0.8"}
                  />

                  {element.type === "logo" ? (
                    logoUrl ? (
                      <image
                        href={logoUrl}
                        x={0.4}
                        y={0.4}
                        width={Math.max(1, element.width_mm - 0.8)}
                        height={Math.max(1, element.height_mm - 0.8)}
                        preserveAspectRatio="xMidYMid meet"
                      />
                    ) : (
                      <text
                        x={element.width_mm / 2}
                        y={element.height_mm / 2 + 1}
                        textAnchor="middle"
                        fontFamily="JetBrains Mono, monospace"
                        fontSize={Math.max(2.2, Math.min(4.8, element.height_mm * 0.22))}
                        fill="#57554F"
                      >
                        {element.asset_path
                          ? element.asset_path.split("/").pop()?.slice(0, 22)
                          : "LOGO SLOT"}
                      </text>
                    )
                  ) : lines.length > 0 ? (
                    <text
                      x={anchorX}
                      y={startBaselineY}
                      textAnchor={anchor}
                      fontFamily={element.font_family ?? rule?.font_family ?? "Inter"}
                      fontSize={fontSizeMm}
                      letterSpacing={`${resolvedTrackingEm}em`}
                      fill={element.color ?? rule?.default_color ?? "#141413"}
                    >
                      {lines.map((line, lineIdx) => (
                        <tspan
                          key={`${element.id}-l-${lineIdx}`}
                          x={anchorX}
                          y={startBaselineY + lineIdx * lineStepMm}
                        >
                          {line}
                        </tspan>
                      ))}
                    </text>
                  ) : (
                    <text
                      x={element.width_mm / 2}
                      y={element.height_mm / 2 + 1}
                      textAnchor="middle"
                      fontFamily="JetBrains Mono, monospace"
                      fontSize={Math.max(2.2, Math.min(4.2, element.height_mm * 0.25))}
                      fill="#9CA3AF"
                    >
                      {rule ? rule.label : "Empty text"}
                    </text>
                  )}

                  {/* Resize handle on active selected element */}
                  {isSelected ? (
                    <rect
                      data-testid={`resize-handle-${element.id}`}
                      x={element.width_mm - 2.6}
                      y={element.height_mm - 2.6}
                      width={3.2}
                      height={3.2}
                      rx={0.4}
                      fill="#E84A27"
                      stroke="#FFFFFF"
                      strokeWidth={0.45}
                      style={{ cursor: "nwse-resize" }}
                      onPointerDown={(e) => startPointerInteraction(e, "resize", element)}
                    />
                  ) : null}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Inline overflow warning strip if any text placeholder exceeded min_font_size */}
      {Object.entries(fittedPlaceholders).some(([, result]) => !result.fits) ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-industrial border border-red-200 bg-[var(--color-status-error-bg)] px-3.5 py-2.5 text-xs text-[var(--color-status-error-ink)]"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            One or more text fields exceed their placeholder bounds even at minimum font size.
            Shorten the text or widen the element box before saving.
          </span>
        </div>
      ) : null}
    </div>
  );
}
