"use client";

import { Suspense } from "react";
import { RoleGuard } from "@/components/auth/role-guard";
import { CheckoutWorkspace } from "@/components/orders/checkout-workspace";

/**
 * Authenticated transactional checkout review page (`/checkout`).
 */
export default function CheckoutPage() {
  return (
    <RoleGuard allowedRoles={["customer", "admin"]}>
      <Suspense
        fallback={
          <main className="mx-auto max-w-5xl px-4 py-12 text-sm text-muted">
            Loading transactional checkout...
          </main>
        }
      >
        <CheckoutWorkspace />
      </Suspense>
    </RoleGuard>
  );
}
