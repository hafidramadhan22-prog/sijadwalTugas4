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

// Proposal pada SPEC §6 OQ#4. Jangan dianggap keputusan final sebelum ratifikasi.
export const PROVISIONAL_NEGOTIATION_ROUND_LIMIT = 3;
export const RELAXATION_ORDER_IS_PROVISIONAL = true;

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
  structural_meeting: "Rapat struktural",
  specific_meeting: "Meeting spesifik",
  defense_window: "Window sidang",
};

export const allRequestStatuses = Object.keys(
  requestStatusLabels,
) as SchedulingRequestStatus[];

export const isMockApi =
  (import.meta.env.VITE_USE_MOCK_API ?? "true").toLowerCase() === "true";

export const apiBaseUrl =
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";
