import type {
  DesignerDocument,
  DivisionSlug,
  OrderStage,
  PaymentStatus,
  PricingBreakdown,
} from "./domain";
import type { SavedDesignConfiguration } from "./designer";

export interface CheckoutOrderRequest {
  product_id: string;
  saved_design_id?: string | null | undefined;
  configuration?: SavedDesignConfiguration | undefined;
  design_json?: DesignerDocument | undefined;
  uploaded_artwork_path?: string | null | undefined;
  billing_name?: string | undefined;
  billing_email?: string | undefined;
  delivery_address?: string | undefined;
  notes?: string | undefined;
  idempotency_key?: string | undefined;
}

export interface CheckoutOrderResult {
  orderId: string;
  orderNumber: string;
  invoiceNumber: string;
  checkoutUrl: string;
  stripeSessionId: string;
  stage: OrderStage;
  paymentStatus: PaymentStatus;
  pricing: PricingBreakdown;
  xeroSyncStatus: "pending" | "exported" | "synced";
}

export interface XeroLineItemPayload {
  Description: string;
  Quantity: number;
  UnitAmountNet: number;
  DiscountPercent: number;
  LineAmountNet: number;
  AccountCode: string;
  TaxType: string;
  TaxAmount: number;
  LineTotalGross: number;
}

export interface XeroSalesInvoicePayload {
  Type: "ACCREC";
  ContactName: string;
  EmailAddress: string;
  OrganizationName: string;
  TaxNumber: string | null;
  XeroContactId: string | null;
  InvoiceNumber: string;
  InvoiceDate: string;
  Reference: string;
  CurrencyCode: string;
  LineAmountTypes: "Exclusive";
  LineItems: XeroLineItemPayload[];
  SubtotalNet: number;
  DiscountTotal: number;
  NetAfterDiscount: number;
  TotalTax: number;
  Total: number;
  VatRate: number;
  PaymentStatus: PaymentStatus;
}

export interface OrderInvoiceLineItem {
  id: string;
  product_id: string;
  saved_design_id: string | null;
  division_slug: DivisionSlug;
  product_name: string;
  configuration: SavedDesignConfiguration;
  quantity: number;
  unit_price_net: number;
  discount_percent: number;
  line_total_net: number;
  line_vat: number;
  line_total_gross: number;
  xero_account_code: string;
  xero_tax_type: string;
}

export interface OrderInvoiceView {
  order_id: string;
  order_number: string;
  invoice_number: string;
  stage: OrderStage;
  payment_status: PaymentStatus;
  currency: string;
  subtotal_net: number;
  discount_total: number;
  net_after_discount: number;
  vat_rate: number;
  vat_amount: number;
  total_gross: number;
  customer: {
    id: string;
    email: string;
    full_name: string | null;
  };
  organization: {
    id: string;
    name: string;
    billing_email: string | null;
    tax_number: string | null;
  };
  items: OrderInvoiceLineItem[];
  xero_payload: XeroSalesInvoicePayload;
  xero_sync_status: "pending" | "exported" | "synced";
  created_at: string;
  updated_at: string;
}

export interface PendingCheckoutSelection {
  design_id: string;
  product_id: string;
  product_slug: string;
  configuration: SavedDesignConfiguration;
  uploaded_artwork_path: string | null;
}
