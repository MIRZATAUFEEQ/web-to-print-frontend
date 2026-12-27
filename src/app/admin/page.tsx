"use client";

import { RoleGuard } from "@/components/auth/role-guard";
import { AdminPipelineWorkspace } from "@/components/admin/admin-pipeline-workspace";

/**
 * Staff Production Pipeline Console & Completed Archive route (`/admin`).
 */
export default function AdminPage() {
  return (
    <RoleGuard allowedRoles={["admin"]}>
      <AdminPipelineWorkspace />
    </RoleGuard>
  );
}
