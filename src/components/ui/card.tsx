import type { HTMLAttributes, ReactNode } from "react";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

/**
 * Architectural surface card with hairline neutral border.
 */
export function Card({ className = "", children, ...rest }: CardProps) {
  return (
    <div
      className={[
        "rounded-industrial border border-border bg-surface shadow-industrial",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    >
      {children}
    </div>
  );
}
