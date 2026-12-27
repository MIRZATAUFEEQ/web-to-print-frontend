import type { AuthUserRole } from "./auth";
import type {
  CatalogDivision,
  CatalogFinishingOption,
  CatalogMaterialOption,
  CatalogProductDetail,
  CatalogProductTemplate,
} from "./catalog";
import type { SavedDesignConfiguration } from "./designer";
import type {
  DesignerDocument,
  DivisionSlug,
  OrderStage,
  OrgRole,
  PaymentStatus,
  PlaceholderAlign,
  PlaceholderFieldType,
  PricingFormulaType,
  ProductOrientation,
  ProofStatus,
} from "./domain";
import type { XeroSalesInvoicePayload } from "./orders";
import type { ProofApprovalLogView, ProofVersionView } from "./proofs";

export type ProductionFileType = "pdf" | "png" | "csv_batch_zip";

export interface ProductionFileRecord {
  id: string;
  order_id: string;
  order_item_id: string;
  proof_version_id: string;
  file_type: ProductionFileType;
  storage_path: string;
  file_name: string;
  checksum_sha256: string;
  dpi: number;
  bleed_mm: number;
  row_index: number | null;
  generated_at: string;
}

export interface GeneratePrintFilesResult {
  order_id: string;
  order_number: string;
  generated_count: number;
  files: ProductionFileRecord[];
}

export interface OrderItemApprovalStatus {
  order_item_id: string;
  division_slug: DivisionSlug;
  product_name: string;
  latest_proof_id: string | null;
  latest_version_number: number | null;
  latest_status: ProofStatus | null;
  approved_log_id: string | null;
  approved_at: string | null;
  approved_by_user_id: string | null;
  approved_by_email: string | null;
  approved: boolean;
}

export interface OrderApprovalGateStatus {
  order_id: string;
  order_number: string;
  payment_status: PaymentStatus;
  stage: OrderStage;
  ready_for_production: boolean;
  blocking_reason: string | null;
  items: OrderItemApprovalStatus[];
  latest_approved_proof_ids: string[];
}

export interface AdminCustomerBrief {
  id: string;
  email: string;
  full_name: string | null;
  phone: string | null;
}

export interface AdminOrganizationBrief {
  id: string;
  name: string;
  billing_email: string | null;
  tax_number: string | null;
}

export interface AdminOrderSummary {
  id: string;
  order_number: string;
  invoice_number: string;
  stage: OrderStage;
  payment_status: PaymentStatus;
  is_archived: boolean;
  reordered_from_order_id: string | null;
  currency: string;
  subtotal_net: number;
  discount_total: number;
  vat_rate: number;
  vat_amount: number;
  total_gross: number;
  xero_sync_status: "pending" | "exported" | "synced";
  customer: AdminCustomerBrief;
  organization: AdminOrganizationBrief;
  item_count: number;
  divisions: DivisionSlug[];
  primary_product_name: string | null;
  has_csv_variable_data: boolean;
  csv_row_count: number | null;
  latest_proof_version: number | null;
  latest_proof_status: ProofStatus | null;
  ready_for_production: boolean;
  blocking_reason: string | null;
  production_file_count: number;
  created_at: string;
  updated_at: string;
}

export interface AdminOrdersListResponse {
  orders: AdminOrderSummary[];
  total: number;
  limit: number;
  offset: number;
}

export interface ListAdminOrdersQuery {
  stage?: OrderStage | undefined;
  payment_status?: PaymentStatus | undefined;
  customer?: string | undefined;
  dateFrom?: string | undefined;
  dateTo?: string | undefined;
  division?: string | undefined;
  product_type?: string | undefined;
  archived?: boolean | undefined;
  limit?: number | undefined;
  offset?: number | undefined;
}

export interface AdminOrderItemDetail {
  id: string;
  product_id: string;
  saved_design_id: string | null;
  division_slug: DivisionSlug;
  product_name: string;
  configuration: SavedDesignConfiguration;
  design_json: DesignerDocument | null;
  uploaded_artwork_path: string | null;
  uploaded_artwork_signed_url: string | null;
  quantity: number;
  unit_price_net: number;
  discount_percent: number;
  line_total_net: number;
  line_vat: number;
  line_total_gross: number;
  xero_account_code: string;
  xero_tax_type: string;
  has_csv_variable_data: boolean;
  csv_upload_path: string | null;
  csv_row_count: number | null;
}

export interface AdminProductionFileView extends ProductionFileRecord {
  signed_download_url: string | null;
}

export interface AdminOrderDetail extends AdminOrderSummary {
  xero_payload: XeroSalesInvoicePayload;
  items: AdminOrderItemDetail[];
  proofs: ProofVersionView[];
  audit_logs: ProofApprovalLogView[];
  approval_gate: OrderApprovalGateStatus;
  production_files: AdminProductionFileView[];
}

export interface UpdateAdminOrderStageInput {
  stage: OrderStage;
  note?: string | undefined;
}

export interface AdminStageUpdateResult {
  order_id: string;
  order_number: string;
  previous_stage: OrderStage;
  stage: OrderStage;
  ready_for_production: boolean;
  note: string | null;
  updated_at: string;
}

export interface AdminArchiveResult {
  order_id: string;
  order_number: string;
  stage: OrderStage;
  is_archived: boolean;
  updated_at: string;
}

export interface AdminProductionFileDownloadView {
  file_id: string;
  order_id: string;
  order_number: string;
  file_name: string;
  file_type: ProductionFileType;
  checksum_sha256: string;
  dpi: number;
  bleed_mm: number;
  row_index: number | null;
  expires_in_seconds: number;
  download_url: string;
}

