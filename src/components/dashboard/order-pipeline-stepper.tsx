import { Check } from "lucide-react";
import {
  getOrderStageIndex,
  ORDER_PIPELINE_STEPS,
} from "@/lib/customer-helpers";
import type { OrderStage } from "@/types/domain";

export interface OrderPipelineStepperProps {
  stage: OrderStage;
}

/**
 * Responsive 6-stage order progress stepper (`Quote -> Order -> Artwork -> Proof -> Production -> Completed`).
 */
export function OrderPipelineStepper({ stage }: OrderPipelineStepperProps) {
  const activeIndex = getOrderStageIndex(stage);

  return (
    <ol
      aria-label="Order pipeline progress"
      className="grid grid-cols-6 gap-1 rounded-industrial border border-border bg-canvas p-2"
    >
      {ORDER_PIPELINE_STEPS.map((step, index) => {
        const isCompleted = index < activeIndex || stage === "completed";
        const isCurrent = index === activeIndex && stage !== "completed";

        return (
          <li
            key={step.stage}
            aria-current={isCurrent ? "step" : undefined}
            className="flex min-w-0 flex-col items-center gap-1 text-center"
          >
            <div className="flex w-full items-center">
              <div
                className={[
                  "h-0.5 flex-1",
                  index === 0
                    ? "bg-transparent"
                    : index <= activeIndex
                      ? "bg-accent"
                      : "bg-border",
                ].join(" ")}
              />
              <span
                className={[
                  "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border font-mono text-[10px] font-semibold tabular-nums",
                  isCompleted
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : isCurrent
                      ? "border-accent bg-accent text-white"
                      : "border-border bg-surface text-muted",
                ].join(" ")}
              >
                {isCompleted ? (
                  <Check className="h-3 w-3" aria-hidden="true" />
                ) : (
                  index + 1
                )}
              </span>
              <div
                className={[
                  "h-0.5 flex-1",
                  index === ORDER_PIPELINE_STEPS.length - 1
                    ? "bg-transparent"
                    : index < activeIndex
                      ? "bg-accent"
                      : "bg-border",
                ].join(" ")}
              />
            </div>

            <span
              className={[
                "w-full truncate font-mono text-[10px] uppercase tracking-wider",
                isCurrent
                  ? "font-semibold text-accent"
                  : isCompleted
                    ? "font-medium text-ink"
                    : "text-muted",
              ].join(" ")}
            >
              <span className="sm:hidden">{step.shortLabel}</span>
              <span className="hidden sm:inline">{step.label}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
