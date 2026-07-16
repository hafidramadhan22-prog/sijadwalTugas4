import { apiBaseUrl } from "../config/product";
import type { ApiError } from "../types/domain";

export class ServiceError extends Error implements ApiError {
  readonly code: string;
  readonly status: number;
  readonly requestId?: string;

  constructor(error: ApiError) {
    super(error.message);
    this.name = "ServiceError";
    this.code = error.code;
    this.status = error.status;
    this.requestId = error.requestId;
  }
}

export async function apiRequest<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
  });

  if (!response.ok) {
    const fallback: ApiError = {
      code: "API_ERROR",
      message: "Data belum dapat dimuat. Coba kembali atau periksa koneksi layanan.",
      status: response.status,
    };
    try {
      const error = (await response.json()) as ApiError;
      throw new ServiceError(error);
    } catch (caught) {
      if (caught instanceof ServiceError) throw caught;
      throw new ServiceError(fallback);
    }
  }

  return (await response.json()) as T;
}

export async function mockDelay(milliseconds = 120): Promise<void> {
  if (import.meta.env.MODE === "test") return;
  await new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}
