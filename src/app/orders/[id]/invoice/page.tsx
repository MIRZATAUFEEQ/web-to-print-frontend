"use client";

import { useParams } from "next/navigation";
import { RoleGuard } from "@/components/auth/role-guard";
import { InvoiceDocument } from "@/components/orders/invoice-document";

/**
 * Authenticated customer VAT Invoice & Receipt route (`/orders/[id]/invoice`).
 */
export default function OrderInvoicePage() {
  const params = useParams<{ id: string }>();
  const orderId = typeof params.id === "string" ? params.id : "";

  return (
    <RoleGuard allowedRoles={["customer", "admin"]}>
      <InvoiceDocument orderId={orderId} />
    </RoleGuard>
  );
}
