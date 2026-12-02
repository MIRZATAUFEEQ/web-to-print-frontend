"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Activity, AlertTriangle, CheckCircle2, RefreshCw } from "lucide-react";
import { ApiClientError, apiClient, getApiBaseUrl } from "@/lib/api-client";
import type { HealthResponse } from "@/types/domain";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SpecTable } from "@/components/ui/spec-table";

type HealthState =
  | { status: "loading" }
  | { status: "ok"; data: HealthResponse }
  | { status: "error"; message: string; code: string };

/**
 * Live health-check diagnostic card verifying connectivity to web-to-print-api.
 */
export function HealthStatusCard() {
  const [state, setState] = useState<HealthState>({ status: "loading" });

  const checkHealth = useCallback(async () => {
    setState({ status: "loading" });
    try {
      const data = await apiClient.getHealth();
      setState({ status: "ok", data });
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        setState({ status: "error", message: err.message, code: err.code });
        return;
      }
      setState({
        status: "error",
        message: "Unable to reach web-to-print-api",
        code: "UNKNOWN_ERROR",
      });
    }
  }, []);

  useEffect(() => {
    void checkHealth();
  }, [checkHealth]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
    >
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-accent" aria-hidden="true" />
              <h2 className="text-base font-semibold text-ink">
                API Connectivity Probe
              </h2>
            </div>
            <p className="text-xs text-muted">
              Live status from <code className="font-mono text-ink">/api/v1/health</code>
            </p>
          </div>

          {state.status === "loading" ? (
            <Badge tone="neutral">Checking</Badge>
          ) : state.status === "ok" ? (
            <Badge tone="success">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Online · {state.data.version}</span>
            </Badge>
          ) : (
            <Badge tone="error">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{state.code}</span>
            </Badge>
          )}
        </div>

        <div className="mt-4">
          {state.status === "error" ? (
            <div
              role="alert"
              className="rounded-industrial border border-red-200 bg-[var(--color-status-error-bg)] px-3.5 py-2.5 text-xs text-[var(--color-status-error-ink)]"
            >
              {state.message}. Ensure <code className="font-mono">web-to-print-api</code> is running at{" "}
              <code className="font-mono">{getApiBaseUrl()}</code>.
            </div>
          ) : null}

          <SpecTable
            className="mt-4"
            rows={[
              {
                label: "Endpoint",
                value: `${getApiBaseUrl()}/api/v1/health`,
              },
              {
                label: "API Version",
                value: state.status === "ok" ? state.data.version : "v1",
              },
              {
                label: "Last Checked",
                value:
                  state.status === "ok"
                    ? state.data.timestamp
                    : state.status === "loading"
                      ? "Probing..."
                      : "Unavailable",
              },
            ]}
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="font-mono text-[11px] text-muted tabular-nums">
            STRICT CONTRACTS · BEARER JWT READY
          </p>
          <Button
            variant="secondary"
            size="sm"
            loading={state.status === "loading"}
            onClick={() => void checkHealth()}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Re-check API</span>
          </Button>
        </div>
      </Card>
    </motion.div>
  );
}
