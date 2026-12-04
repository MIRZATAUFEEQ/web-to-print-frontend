import type {
  CustomerDashboardSummary,
  CustomerOrderDetail,
  CustomerOrdersListResponse,
  ListCustomerOrdersQuery,
  ReorderOrderRequest,
  ReorderOrderResult,
} from "@/types/customer";
import { apiRequest } from "../api-client";

export interface CustomerRequestOptions {
  signal?: AbortSignal;
}

interface DataEnvelope<T> {
  data: T;
}

function buildOrdersQueryString(query: ListCustomerOrdersQuery): string {
  const params = new URLSearchParams();
  if (query.stage) {
    params.set("stage", query.stage);
  }
  if (query.payment_status) {
    params.set("payment_status", query.payment_status);
  }
  if (query.limit !== undefined) {
    params.set("limit", String(query.limit));
  }
  if (query.offset !== undefined) {
    params.set("offset", String(query.offset));
  }
  const qs = params.toString();
  return qs.length > 0 ? `?${qs}` : "";
}

/**
 * Typed Customer Dashboard & One-Click Reorder API client backed by `web-to-print-api`.
 */
export const customerApi = {
  async getDashboard(
    accessToken: string,
    options: CustomerRequestOptions = {}
  ): Promise<CustomerDashboardSummary> {
    const res = await apiRequest<DataEnvelope<CustomerDashboardSummary>>(
      "/api/v1/customer/dashboard",
      {
        method: "GET",
        accessToken,
        cache: "no-store",
        ...(options.signal ? { signal: options.signal } : {}),
      }
    );
    return res.data;
  },

  async listOrders(
    accessToken: string,
    query: ListCustomerOrdersQuery = {},
    options: CustomerRequestOptions = {}
  ): Promise<CustomerOrdersListResponse> {
    const qs = buildOrdersQueryString(query);
    const res = await apiRequest<DataEnvelope<CustomerOrdersListResponse>>(
      `/api/v1/customer/orders${qs}`,
      {
        method: "GET",
        accessToken,
        cache: "no-store",
        ...(options.signal ? { signal: options.signal } : {}),
      }
    );
    return res.data;
  },

  async getOrderDetail(
    orderId: string,
    accessToken: string,
    options: CustomerRequestOptions = {}
  ): Promise<CustomerOrderDetail> {
    const res = await apiRequest<DataEnvelope<CustomerOrderDetail>>(
      `/api/v1/customer/orders/${encodeURIComponent(orderId)}`,
      {
        method: "GET",
        accessToken,
        cache: "no-store",
        ...(options.signal ? { signal: options.signal } : {}),
      }
    );
    return res.data;
  },

  async reorderOrder(
    orderId: string,
    payload: ReorderOrderRequest,
    accessToken: string,
    options: CustomerRequestOptions = {}
  ): Promise<ReorderOrderResult> {
    const res = await apiRequest<DataEnvelope<ReorderOrderResult>>(
      `/api/v1/orders/${encodeURIComponent(orderId)}/reorder`,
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
};
