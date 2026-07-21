import type {
  SchedulingRequestStatus,
  SchedulingRequestType,
  UserRole,
} from "../types/domain";

export const APP_NAME = "SIJADWAL-AI";
export const DEFAULT_TIMEZONE = "Asia/Jakarta" as const;
export const DEFAULT_SLOT_MINUTES = 30;
export const DEFAULT_WORKDAY_START = "07:00";
export const DEFAULT_WORKDAY_END = "18:00";

export const NEGOTIATION_ROUND_LIMIT = 3;
export const RELAXATION_ORDER_IS_LOCKED = true;

export const roleLabels: Record<UserRole, string> = {
  lecturer: "Dosen",
  coordinator: "Koordinator",
  admin: "Admin",
};

export const requestStatusLabels: Record<SchedulingRequestStatus, string> = {
  pending: "Menunggu proses",
  solving: "Sedang diproses",
  proposed: "Proposal tersedia",
  negotiating: "Negosiasi",
  awaiting_approval: "Menunggu approval",
  approved: "Disetujui",
  booked: "Terjadwal",
  infeasible: "Belum feasible",
  cancelled: "Dibatalkan",
  error: "Perlu perhatian",
};

export const requestTypeLabels: Record<SchedulingRequestType, string> = {
  rapat_struktural: "Rapat struktural",
  meet_spesifik: "Meeting spesifik",
  sidang_window: "Window sidang",
};

export const allRequestStatuses = Object.keys(
  requestStatusLabels,
) as SchedulingRequestStatus[];

function enabled(value: string | undefined): boolean {
  return value?.toLowerCase() === "true";
}

// Test selalu memakai adapter deterministik. Di development/production, demo harus
// diaktifkan eksplisit agar build tidak diam-diam mempercayai localStorage.
export const isMockApi =
  import.meta.env.MODE === "test" || enabled(import.meta.env.VITE_USE_MOCK_API);

export const showFutureWorkspaces =
  import.meta.env.MODE === "test" ||
  enabled(import.meta.env.VITE_ENABLE_FUTURE_WORKSPACES);

export const supportsTimePreference = enabled(
  import.meta.env.VITE_ENABLE_TIME_PREFERENCE,
);

export const apiBaseUrl =
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";

export const authPaths = {
  google: import.meta.env.VITE_AUTH_GOOGLE_PATH ?? "",
  microsoft: import.meta.env.VITE_AUTH_MICROSOFT_PATH ?? "",
  magicLink: import.meta.env.VITE_AUTH_MAGIC_LINK_PATH ?? "",
  logout: import.meta.env.VITE_AUTH_LOGOUT_PATH ?? "",
} as const;

export const telegramLinkPaths = {
  inspect: import.meta.env.VITE_TELEGRAM_LINK_INSPECT_PATH ?? "",
  confirm: import.meta.env.VITE_TELEGRAM_LINK_CONFIRM_PATH ?? "",
  status: import.meta.env.VITE_TELEGRAM_LINK_STATUS_PATH ?? "",
  revoke: import.meta.env.VITE_TELEGRAM_LINK_REVOKE_PATH ?? "",
} as const;
