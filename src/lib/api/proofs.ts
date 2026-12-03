import type {
  ApproveProofPayload,
  CreateProofRevisionRequest,
  CsvUploadResult,
  OrderProofsOverview,
  ProofMutationResult,
  RequestProofChangesPayload,
} from "@/types/proofs";
import { apiMultipartRequest, apiRequest } from "../api-client";

export interface ProofsRequestOptions {
  signal?: AbortSignal;
}

interface DataEnvelope<T> {
  data: T;
}

/**
 * Typed REST API client for post-order versioned proofs, CSV variable-data merge,
 * change requests, and customer approval gates (`web-to-print-api`).
 */
export const proofsApi = {
  async getOrderProofs(
    orderId: string,
    accessToken: string,
    options: ProofsRequestOptions = {}
  ): Promise<OrderProofsOverview> {
    const res = await apiRequest<DataEnvelope<OrderProofsOverview>>(
      `/api/v1/orders/${encodeURIComponent(orderId)}/proofs`,
      {
        method: "GET",
        accessToken,
        cache: "no-store",
        ...(options.signal ? { signal: options.signal } : {}),
      }
    );
    return res.data;
  },

  async createRevision(
    orderId: string,
    payload: CreateProofRevisionRequest,
    accessToken: string
  ): Promise<ProofMutationResult> {
    const res = await apiRequest<DataEnvelope<ProofMutationResult>>(
      `/api/v1/orders/${encodeURIComponent(orderId)}/proofs`,
      {
        method: "POST",
        body: payload,
        accessToken,
        cache: "no-store",
      }
    );
    return res.data;
  },

  async requestChanges(
    orderId: string,
    proofId: string,
    payload: RequestProofChangesPayload,
    accessToken: string
  ): Promise<ProofMutationResult> {
    const res = await apiRequest<DataEnvelope<ProofMutationResult>>(
      `/api/v1/orders/${encodeURIComponent(orderId)}/proofs/${encodeURIComponent(proofId)}/request-changes`,
      {
        method: "POST",
        body: payload,
        accessToken,
        cache: "no-store",
      }
    );
    return res.data;
  },

  async approveProof(
    orderId: string,
    proofId: string,
    payload: ApproveProofPayload,
    accessToken: string
  ): Promise<ProofMutationResult> {
    const res = await apiRequest<DataEnvelope<ProofMutationResult>>(
      `/api/v1/orders/${encodeURIComponent(orderId)}/proofs/${encodeURIComponent(proofId)}/approve`,
      {
        method: "POST",
        body: payload,
        accessToken,
        cache: "no-store",
      }
    );
    return res.data;
  },

  async uploadItemCsv(
    orderId: string,
    itemId: string,
    file: File,
    accessToken: string,
    options: { skipInvalidRows?: boolean } = {}
  ): Promise<CsvUploadResult> {
    const formData = new FormData();
    formData.append("file", file);
    const query = options.skipInvalidRows ? "?skip_invalid_rows=true" : "";

    const res = await apiMultipartRequest<DataEnvelope<CsvUploadResult>>(
      `/api/v1/orders/${encodeURIComponent(orderId)}/items/${encodeURIComponent(itemId)}/csv${query}`,
      {
        method: "POST",
        body: formData,
        accessToken,
        cache: "no-store",
      }
    );
    return res.data;
  },
};
