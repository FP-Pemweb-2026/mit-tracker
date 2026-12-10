export type Role = "ADMIN" | "WARGA" | "MABA";

export interface AuthKelompok {
  id: number;
  namaKelompok: string;
}

export interface AuthUser {
  id: number;
  nimNrp: string;
  nama: string;
  email: string;
  role: Role;
  kelompokId: number | null;
  noKontak: string | null;
  kelompok?: AuthKelompok | null;
}

export interface FieldError {
  field: string;
  message: string;
}

export interface ApiSuccessResponse<T> {
  success: true;
  message: string;
  data: T;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  errors?: FieldError[];
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

export interface LoginPayload {
  identifier: string;
  password: string;
}

export interface LoginResult {
  accessToken: string;
  user: AuthUser;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export const ROLE_HOME_PATH: Record<Role, string> = {
  ADMIN: "/admin",
  WARGA: "/warga",
  MABA: "/maba",
};

export function getRoleHomePath(role: Role): string {
  return ROLE_HOME_PATH[role];
}
