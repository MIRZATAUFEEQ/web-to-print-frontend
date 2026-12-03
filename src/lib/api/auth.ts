import { apiRequest } from "@/lib/api-client";
import type {
  AuthMeResponse,
  AuthSessionResponse,
  LoginWithPasswordInput,
  SignupCustomerInput,
  UpdateMeInput,
} from "@/types/auth";

export interface AuthLogoutResponse {
  success: boolean;
}

/**
 * Typed backend API client for Digital Heroes authentication and profile routes.
 */
export const authApi = {
  signup(input: SignupCustomerInput): Promise<AuthSessionResponse> {
    return apiRequest<AuthSessionResponse>("/api/v1/auth/signup", {
      method: "POST",
      body: input,
      cache: "no-store",
    });
  },

  login(input: LoginWithPasswordInput): Promise<AuthSessionResponse> {
    return apiRequest<AuthSessionResponse>("/api/v1/auth/login", {
      method: "POST",
      body: input,
      cache: "no-store",
    });
  },

  refresh(refreshToken: string): Promise<AuthSessionResponse> {
    return apiRequest<AuthSessionResponse>("/api/v1/auth/refresh", {
      method: "POST",
      body: { refresh_token: refreshToken },
      cache: "no-store",
    });
  },

  logout(accessToken: string): Promise<AuthLogoutResponse> {
    return apiRequest<AuthLogoutResponse>("/api/v1/auth/logout", {
      method: "POST",
      accessToken,
      cache: "no-store",
    });
  },

  getMe(accessToken: string): Promise<AuthMeResponse> {
    return apiRequest<AuthMeResponse>("/api/v1/me", {
      method: "GET",
      accessToken,
      cache: "no-store",
    });
  },

  updateMe(accessToken: string, input: UpdateMeInput): Promise<AuthMeResponse> {
    return apiRequest<AuthMeResponse>("/api/v1/me", {
      method: "PATCH",
      accessToken,
      body: input,
      cache: "no-store",
    });
  },
};
