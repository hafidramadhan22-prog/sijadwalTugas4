import { apiBaseUrl } from "../config/product";
import type { ApiErrorEnvelope, ApiErrorInfo } from "../types/domain";

export class ServiceError extends Error {
  readonly code: string;
  readonly status: number;
  readonly requestId?: string;
  readonly detail: Record<string, unknown>;

  constructor(
    error: ApiErrorInfo & { status: number; requestId?: string },
  ) {
    super(error.message);
    this.name = "ServiceError";
    this.code = error.code;
    this.status = error.status;
    this.requestId = error.requestId;
    this.detail = error.detail;
  }
}

export function apiUrl(path: string): string {
  if (!path.startsWith("/")) {
    throw new Error("Path integrasi frontend harus diawali '/'.");
  }
  return `${apiBaseUrl}${path}`;
}

export async function apiRequest<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const response = await fetch(apiUrl(path), {
    ...options,
    credentials: options?.credentials ?? "include",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...options?.headers,
    },
  });

  if (!response.ok) {
    const fallback: ApiErrorInfo = {
      code: "API_ERROR",
      message: "Data belum dapat dimuat. Coba kembali atau periksa koneksi layanan.",
      detail: {},
    };
    try {
      const payload = (await response.json()) as Partial<ApiErrorEnvelope>;
      const error = payload.error ?? fallback;
      throw new ServiceError({
        code: error.code ?? fallback.code,
        message: error.message ?? fallback.message,
        detail: error.detail ?? {},
        status: response.status,
        requestId: response.headers.get("x-request-id") ?? undefined,
      });
    } catch (caught) {
      if (caught instanceof ServiceError) throw caught;
      throw new ServiceError({
        ...fallback,
        status: response.status,
        requestId: response.headers.get("x-request-id") ?? undefined,
      });
    }
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export async function mockDelay(milliseconds = 120): Promise<void> {
  if (import.meta.env.MODE === "test") return;
  await new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}
