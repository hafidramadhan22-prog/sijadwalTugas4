import type {
  AcademicEventStatus,
  ParticipantResponse,
  UserRole,
} from "../types/domain";

export const PRODUCT = {
  name: "SiTa",
  fullName: "Platform Tracking dan Penjadwalan Meeting Dosen",
  audience: "Dosen Fakultas Informatika Telkom University",
  purpose:
    "Mencatat availability, menjadwalkan meeting, mengundang dosen, dan memantau respons melalui website maupun satu bot Telegram.",
  channels: ["web", "telegram"] as const,
} as const;

export const APP_NAME = PRODUCT.name;
export const DEFAULT_TIMEZONE = "Asia/Jakarta" as const;

export const roleLabels: Record<UserRole, string> = {
  lecturer: "Dosen",
  admin: "Admin",
};

export const eventStatusLabels: Record<AcademicEventStatus, string> = {
  collecting_responses: "Menunggu respons",
  confirmed: "Diterima",
  needs_attention: "Perlu ditinjau",
};

export const participantResponseLabels: Record<ParticipantResponse, string> = {
  pending: "Belum merespons",
  accepted: "Diterima",
  declined: "Tidak bisa hadir",
};

function enabled(value: string | undefined): boolean {
  return value?.toLowerCase() === "true";
}

export const isMockApi =
  import.meta.env.MODE === "test" || enabled(import.meta.env.VITE_USE_MOCK_API);

export const apiBaseUrl =
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";

export const telegramBotUsername =
  import.meta.env.VITE_TELEGRAM_BOT_USERNAME ?? "sita_chatbot";

export const telegramBotUrl = `https://t.me/${telegramBotUsername}`;

export const authPaths = {
  google: import.meta.env.VITE_AUTH_GOOGLE_PATH ?? "",
  microsoft: import.meta.env.VITE_AUTH_MICROSOFT_PATH ?? "",
  magicLink: import.meta.env.VITE_AUTH_MAGIC_LINK_PATH ?? "",
  logout: import.meta.env.VITE_AUTH_LOGOUT_PATH ?? "/auth/logout",
  telegramChallenge:
    import.meta.env.VITE_AUTH_TELEGRAM_CHALLENGE_PATH ??
    "/auth/telegram/challenges",
} as const;

export const telegramLinkPaths = {
  inspect: import.meta.env.VITE_TELEGRAM_LINK_INSPECT_PATH ?? "/integrations/telegram/link/inspect",
  confirm: import.meta.env.VITE_TELEGRAM_LINK_CONFIRM_PATH ?? "/integrations/telegram/link/confirm",
  googleAuthorize:
    import.meta.env.VITE_TELEGRAM_LINK_GOOGLE_AUTHORIZE_PATH ??
    "/integrations/telegram/link/google/authorize",
  status: import.meta.env.VITE_TELEGRAM_LINK_STATUS_PATH ?? "/integrations/telegram/status",
  revoke: import.meta.env.VITE_TELEGRAM_LINK_REVOKE_PATH ?? "/integrations/telegram/revoke",
} as const;

export const calendarPaths = {
  status: import.meta.env.VITE_CALENDAR_STATUS_PATH ?? "/integrations/calendar/status",
  authorizeGoogle:
    import.meta.env.VITE_CALENDAR_GOOGLE_AUTHORIZE_PATH ??
    "/integrations/calendar/google/authorize",
  authorizeMicrosoft:
    import.meta.env.VITE_CALENDAR_MICROSOFT_AUTHORIZE_PATH ??
    "/integrations/calendar/microsoft/authorize",
  freeBusy:
    import.meta.env.VITE_CALENDAR_FREE_BUSY_PATH ??
    "/integrations/calendar/free-busy",
  events:
    import.meta.env.VITE_CALENDAR_EVENTS_PATH ??
    "/integrations/calendar/events",
  revoke: import.meta.env.VITE_CALENDAR_REVOKE_PATH ?? "/integrations/calendar",
} as const;
