import type {
  AuthOrganizationView,
  AuthProfileView,
} from "./auth";
import type { SavedDesignConfiguration, SavedDesignView } from "./designer";
import type {
  DivisionSlug,
  OrderStage,
  PaymentStatus,
  PricingBreakdown,
  ProofStatus,
} from "./domain";
import type { ProofApprovalLogView, ProofVersionView } from "./proofs";

/**
 * Active or pending proof item surfaced inside Customer Dashboard (PRD §10 module #2).
 * Explicitly excludes private `production_files` paths or signed URLs.
 */
export interface CustomerProofSummaryItem {
  order_id: string;
  order_number: string;
  order_item_id: string;
  proof_id: string;
  product_id: string;
  product_name: string;
  division_slug: DivisionSlug;
  version_number: number;
  status: ProofStatus;
  signed_preview_url: string | null;
  customer_comment: string | null;
  proofs_url: string;
  created_at: string;
}

/**
 * Customer-safe order line item returned inside `GET /api/v1/customer/orders/:id`.
 */
export interface CustomerOrderItemSummary {
  id: string;
  product_id: string;
  saved_design_id: string | null;
  division_slug: DivisionSlug;
  product_name: string;
  configuration: SavedDesignConfiguration;
  uploaded_artwork_path: string | null;
  quantity: number;
  unit_price_net: number;
  discount_percent: number;
  line_total_net: number;
  line_vat: number;
  line_total_gross: number;
  has_csv_variable_data: boolean;
  csv_row_count: number | null;
  latest_proof: {
    id: string;
    version_number: number;
    status: ProofStatus;
    signed_preview_url: string | null;
    customer_comment: string | null;
    created_at: string;
  } | null;
}

/**
 * Customer order summary returned in order history and dashboard recent-orders lists.
 */
export interface CustomerOrderSummary {
  id: string;
  order_number: string;
  invoice_number: string;
  stage: OrderStage;
  payment_status: PaymentStatus;
  currency: string;
  subtotal_net: number;
  discount_total: number;
  vat_rate: number;
  vat_amount: number;
  total_gross: number;
  reordered_from_order_id: string | null;
  ready_for_production: boolean;
  item_count: number;
  primary_product_id: string | null;
  primary_product_name: string | null;
  primary_division_slug: DivisionSlug | null;
  latest_proof_version: number | null;
  latest_proof_status: ProofStatus | null;
  latest_proof_signed_url: string | null;
  invoice_url: string;
  proofs_url: string;
  can_reorder: boolean;
  created_at: string;
  updated_at: string;
}

/**
 * Paginated customer order history response (`GET /api/v1/customer/orders`).
 */
export interface CustomerOrdersListResponse {
  orders: CustomerOrderSummary[];
  total: number;
  limit: number;
  offset: number;
}

/**
 * Detailed customer order view (`GET /api/v1/customer/orders/:id`).
 */
export interface CustomerOrderDetail extends CustomerOrderSummary {
  items: CustomerOrderItemSummary[];
  proofs: ProofVersionView[];
  audit_logs: ProofApprovalLogView[];
}

/**
 * Customer VAT invoice summary entry for dashboard module #6.
 */
export interface CustomerInvoiceSummary {
  order_id: string;
  order_number: string;
  invoice_number: string;
  payment_status: PaymentStatus;
  currency: string;
  subtotal_net: number;
  discount_total: number;
  vat_rate: number;
  vat_amount: number;
  total_gross: number;
  invoice_url: string;
  created_at: string;
}

/**
 * Aggregated Customer Dashboard payload covering all 6 mandatory PRD §10 modules.
 */
export interface CustomerDashboardSummary {
  account: {
    user: AuthProfileView;
    organization: AuthOrganizationView;
  };
  stats: {
    total_orders: number;
    active_proofs_needing_review: number;
    saved_designs_count: number;
    paid_invoices_count: number;
    reorderable_orders_count: number;
  };
  active_proofs: CustomerProofSummaryItem[];
  recent_orders: CustomerOrderSummary[];
  saved_designs: SavedDesignView[];
  recent_invoices: CustomerInvoiceSummary[];
}

export interface ReorderedOrderItemResult {
  id: string;
  product_id: string;
  saved_design_id: string | null;
  division_slug: DivisionSlug;
  product_name: string;
  quantity: number;
  unit_price_net: number;
  discount_percent: number;
  line_total_net: number;
  line_vat: number;
  line_total_gross: number;
}

/**
 * Response returned by `POST /api/v1/orders/:id/reorder`.
 */
export interface ReorderOrderResult {
  orderId: string;
  orderNumber: string;
  invoiceNumber: string;
  checkoutUrl: string;
  stripeSessionId: string;
  stage: OrderStage;
  paymentStatus: PaymentStatus;
  reorderedFromOrderId: string;
  pricing: PricingBreakdown;
  items: ReorderedOrderItemResult[];
  xeroSyncStatus: "pending" | "exported" | "synced";
}

export interface ReorderOrderRequest {
  quantity?: number | undefined;
  idempotency_key?: string | undefined;
}

export interface ListCustomerOrdersQuery {
  stage?: OrderStage | undefined;
  payment_status?: PaymentStatus | undefined;
  limit?: number | undefined;
  offset?: number | undefined;
}
