"use client";

import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from "react";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  rightAdornment?: ReactNode;
  containerClassName?: string;
}

/**
 * Boutique-Industrial accessible form input with label, hint, inline error, and optional right adornment.
 */
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    id,
    label,
    error,
    hint,
    rightAdornment,
    className = "",
    containerClassName = "",
    type = "text",
    "aria-describedby": ariaDescribedBy,
    ...rest
  },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;

  const describedBy = [ariaDescribedBy, hintId, errorId].filter(Boolean).join(" ") || undefined;
  const hasError = Boolean(error);

  return (
    <div className={["w-full space-y-1.5", containerClassName].filter(Boolean).join(" ")}>
      {label ? (
        <label
          htmlFor={inputId}
          className="block font-sans text-xs font-medium uppercase tracking-wider text-ink"
        >
          {label}
        </label>
      ) : null}

      <div className="relative flex items-center">
        <input
          ref={ref}
          id={inputId}
          type={type}
          aria-invalid={hasError}
          aria-describedby={describedBy}
          className={[
            "min-h-[44px] w-full rounded-industrial border bg-surface px-3.5 py-2.5 text-sm text-ink",
            "placeholder:text-muted/70 transition-colors duration-150",
            "focus:outline-none focus:ring-2 focus:ring-[#E84A27] focus:ring-offset-1 focus:ring-offset-canvas",
            "disabled:cursor-not-allowed disabled:bg-canvas disabled:opacity-60",
            hasError
              ? "border-[var(--color-status-error-ink)] focus:border-[var(--color-status-error-ink)]"
              : "border-[#E4E2DC] hover:border-ink/40 focus:border-[#E84A27]",
            rightAdornment ? "pr-12" : "",
            className,
          ]
            .filter(Boolean)
            .join(" ")}
          {...rest}
        />

        {rightAdornment ? (
          <div className="absolute right-1.5 flex items-center justify-center">
            {rightAdornment}
          </div>
        ) : null}
      </div>

      {hint ? (
        <p id={hintId} className="text-xs leading-relaxed text-muted">
          {hint}
        </p>
      ) : null}

      {error ? (
        <p
          id={errorId}
          role="alert"
          className="text-xs font-medium leading-relaxed text-[var(--color-status-error-ink)]"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
});
