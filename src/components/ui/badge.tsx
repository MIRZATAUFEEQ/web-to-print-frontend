import type { ReactNode } from "react";

export type BadgeTone = "neutral" | "accent" | "success" | "warning" | "error";

export interface BadgeProps {
  tone?: BadgeTone;
  mono?: boolean;
  className?: string;
  children: ReactNode;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-canvas text-muted border-border",
  accent: "bg-accent/10 text-accent border-accent/30",
  success:
    "bg-[var(--color-status-success-bg)] text-[var(--color-status-success-ink)] border-emerald-200",
  warning:
    "bg-[var(--color-status-warning-bg)] text-[var(--color-status-warning-ink)] border-amber-200",
  error:
    "bg-[var(--color-status-error-bg)] text-[var(--color-status-error-ink)] border-red-200",
};

/**
 * Compact technical status or specification badge.
 */
export function Badge({
  tone = "neutral",
  mono = true,
  className = "",
  children,
}: BadgeProps) {
  return (
    <span
      className={[
        "inline-flex items-center gap-1.5 rounded-industrial border px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wider",
        mono ? "font-mono tabular-nums" : "font-sans",
        TONE_CLASSES[tone],
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {children}
    </span>
  );
}
