export type UserRole = "lecturer" | "admin";

export type Permission =
  | "event:create"
  | "event:read-own"
  | "invitation:respond-own"
  | "user:read"
  | "event:read-all"
  | "integration:read";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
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
  message?: string;
}

export interface TelegramAccountStatus {
  status: "not_linked" | "linked" | "revoked" | "error";
  telegramUsername?: string;
  linkedAt?: string;
}
