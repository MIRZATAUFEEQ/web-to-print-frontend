import type { ApiErrorBody, HealthResponse } from "@/types/domain";

const DEFAULT_API_BASE_URL = "http://localhost:4000";

/**
 * Normalized API client error preserving HTTP status, backend error code, and validation details.
 */
export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    if (details !== undefined) {
      this.details = details;
    }
  }
}

export function getApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  const base = configured && configured.length > 0 ? configured : DEFAULT_API_BASE_URL;
  return base.replace(/\/+$/, "");
}

interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  accessToken?: string;
}

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  if (typeof value !== "object" || value === null || !("error" in value)) {
    return false;
  }
  const errObj = (value as { error?: unknown }).error;
  return (
    typeof errObj === "object" &&
    errObj !== null &&
    "code" in errObj &&
    "message" in errObj &&
    typeof (errObj as { code: unknown }).code === "string" &&
    typeof (errObj as { message: unknown }).message === "string"
  );
}

interface MultipartRequestOptions extends Omit<RequestInit, "body"> {
  body: FormData;
  accessToken?: string;
}

async function parseErrorResponse(response: Response): Promise<never> {
  let parsedBody: unknown = null;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      parsedBody = (await response.json()) as unknown;
    } catch {
      parsedBody = null;
    }
  }

  if (isApiErrorBody(parsedBody)) {
    throw new ApiClientError(
      response.status,
      parsedBody.error.code,
      parsedBody.error.message,
      parsedBody.error.details
    );
  }
  throw new ApiClientError(
    response.status,
    "HTTP_ERROR",
    `Request failed with status ${response.status}`
  );
}

/**
 * Executes a typed JSON request against web-to-print-api with normalized error handling.
 */
export async function apiRequest<TResponse>(
  path: string,
  options: RequestOptions = {}
): Promise<TResponse> {
  const { body, accessToken, headers: customHeaders, ...rest } = options;
  const headers = new Headers(customHeaders);

  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }
  if (body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  const url = `${getApiBaseUrl()}${path.startsWith("/") ? path : `/${path}`}`;

  const init: RequestInit = {
    ...rest,
    headers,
  };
  if (body !== undefined) {
    init.body = JSON.stringify(body);
  }

  let response: Response;
  try {
    response = await fetch(url, init);
  } catch (err: unknown) {
    if (
      init.signal?.aborted ||
      (err instanceof Error && err.name === "AbortError")
    ) {
      throw err;
    }
    const message =
      err instanceof Error ? err.message : "Network request failed";
    throw new ApiClientError(0, "NETWORK_ERROR", message);
  }

  if (!response.ok) {
    return parseErrorResponse(response);
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      return (await response.json()) as TResponse;
    } catch {
      return null as TResponse;
    }
  }
  return null as TResponse;
}

/**
 * Executes a multipart/form-data upload against web-to-print-api with normalized error handling.
 */
export async function apiMultipartRequest<TResponse>(
  path: string,
  options: MultipartRequestOptions
): Promise<TResponse> {
  const { body, accessToken, headers: customHeaders, ...rest } = options;
  const headers = new Headers(customHeaders);

  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }
  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  const url = `${getApiBaseUrl()}${path.startsWith("/") ? path : `/${path}`}`;

  let response: Response;
  try {
    response = await fetch(url, {
      ...rest,
      method: rest.method ?? "POST",
      headers,
      body,
    });
  } catch (err: unknown) {
    if (
      rest.signal?.aborted ||
      (err instanceof Error && err.name === "AbortError")
    ) {
      throw err;
    }
    const message =
      err instanceof Error ? err.message : "Network request failed";
    throw new ApiClientError(0, "NETWORK_ERROR", message);
  }

  if (!response.ok) {
    return parseErrorResponse(response);
  }

  return (await response.json()) as TResponse;
}

export const apiClient = {
  getHealth(): Promise<HealthResponse> {
    return apiRequest<HealthResponse>("/api/v1/health", {
      method: "GET",
      cache: "no-store",
    });
  },
};

export { adminApi, type AdminRequestOptions } from "./api/admin";
export { authApi, type AuthLogoutResponse } from "./api/auth";
export { catalogApi, type CatalogFetchOptions } from "./api/catalog";
export { customerApi, type CustomerRequestOptions } from "./api/customer";
export { designerApi, type DesignerRequestOptions } from "./api/designer";
export { ordersApi, type OrdersRequestOptions } from "./api/orders";
export { pricingApi, type PricingFetchOptions } from "./api/pricing";
export { proofsApi, type ProofsRequestOptions } from "./api/proofs";
