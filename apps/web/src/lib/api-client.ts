import type { ApiResponse, FieldError } from "@/types/auth";

const DEFAULT_API_URL = "http://localhost:4000";
const API_BASE_PATH = "/api/v1";
const ACCESS_TOKEN_STORAGE_KEY = "mit_tracker_access_token";

export class ApiError extends Error {
  public readonly status: number;
  public readonly errors: FieldError[];
  public readonly isNetworkError: boolean;
  public readonly isUnauthorized: boolean;

  constructor(options: {
    message: string;
    status: number;
    errors?: FieldError[];
    isNetworkError?: boolean;
  }) {
    super(options.message);
    this.name = "ApiError";
    this.status = options.status;
    this.errors = options.errors ?? [];
    this.isNetworkError = options.isNetworkError ?? false;
    this.isUnauthorized = options.status === 401;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export function getFieldError(error: unknown, field: string): string | undefined {
  if (!isApiError(error)) return undefined;
  return error.errors.find((item) => item.field === field)?.message;
}

export function getApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL?.trim();
  const origin = (configured && configured.length > 0 ? configured : DEFAULT_API_URL).replace(
    /\/+$/,
    "",
  );
  return origin.endsWith(API_BASE_PATH) ? origin : `${origin}${API_BASE_PATH}`;
}

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(ACCESS_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setAccessToken(token: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (token && token.trim().length > 0) {
      window.sessionStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, token.trim());
    } else {
      window.sessionStorage.removeItem(ACCESS_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access errors (e.g. private browsing restrictions)
  }
}

export function clearAccessToken(): void {
  setAccessToken(null);
}

type UnauthorizedHandler = () => void;

let unauthorizedHandler: UnauthorizedHandler | null = null;
let unauthorizedTriggered = false;

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler;
}

export function resetUnauthorizedGuard(): void {
  unauthorizedTriggered = false;
}

export interface ApiRequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  params?: Record<string, string | number | boolean | null | undefined>;
  /**
   * Set true for bootstrap/auth calls (e.g. GET /auth/me, POST /auth/login)
   * where 401 is an expected response and must not trigger the global session-expired redirect.
   */
  skipAuthRedirect?: boolean;
}

function buildUrl(
  path: string,
  params?: Record<string, string | number | boolean | null | undefined>,
): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${getApiBaseUrl()}${normalizedPath}`);

  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
  }

  return url.toString();
}

function defaultErrorMessageForStatus(status: number): string {
  switch (status) {
    case 400:
      return "Permintaan tidak valid.";
    case 401:
      return "Sesi Anda tidak valid atau telah berakhir.";
    case 403:
      return "Anda tidak memiliki izin untuk mengakses halaman atau fitur ini.";
    case 404:
      return "Data yang diminta tidak ditemukan.";
    case 409:
      return "Terjadi konflik data. Silakan muat ulang dan coba lagi.";
    case 422:
      return "Data yang dimasukkan tidak valid. Periksa kembali isian Anda.";
    default:
      return status >= 500
        ? "Terjadi gangguan pada server. Silakan coba beberapa saat lagi."
        : "Terjadi kesalahan saat memproses permintaan.";
  }
}

async function parseJsonSafe<T>(response: Response): Promise<ApiResponse<T> | null> {
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return null;
  }

  try {
    return (await response.json()) as ApiResponse<T>;
  } catch {
    return null;
  }
}

function triggerUnauthorizedOnce(): void {
  if (unauthorizedTriggered) return;
  unauthorizedTriggered = true;
  clearAccessToken();
  unauthorizedHandler?.();
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const { body, params, headers, skipAuthRedirect = false, ...rest } = options;

  const requestHeaders = new Headers(headers);
  if (!requestHeaders.has("Accept")) {
    requestHeaders.set("Accept", "application/json");
  }

  const token = getAccessToken();
  if (token && !requestHeaders.has("Authorization")) {
    requestHeaders.set("Authorization", `Bearer ${token}`);
  }

  let serializedBody: BodyInit | undefined;
  if (body !== undefined && body !== null) {
    if (body instanceof FormData || body instanceof Blob || typeof body === "string") {
      serializedBody = body;
    } else {
      if (!requestHeaders.has("Content-Type")) {
        requestHeaders.set("Content-Type", "application/json");
      }
      serializedBody = JSON.stringify(body);
    }
  }

  let response: Response;
  try {
    response = await fetch(buildUrl(path, params), {
      ...rest,
      headers: requestHeaders,
      body: serializedBody,
      credentials: "include",
    });
  } catch {
    throw new ApiError({
      status: 0,
      message:
        "Tidak dapat terhubung ke server. Periksa koneksi internet Anda atau pastikan server API sedang berjalan.",
      isNetworkError: true,
    });
  }

  const payload = await parseJsonSafe<T>(response);

  if (response.status === 401 && !skipAuthRedirect) {
    triggerUnauthorizedOnce();
  }

  if (!response.ok) {
    const message =
      payload && !payload.success && payload.message
        ? payload.message
        : defaultErrorMessageForStatus(response.status);
    const errors = payload && !payload.success ? payload.errors : undefined;

    throw new ApiError({
      status: response.status,
      message,
      errors,
    });
  }

  if (payload && payload.success) {
    return payload.data;
  }

  if (payload && !payload.success) {
    throw new ApiError({
      status: response.status,
      message: payload.message || defaultErrorMessageForStatus(response.status),
      errors: payload.errors,
    });
  }

  return undefined as T;
}

export const apiClient = {
  get<T>(path: string, options?: Omit<ApiRequestOptions, "method" | "body">): Promise<T> {
    return apiRequest<T>(path, { ...options, method: "GET" });
  },
  post<T>(path: string, body?: unknown, options?: Omit<ApiRequestOptions, "method" | "body">): Promise<T> {
    return apiRequest<T>(path, { ...options, method: "POST", body });
  },
  put<T>(path: string, body?: unknown, options?: Omit<ApiRequestOptions, "method" | "body">): Promise<T> {
    return apiRequest<T>(path, { ...options, method: "PUT", body });
  },
  patch<T>(path: string, body?: unknown, options?: Omit<ApiRequestOptions, "method" | "body">): Promise<T> {
    return apiRequest<T>(path, { ...options, method: "PATCH", body });
  },
  delete<T>(path: string, options?: Omit<ApiRequestOptions, "method" | "body">): Promise<T> {
    return apiRequest<T>(path, { ...options, method: "DELETE" });
  },
};
