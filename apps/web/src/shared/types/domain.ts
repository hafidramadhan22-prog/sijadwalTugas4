export type UserRole = "lecturer" | "admin";

export type Permission =
  | "event:create"
  | "event:read-own"
  | "invitation:respond-own"
  | "availability:manage-own"
  | "availability:read-all"
  | "user:read"
  | "event:read-all"
  | "integration:read";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  lecturerCode?: string;
  faculty?: string;
  studyProgram?: string;
  avatarUrl?: string;
}

export type UserStatus = "active" | "inactive";

export interface ManagedUser extends User {
  status: UserStatus;
  lecturerCode?: string;
  telegramLinked?: boolean;
  lastActiveAt?: string;
}

export interface Room {
  id: string;
  code: string;
  name: string;
}

export type ParticipantResponse = "pending" | "accepted" | "declined";
export type AcademicEventStatus =
  | "collecting_responses"
  | "confirmed"
  | "needs_attention";

export interface EventParticipant {
  id: string;
  name: string;
  email: string;
  response: ParticipantResponse;
  respondedAt?: string;
}

export interface AcademicEvent {
  id: string;
  title: string;
  agenda: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  timezone: "Asia/Jakarta";
  createdBy: User;
  participants: EventParticipant[];
  status: AcademicEventStatus;
  createdAt: string;
  updatedAt: string;
}

export interface EventCreateInput {
  title: string;
  agenda: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  participants: Array<Pick<EventParticipant, "name" | "email">>;
}

export interface CalendarPreview {
  title: string;
  description: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  participantNames: string[];
}

export type CalendarProvider = "google" | "microsoft";

export type CalendarConnectionStatus =
  | "not_connected"
  | "connected"
  | "expired"
  | "error";

export interface CalendarConnection {
  lecturerId: string;
  provider: CalendarProvider | null;
  status: CalendarConnectionStatus;
  connectedAt?: string;
  lastSyncedAt?: string;
}

export interface CalendarBusyInterval {
  start: string;
  end: string;
}

export interface CalendarFreeBusyResult {
  lecturerId: string;
  from: string;
  to: string;
  busy: CalendarBusyInterval[];
}

export interface CalendarEventDetail {
  id: string;
  title: string;
  description: string;
  location: string;
  start: string;
  end: string;
  allDay: boolean;
  htmlLink?: string;
}

export interface CalendarEventsResult {
  lecturerId: string;
  from: string;
  to: string;
  timezone: "Asia/Jakarta";
  events: CalendarEventDetail[];
}

export interface LecturerAvailability {
  lecturerId: string;
  lecturerName: string;
  lecturerEmail: string;
  lecturerCode: string;
  recurringAvailableSlots: string[];
  slotOverrides: Record<string, boolean>;
  updatedAt: string;
}

export interface ApiErrorInfo {
  code: string;
  message: string;
  detail: Record<string, unknown>;
}

export interface ApiErrorEnvelope {
  error: ApiErrorInfo;
}

export interface TelegramLinkPreview {
  tokenStatus: "valid" | "invalid" | "expired" | "used" | "conflict";
  telegramUsername?: string;
  linkedLecturerName?: string;
  linkedLecturerCode?: string;
  requiresGoogleVerification?: boolean;
  message?: string;
}

export interface TelegramAccountStatus {
  status: "not_linked" | "linked" | "revoked" | "error";
  telegramUsername?: string;
  linkedAt?: string;
}

export type TelegramLoginStatus =
  | "pending"
  | "awaiting_code"
  | "awaiting_otp"
  | "verified"
  | "consumed"
  | "expired"
  | "cancelled";

export interface TelegramLoginChallenge {
  challengeId: string;
  browserToken: string;
  otp: string;
  telegramUrl: string;
  status: TelegramLoginStatus;
  expiresAt: string;
  pollAfterMs: number;
}

export interface TelegramLoginChallengeStatus {
  challengeId: string;
  status: TelegramLoginStatus;
  expiresAt: string;
  lecturerCode?: string;
  lecturerName?: string;
}
