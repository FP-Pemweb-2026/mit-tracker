import { apiClient } from "@/lib/api-client";
import type {
  AuthUser,
  ChangePasswordPayload,
  LoginPayload,
  LoginResult,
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
};
