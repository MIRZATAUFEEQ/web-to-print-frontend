import type {
  DesignerDocument,
  DivisionSlug,
  OrderStage,
  PaymentStatus,
  ProductOrientation,
  ProofStatus,
} from "./domain";
import type { SavedDesignConfiguration } from "./designer";

export type ProofAuditAction =
  | "approved"
  | "changes_requested"
  | "generated"
  | "invalidated";

export interface ProofSpecSummary {
  width_mm: number | null;
  height_mm: number | null;
  bleed_mm: number;
  safe_margin_mm: number;
  dpi: number;
  orientation: string | null;
  material_key: string | null;
  finishing_keys: string[];
  quantity: number | null;
  division_slug: DivisionSlug;
  product_name: string;
}

export interface CsvFittedFieldPreview {
  placeholder_key: string;
  value: string;
  resolved_font_size_pt: number;
  resolved_tracking_em: number;
  lines: string[];
  fits: boolean;
}

export interface CsvPreviewRow {
  row_number: number;
  values: Record<string, string>;
  fitted_fields: CsvFittedFieldPreview[];
}

export interface ProofVersionView {
  id: string;
  order_id: string;
  order_item_id: string;
  version_number: number;
  status: ProofStatus;
  proof_file_path: string;
  signed_preview_url: string | null;
  source_snapshot: Record<string, unknown>;
  customer_comment: string | null;
  created_by: string;
  created_at: string;
  specs: ProofSpecSummary | null;
}

export interface ProofApprovalLogView {
  id: string;
  proof_version_id: string;
  version_number: number | null;
  order_id: string;
  action: ProofAuditAction;
  actor_user_id: string;
  actor_email: string;
  comment: string | null;
  acted_at: string;
}

export interface ProofOrderItemSummary {
  id: string;
  product_id: string;
  saved_design_id: string | null;
  division_slug: DivisionSlug;
  product_name: string;
  quantity: number;
  configuration: SavedDesignConfiguration;
  has_csv_variable_data: boolean;
  csv_row_count: number | null;
  latest_proof_id: string | null;
  latest_version_number: number | null;
  latest_status: ProofStatus | null;
  approved: boolean;
}

export interface OrderProofsOverview {
  order: {
    id: string;
    order_number: string;
    stage: OrderStage;
    payment_status: PaymentStatus;
    ready_for_production: boolean;
    blocking_reason: string | null;
    created_at: string;
    updated_at: string;
  };
  items: ProofOrderItemSummary[];
  proofs: ProofVersionView[];
  audit_logs: ProofApprovalLogView[];
}

export interface ProofMutationResult {
  order_id: string;
  order_number: string;
  stage: OrderStage;
  ready_for_production: boolean;
  proof: ProofVersionView;
  audit_log: ProofApprovalLogView;
}

export interface CreateProofRevisionRequest {
  order_item_id?: string;
  saved_design_id?: string;
  uploaded_artwork_path?: string;
  design_json?: DesignerDocument;
  configuration?: {
    width_mm?: number;
    height_mm?: number;
    orientation?: ProductOrientation;
    material_key?: string;
    finishing_keys?: string[];
  };
  note?: string;
}

export interface RequestProofChangesPayload {
  comment: string;
}

export interface ApproveProofPayload {
  confirmed?: boolean;
  comment?: string;
}

export interface CsvRowValidationError {
  row_number: number;
  csv_line: number;
  field: string;
  code: "REQUIRED_VALUE_MISSING" | "TEXT_OVERFLOW" | "FORMULA_INJECTION_BLOCKED";
  value_preview: string;
  message: string;
}

export interface CsvUploadResult {
  order_id: string;
  order_item_id: string;
  division_slug: DivisionSlug;
  csv_upload_path: string;
  total_rows: number;
  valid_row_count: number;
  invalid_row_count: number;
  sanitized_cells_count: number;
  skipped_invalid_rows: CsvRowValidationError[];
  sample_preview_rows: CsvPreviewRow[];
  proof_revision: ProofMutationResult;
}
