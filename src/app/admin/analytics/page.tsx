"use client";

import { RoleGuard } from "@/components/auth/role-guard";
import { AdminAnalyticsView } from "@/components/admin/admin-analytics-view";

/**
 * Staff Revenue Analytics, Throughput & Xero Export route (`/admin/analytics`).
 */
export default function AdminAnalyticsPage() {
  return (
    <RoleGuard allowedRoles={["admin"]}>
      <AdminAnalyticsView />
    </RoleGuard>
  );
}
