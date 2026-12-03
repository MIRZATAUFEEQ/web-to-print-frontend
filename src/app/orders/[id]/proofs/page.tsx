"use client";

import { useParams } from "next/navigation";
import { RoleGuard } from "@/components/auth/role-guard";
import { ProofReviewWorkspace } from "@/components/orders/proof-review-workspace";

/**
 * Authenticated Customer Proof Review, CSV Variable-Data Upload & Approval route (`/orders/[id]/proofs`).
 */
export default function OrderProofsPage() {
  const params = useParams<{ id: string }>();
  const orderId = typeof params.id === "string" ? params.id : "";

  return (
    <RoleGuard allowedRoles={["customer", "admin"]}>
      <ProofReviewWorkspace orderId={orderId} />
    </RoleGuard>
  );
}
