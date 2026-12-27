"use client";

import { RoleGuard } from "@/components/auth/role-guard";
import { AdminCatalogManager } from "@/components/admin/admin-catalog-manager";

/**
 * Staff Catalog, Product Parameter & Template Management route (`/admin/catalog`).
 */
export default function AdminCatalogPage() {
  return (
    <RoleGuard allowedRoles={["admin"]}>
      <AdminCatalogManager />
    </RoleGuard>
  );
}
