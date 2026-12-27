"use client";

import { useParams } from "next/navigation";
import { RoleGuard } from "@/components/auth/role-guard";
import { AdminOrderDossier } from "@/components/admin/admin-order-dossier";

/**
 * Staff Order Dossier route (`/admin/orders/[id]`).
 */
export default function AdminOrderDossierPage() {
  const params = useParams<{ id: string }>();
  const orderId = typeof params.id === "string" ? params.id : "";

  return (
    <RoleGuard allowedRoles={["admin"]}>
      <AdminOrderDossier orderId={orderId} />
    </RoleGuard>
  );
}
