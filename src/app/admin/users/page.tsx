"use client";

import { RoleGuard } from "@/components/auth/role-guard";
import { AdminUsersManager } from "@/components/admin/admin-users-manager";

/**
 * Staff User Account & Role Management route (`/admin/users`).
 */
export default function AdminUsersPage() {
  return (
    <RoleGuard allowedRoles={["admin"]}>
      <AdminUsersManager />
    </RoleGuard>
  );
}