export interface AdminAnalyticsQuery {
  dateFrom?: string | undefined;
  dateTo?: string | undefined;
  division?: string | undefined;
  product_type?: string | undefined;
}

export interface AdminDivisionThroughput {
  division_slug: DivisionSlug;
  division_name: string;
  order_count: number;
  item_count: number;
  total_units: number;
  paid_net_revenue: number;
  paid_gross_revenue: number;
}

export interface AdminAnalyticsReport {
  generated_at: string;
  filters: {
    dateFrom: string | null;
    dateTo: string | null;
    division: DivisionSlug | null;
  };
  totals: {
    all_orders_count: number;
    paid_orders_count: number;
    refunded_orders_count: number;
    unpaid_orders_count: number;
    failed_orders_count: number;
    ready_for_production_count: number;
    archived_count: number;
  };
  revenue: {
    currency: string;
    recognized_net_revenue: number;
    recognized_vat_total: number;
    recognized_gross_revenue: number;
    average_paid_order_value_gross: number;
    refunded_net_total: number;
    refunded_vat_total: number;
    refunded_gross_total: number;
    net_settled_after_refunds_net: number;
    net_settled_after_refunds_gross: number;
  };
  pipeline_stages: Record<OrderStage, number>;
  division_throughput: AdminDivisionThroughput[];
}

export interface AdminUsersQuery {
  role?: AuthUserRole | undefined;
  search?: string | undefined;
  limit?: number | undefined;
  offset?: number | undefined;
}

export interface AdminUserSummary {
  id: string;
  email: string;
  full_name: string | null;
  phone: string | null;
  role: AuthUserRole;
  organization: {
    id: string;
    name: string;
    org_role: OrgRole;
    is_corporate: boolean;
  } | null;
  created_at: string;
  updated_at: string;
}

export interface AdminUsersListResponse {
  users: AdminUserSummary[];
  total: number;
  limit: number;
  offset: number;
}

export interface XeroExportQuery {
  format?: "csv" | "json" | undefined;
  dateFrom?: string | undefined;
  dateTo?: string | undefined;
  includeRefunded?: boolean | undefined;
  markExported?: boolean | undefined;
}

export interface XeroExportLineRow {
  order_id: string;
  order_number: string;
  invoice_number: string;
  invoice_date: string;
  payment_status: "paid" | "refunded";
  contact_name: string;
  email_address: string;
  currency: string;
  description: string;
  quantity: number;
  unit_amount_net: number;
  discount_percent: number;
  line_amount_net: number;
  account_code: string;
  tax_type: string;
  tax_amount: number;
  line_total_gross: number;
}

export interface XeroExportResult {
  adapter: string;
  generated_at: string;
  invoice_count: number;
  row_count: number;
  totals: {
    currency: string;
    paid_net_total: number;
    paid_vat_total: number;
    paid_gross_total: number;
    refunded_gross_total: number;
    net_settled_gross: number;
  };
  rows: XeroExportLineRow[];
}

export interface CreateDivisionPayload {
  slug: string;
  name: string;
  tagline?: string | null | undefined;
  description?: string | null | undefined;
  default_dpi: number;
  default_bleed_mm: number;
  default_safe_margin_mm: number;
  supports_csv_merge?: boolean | undefined;
  sort_order?: number | undefined;
  is_active?: boolean | undefined;
}

export type UpdateDivisionPayload = Partial<CreateDivisionPayload>;

export interface PricingTierInputPayload {
  min_qty: number;
  max_qty?: number | null | undefined;
  discount_percent: number;
}

export interface CreateProductPayload {
  division_id?: string | undefined;
  division_slug?: string | undefined;
  slug: string;
  name: string;
  summary?: string | null | undefined;
  pricing_formula_type: PricingFormulaType;
  min_width_mm: number;
  max_width_mm: number;
  min_height_mm: number;
  max_height_mm: number;
  default_width_mm: number;
  default_height_mm: number;
  allowed_orientations: ProductOrientation[];
  materials: CatalogMaterialOption[];
  finishing_options?: CatalogFinishingOption[] | undefined;
  pricing_tiers?: PricingTierInputPayload[] | undefined;
  base_setup_fee: number;
  base_unit_rate: number;
  xero_account_code?: string | undefined;
  xero_tax_type?: string | undefined;
  is_active?: boolean | undefined;
}

export type UpdateProductPayload = Partial<CreateProductPayload>;

export interface PlaceholderRuleInputPayload {
  key: string;
  label: string;
  field_type: PlaceholderFieldType;
  x_mm: number;
  y_mm: number;
  width_mm: number;
  height_mm: number;
  rotation_deg?: number | undefined;
  shrink_to_fit?: boolean | undefined;
  min_font_size_pt: number;
  max_font_size_pt: number;
  tracking_min_em?: number | undefined;
  tracking_max_em?: number | undefined;
  max_lines?: number | undefined;
  align?: PlaceholderAlign | undefined;
  font_family?: string | undefined;
  default_color?: string | undefined;
  required?: boolean | undefined;
}

export interface CreateTemplatePayload {
  product_id?: string | undefined;
  product_slug?: string | undefined;
  name: string;
  preview_image_url?: string | null | undefined;
  canvas_config?: {
    bleed_mm?: number | undefined;
    safe_margin_mm?: number | undefined;
    dpi?: number | undefined;
    background_color?: string | undefined;
  } | undefined;
  is_active?: boolean | undefined;
  placeholders: PlaceholderRuleInputPayload[];
}

export interface AdminCatalogDivisionResponse {
  division: CatalogDivision;
}

export interface AdminCatalogProductResponse {
  product: CatalogProductDetail;
}

export interface AdminCatalogTemplateResponse {
  template: CatalogProductTemplate;
}
