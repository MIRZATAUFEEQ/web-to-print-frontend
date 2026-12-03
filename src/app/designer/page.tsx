"use client";

import { Suspense } from "react";
import { RoleGuard } from "@/components/auth/role-guard";
import { DesignerWorkspace } from "@/components/designer/designer-workspace";

/**
 * Authenticated Web-to-Print Designer & Finished Artwork Upload route (`/designer`).
 */
export default function DesignerPage() {
  return (
    <RoleGuard allowedRoles={["customer", "admin"]}>
      <Suspense
        fallback={
          <main className="mx-auto max-w-6xl px-4 py-12 text-sm text-muted">
            Loading Web-to-Print Designer...
          </main>
        }
      >
        <DesignerWorkspace />
      </Suspense>
    </RoleGuard>
  );
}
