import type {
  AdminAnalyticsQuery,
  AdminAnalyticsReport,
  AdminArchiveResult,
  AdminCatalogDivisionResponse,
  AdminCatalogProductResponse,
  AdminCatalogTemplateResponse,
  AdminOrderDetail,
  AdminOrdersListResponse,
  AdminProductionFileDownloadView,
  AdminStageUpdateResult,
  AdminUserSummary,
  AdminUsersListResponse,
  AdminUsersQuery,
  CreateDivisionPayload,
  CreateProductPayload,
  CreateTemplatePayload,
  GeneratePrintFilesResult,
  ListAdminOrdersQuery,
  UpdateAdminOrderStageInput,
  UpdateDivisionPayload,
  UpdateProductPayload,
  XeroExportQuery,
  XeroExportResult,
} from "@/types/admin";
import type { AuthUserRole } from "@/types/auth";
import { ApiClientError, apiRequest, getApiBaseUrl } from "../api-client";

export interface AdminRequestOptions {
  signal?: AbortSignal;
}

interface DataEnvelope<T> {
  data: T;
}

function buildAdminOrdersQueryString(query: ListAdminOrdersQuery): string {
  const params = new URLSearchParams();
  if (query.stage) {
    params.set("stage", query.stage);
  }
  if (query.payment_status) {
    params.set("payment_status", query.payment_status);
  }
  if (query.customer && query.customer.trim().length > 0) {
    params.set("customer", query.customer.trim());
  }
  if (query.dateFrom && query.dateFrom.trim().length > 0) {
    params.set("dateFrom", query.dateFrom.trim());
  }
  if (query.dateTo && query.dateTo.trim().length > 0) {
    params.set("dateTo", query.dateTo.trim());
  }
  if (query.division && query.division.trim().length > 0) {
    params.set("division", query.division.trim());
  }
  if (query.product_type && query.product_type.trim().length > 0) {
    params.set("product_type", query.product_type.trim());
  }
  if (query.archived !== undefined) {
    params.set("archived", String(query.archived));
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

function buildAnalyticsQueryString(query: AdminAnalyticsQuery): string {
  const params = new URLSearchParams();
  if (query.dateFrom && query.dateFrom.trim().length > 0) {
    params.set("dateFrom", query.dateFrom.trim());
  }
  if (query.dateTo && query.dateTo.trim().length > 0) {
    params.set("dateTo", query.dateTo.trim());
  }
  if (query.division && query.division.trim().length > 0) {
    params.set("division", query.division.trim());
  }
  if (query.product_type && query.product_type.trim().length > 0) {
    params.set("product_type", query.product_type.trim());
  }
  const qs = params.toString();
  return qs.length > 0 ? `?${qs}` : "";
}

function buildUsersQueryString(query: AdminUsersQuery): string {
  const params = new URLSearchParams();
  if (query.role) {
    params.set("role", query.role);
  }
  if (query.search && query.search.trim().length > 0) {
    params.set("search", query.search.trim());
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

function buildXeroQueryString(query: XeroExportQuery): string {
  const params = new URLSearchParams();
  params.set("format", query.format ?? "csv");
  if (query.dateFrom && query.dateFrom.trim().length > 0) {
    params.set("dateFrom", query.dateFrom.trim());
  }
  if (query.dateTo && query.dateTo.trim().length > 0) {
    params.set("dateTo", query.dateTo.trim());
  }
  if (query.includeRefunded !== undefined) {
    params.set("includeRefunded", String(query.includeRefunded));
  }
  if (query.markExported !== undefined) {
    params.set("markExported", String(query.markExported));
  }
  return `?${params.toString()}`;
}

function extractDownloadFilename(disposition: string | null): string {
  if (disposition) {
    const match = /filename="?([^";\n]+)"?/i.exec(disposition);
    if (match?.[1]) {
      return match[1];
    }
  }
  return `digital-heroes-xero-export-${new Date().toISOString().slice(0, 10)}.csv`;
}

/**
 * Typed Admin Production Console, Print Downloads, Analytics, Xero Export,
 * Catalog CRUD & User Management API client targeting `web-to-print-api`.
 */
export const adminApi = {
  async listOrders(
    accessToken: string,
    query: ListAdminOrdersQuery = {},
    options: AdminRequestOptions = {}
  ): Promise<AdminOrdersListResponse> {
    const qs = buildAdminOrdersQueryString(query);
    const res = await apiRequest<DataEnvelope<AdminOrdersListResponse>>(
      `/api/v1/admin/orders${qs}`,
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
    options: AdminRequestOptions = {}
  ): Promise<AdminOrderDetail> {
    const res = await apiRequest<DataEnvelope<AdminOrderDetail>>(
      `/api/v1/admin/orders/${encodeURIComponent(orderId)}`,
      {
        method: "GET",
        accessToken,
        cache: "no-store",
        ...(options.signal ? { signal: options.signal } : {}),
      }
    );
    return res.data;
  },

  async advanceOrderStage(
    orderId: string,
    payload: UpdateAdminOrderStageInput,
    accessToken: string
  ): Promise<AdminStageUpdateResult> {
    const res = await apiRequest<DataEnvelope<AdminStageUpdateResult>>(
      `/api/v1/admin/orders/${encodeURIComponent(orderId)}/stage`,
      {
        method: "PATCH",
        body: payload,
        accessToken,
        cache: "no-store",
      }
    );
    return res.data;
  },

  async archiveOrder(
    orderId: string,
    archived: boolean,
    accessToken: string
  ): Promise<AdminArchiveResult> {
    const res = await apiRequest<DataEnvelope<AdminArchiveResult>>(
      `/api/v1/admin/orders/${encodeURIComponent(orderId)}/archive`,
      {
        method: "POST",
        body: { archived },
        accessToken,
        cache: "no-store",
      }
    );
    return res.data;
  },

  async generatePrintFiles(
    orderId: string,
    accessToken: string
  ): Promise<GeneratePrintFilesResult> {
    const res = await apiRequest<DataEnvelope<GeneratePrintFilesResult>>(
      `/api/v1/admin/orders/${encodeURIComponent(orderId)}/generate-print-files`,
      {
        method: "POST",
        accessToken,
        cache: "no-store",
      }
    );
    return res.data;
  },

  async getProductionFileDownload(
    orderId: string,
    fileId: string,
    accessToken: string
  ): Promise<AdminProductionFileDownloadView> {
    const res = await apiRequest<DataEnvelope<AdminProductionFileDownloadView>>(
      `/api/v1/admin/orders/${encodeURIComponent(orderId)}/files/${encodeURIComponent(fileId)}/download`,
      {
        method: "GET",
        accessToken,
        cache: "no-store",
      }
    );
    return res.data;
  },

  async getAnalytics(
    accessToken: string,
    query: AdminAnalyticsQuery = {},
    options: AdminRequestOptions = {}
  ): Promise<AdminAnalyticsReport> {
    const qs = buildAnalyticsQueryString(query);
    const res = await apiRequest<DataEnvelope<AdminAnalyticsReport>>(
      `/api/v1/admin/analytics${qs}`,
      {
        method: "GET",
        accessToken,
        cache: "no-store",
        ...(options.signal ? { signal: options.signal } : {}),
      }
    );
    return res.data;
  },

  async exportXeroJson(
    accessToken: string,
    query: Omit<XeroExportQuery, "format"> = {}
  ): Promise<XeroExportResult> {
    const qs = buildXeroQueryString({ ...query, format: "json" });
    const res = await apiRequest<DataEnvelope<XeroExportResult>>(
      `/api/v1/admin/export/xero${qs}`,
      {
        method: "GET",
        accessToken,
        cache: "no-store",
      }
    );
    return res.data;
  },

  async exportXeroCsv(
    accessToken: string,
    query: Omit<XeroExportQuery, "format"> = {}
  ): Promise<{ csvText: string; filename: string }> {
    const qs = buildXeroQueryString({ ...query, format: "csv" });
    const url = `${getApiBaseUrl()}/api/v1/admin/export/xero${qs}`;
    let response: Response;
    try {
      response = await fetch(url, {
        method: "GET",
        headers: {
          Accept: "text/csv, application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        cache: "no-store",
      });
    } catch (err: unknown) {
      throw new ApiClientError(
        0,
        "NETWORK_ERROR",
        err instanceof Error ? err.message : "Network request failed"
      );
    }

    if (!response.ok) {
      let message = `Xero CSV export failed with status ${response.status}`;
      let code = "HTTP_ERROR";
      try {
        const body = (await response.json()) as {
          error?: { code?: string; message?: string };
        };
        if (body.error?.code) {
          code = body.error.code;
        }
        if (body.error?.message) {
          message = body.error.message;
        }
      } catch {
        // Ignore parse failure when backend emits non-JSON error body.
      }
      throw new ApiClientError(response.status, code, message);
    }

    const csvText = await response.text();
    const filename = extractDownloadFilename(
      response.headers.get("content-disposition")
    );
    return { csvText, filename };
  },

  async listUsers(
    accessToken: string,
    query: AdminUsersQuery = {},
    options: AdminRequestOptions = {}
  ): Promise<AdminUsersListResponse> {
    const qs = buildUsersQueryString(query);
    const res = await apiRequest<DataEnvelope<AdminUsersListResponse>>(
      `/api/v1/admin/users${qs}`,
      {
        method: "GET",
        accessToken,
        cache: "no-store",
        ...(options.signal ? { signal: options.signal } : {}),
      }
    );
    return res.data;
  },

  async updateUserRole(
    userId: string,
    role: AuthUserRole,
    accessToken: string
  ): Promise<AdminUserSummary> {
    const res = await apiRequest<DataEnvelope<AdminUserSummary>>(
      `/api/v1/admin/users/${encodeURIComponent(userId)}/role`,
      {
        method: "PATCH",
        body: { role },
        accessToken,
        cache: "no-store",
      }
    );
    return res.data;
  },

  createDivision(
    payload: CreateDivisionPayload,
    accessToken: string
  ): Promise<AdminCatalogDivisionResponse> {
    return apiRequest<AdminCatalogDivisionResponse>("/api/v1/admin/divisions", {
      method: "POST",
      body: payload,
      accessToken,
      cache: "no-store",
    });
  },

  updateDivision(
    divisionId: string,
    payload: UpdateDivisionPayload,
    accessToken: string
  ): Promise<AdminCatalogDivisionResponse> {
    return apiRequest<AdminCatalogDivisionResponse>(
      `/api/v1/admin/divisions/${encodeURIComponent(divisionId)}`,
      {
        method: "PATCH",
        body: payload,
        accessToken,
        cache: "no-store",
      }
    );
  },

  createProduct(
    payload: CreateProductPayload,
    accessToken: string
  ): Promise<AdminCatalogProductResponse> {
    return apiRequest<AdminCatalogProductResponse>("/api/v1/admin/products", {
      method: "POST",
      body: payload,
      accessToken,
      cache: "no-store",
    });
  },

  updateProduct(
    productId: string,
    payload: UpdateProductPayload,
    accessToken: string
  ): Promise<AdminCatalogProductResponse> {
    return apiRequest<AdminCatalogProductResponse>(
      `/api/v1/admin/products/${encodeURIComponent(productId)}`,
      {
        method: "PATCH",
        body: payload,
        accessToken,
        cache: "no-store",
      }
    );
  },

  createTemplate(
    payload: CreateTemplatePayload,
    accessToken: string
  ): Promise<AdminCatalogTemplateResponse> {
    return apiRequest<AdminCatalogTemplateResponse>("/api/v1/admin/templates", {
      method: "POST",
      body: payload,
      accessToken,
      cache: "no-store",
    });
  },
};
