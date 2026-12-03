import type {
  CheckoutOrderRequest,
  CheckoutOrderResult,
  OrderInvoiceView,
} from "@/types/orders";
import { apiRequest } from "../api-client";

export interface OrdersRequestOptions {
  signal?: AbortSignal;
}

interface DataEnvelope<T> {
  data: T;
}

/**
 * Typed transactional checkout & customer VAT invoice API client backed by `web-to-print-api`.
 */
export const ordersApi = {
  async checkout(
    payload: CheckoutOrderRequest,
    accessToken: string,
    options: OrdersRequestOptions = {}
  ): Promise<CheckoutOrderResult> {
    const res = await apiRequest<DataEnvelope<CheckoutOrderResult>>(
      "/api/v1/orders/checkout",
      {
        method: "POST",
        body: payload,
        accessToken,
        cache: "no-store",
        ...(options.signal ? { signal: options.signal } : {}),
      }
    );
    return res.data;
  },

  async getInvoice(
    orderId: string,
    accessToken: string,
    options: OrdersRequestOptions = {}
  ): Promise<OrderInvoiceView> {
    const res = await apiRequest<DataEnvelope<OrderInvoiceView>>(
      `/api/v1/orders/${encodeURIComponent(orderId)}/invoice`,
      {
        method: "GET",
        accessToken,
        cache: "no-store",
        ...(options.signal ? { signal: options.signal } : {}),
      }
    );
    return res.data;
  },
};
