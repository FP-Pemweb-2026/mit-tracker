import { apiClient } from "@/lib/api-client";
import type {
  AuthUser,
  ChangePasswordPayload,
  LoginPayload,
  LoginResult,
  SaveSignatureResult,
} from "@/types/auth";

export const authApi = {
  me(): Promise<AuthUser> {
    return apiClient.get<AuthUser>("/auth/me", {
      skipAuthRedirect: true,
    });
  },

  login(payload: LoginPayload): Promise<LoginResult> {
    return apiClient.post<LoginResult>("/auth/login", payload, {
      skipAuthRedirect: true,
    });
  },

  logout(): Promise<null> {
    return apiClient.post<null>("/auth/logout", undefined, {
      skipAuthRedirect: true,
    });
  },

  changePassword(payload: ChangePasswordPayload): Promise<null> {
    return apiClient.patch<null>("/auth/password", payload);
  },

  saveSignature(ttdDigitalUrl: string): Promise<SaveSignatureResult> {
    return apiClient.put<SaveSignatureResult>("/auth/signature", {
      ttdDigitalUrl,
    });
  },

  deleteSignature(): Promise<SaveSignatureResult> {
    return apiClient.delete<SaveSignatureResult>("/auth/signature");
  },
};
