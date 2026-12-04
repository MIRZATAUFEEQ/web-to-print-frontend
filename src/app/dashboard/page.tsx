"use client";

import { RoleGuard } from "@/components/auth/role-guard";
import { CustomerDashboardWorkspace } from "@/components/dashboard/customer-dashboard-workspace";

export default function DashboardPage() {
  return (
    <RoleGuard
      allowedRoles={["customer", "admin"]}
      loadingTitle="Loading Customer Dashboard"
      loadingDescription="Verifying your authenticated session and loading your print jobs, proofs, saved designs, and invoices..."
    >
      <CustomerDashboardWorkspace />
    </RoleGuard>
  );
}
