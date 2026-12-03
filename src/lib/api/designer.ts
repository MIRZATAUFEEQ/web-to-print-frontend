import type {
  CreateSavedDesignRequest,
  ProofPreviewRequest,
  ProofPreviewResult,
  SavedDesignView,
  UpdateSavedDesignRequest,
  UploadedArtworkResult,
} from "@/types/designer";
import { apiMultipartRequest, apiRequest } from "../api-client";

export interface DesignerRequestOptions {
  signal?: AbortSignal;
}

interface DataEnvelope<T> {
  data: T;
}

/**
 * Typed REST API client for designer uploads, real-time proof previews, and saved designs CRUD.
 */
export const designerApi = {
  async uploadArtwork(
    file: File,
    accessToken: string,
    options: DesignerRequestOptions = {}
  ): Promise<UploadedArtworkResult> {
    const formData = new FormData();
    formData.append("file", file);

    const res = await apiMultipartRequest<DataEnvelope<UploadedArtworkResult>>(
      "/api/v1/designs/upload-artwork",
      {
        method: "POST",
        body: formData,
        accessToken,
        cache: "no-store",
        ...(options.signal ? { signal: options.signal } : {}),
      }
    );
    return res.data;
  },

  async previewProof(
    payload: ProofPreviewRequest,
    accessToken: string,
    options: DesignerRequestOptions = {}
  ): Promise<ProofPreviewResult> {
    const res = await apiRequest<DataEnvelope<ProofPreviewResult>>(
      "/api/v1/designs/preview-proof",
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

  async createDesign(
    payload: CreateSavedDesignRequest,
    accessToken: string
  ): Promise<SavedDesignView> {
    const res = await apiRequest<DataEnvelope<SavedDesignView>>(
      "/api/v1/designs",
      {
        method: "POST",
        body: payload,
        accessToken,
        cache: "no-store",
      }
    );
    return res.data;
  },

  async listDesigns(
    accessToken: string,
    options: DesignerRequestOptions = {}
  ): Promise<SavedDesignView[]> {
    const res = await apiRequest<DataEnvelope<SavedDesignView[]>>(
      "/api/v1/designs",
      {
        method: "GET",
        accessToken,
        cache: "no-store",
        ...(options.signal ? { signal: options.signal } : {}),
      }
    );
    return res.data;
  },

  async getDesignById(
    designId: string,
    accessToken: string,
    options: DesignerRequestOptions = {}
  ): Promise<SavedDesignView> {
    const res = await apiRequest<DataEnvelope<SavedDesignView>>(
      `/api/v1/designs/${encodeURIComponent(designId)}`,
      {
        method: "GET",
        accessToken,
        cache: "no-store",
        ...(options.signal ? { signal: options.signal } : {}),
      }
    );
    return res.data;
  },

  async updateDesign(
    designId: string,
    payload: UpdateSavedDesignRequest,
    accessToken: string
  ): Promise<SavedDesignView> {
    const res = await apiRequest<DataEnvelope<SavedDesignView>>(
      `/api/v1/designs/${encodeURIComponent(designId)}`,
      {
        method: "PATCH",
        body: payload,
        accessToken,
        cache: "no-store",
      }
    );
    return res.data;
  },

  async deleteDesign(designId: string, accessToken: string): Promise<{ id: string; deleted: true }> {
    const res = await apiRequest<DataEnvelope<{ id: string; deleted: true }>>(
      `/api/v1/designs/${encodeURIComponent(designId)}`,
      {
        method: "DELETE",
        accessToken,
        cache: "no-store",
      }
    );
    return res.data;
  },
};
