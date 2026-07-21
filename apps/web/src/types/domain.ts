export type UserRole = "lecturer" | "coordinator" | "admin";

export type Permission =
  | "availability:read-own"
  | "availability:write-own"
  | "invitation:respond-own"
  | "schedule:read-own"
  | "request:create"
  | "request:read-all"
  | "request:resolve"
  | "request:approve"
  | "relaxation:apply"
  | "override:create"
  | "user:read"
  | "user:manage"
  | "settings:read"
  | "settings:manage"
  | "audit:read";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  faculty?: string;
  studyProgram?: string;
  avatarUrl?: string;
}

export type UserStatus = "active" | "inactive" | "invited";

export interface ManagedUser extends User {
  status: UserStatus;
  calendarProvider?: "google" | "microsoft";
  lastActiveAt?: string;
}

export interface Lecturer extends User {
  role: "lecturer";
  lecturerCode: string;
  expertiseGroup: string;
}

export interface Participant {
  id: string;
  name: string;
  email: string;
  lecturerCode: string;
  required: boolean;
  confirmationStatus?: "pending" | "accepted" | "declined";
}

export type AvailabilityKind =
  | "available"
  | "busy"
  | "override_available"
  | "confirmed_booking";

export type AvailabilitySource =
  | "telegram"
  | "form"
  | "calendar"
  | "sijadwal";

export interface AvailabilityInterval {
  id: string;
  userId?: string;
  start: string;
  end: string;
  kind: AvailabilityKind;
  source: AvailabilitySource;
  label?: string;
  updatedAt?: string;
}

export interface AvailabilityWriteInterval {
  start: string;
  end: string;
  kind: "available" | "override_available";
  source: "form";
}

export type TimeOfDayPreference = "pagi" | "siang" | "sore";

export interface AvailabilitySaveInput {
  weekStart: string;
  intervals: AvailabilityWriteInterval[];
  confirmed: true;
  preference?: TimeOfDayPreference;
}

export type SchedulingRequestStatus =
  | "pending"
  | "solving"
  | "proposed"
  | "negotiating"
  | "awaiting_approval"
  | "approved"
  | "booked"
  | "infeasible"
  | "cancelled"
  | "error";

export type SchedulingRequestType =
  | "rapat_struktural"
  | "meet_spesifik"
  | "sidang_window";

export interface RecurrenceRule {
  frequency: "none" | "weekly";
  occurrences?: number;
  until?: string;
}

export interface StatusHistoryItem {
  status: SchedulingRequestStatus;
  at: string;
  note: string;
}

export interface SchedulingRequest {
  id: string;
  title: string;
  description?: string;
  type: SchedulingRequestType;
  requestedBy: User;
  requiredParticipants: Participant[];
  optionalParticipants: Participant[];
  durationMinutes: number;
  windowStart: string;
  windowEnd: string;
  preferredStartTime: string;
  preferredEndTime: string;
  timezone: "Asia/Jakarta";
  recurrence: RecurrenceRule;
  proposalCount: number;
  notes?: string;
  status: SchedulingRequestStatus;
  negotiationRound: number;
  createdAt: string;
  updatedAt: string;
  history: StatusHistoryItem[];
  selectedProposalId?: string;
  appliedRelaxations?: string[];
  overrideReason?: string;
}

export interface ScorePart {
  value: number;
  weight: number;
  contribution: number;
  explanation: string;
}

export interface ScoreBreakdown {
  participantAvailability: ScorePart;
  preferenceFit: ScorePart;
  loadImpact: ScorePart;
}

export interface SlotProposal {
  id: string;
  requestId: string;
  rank: number;
  start: string;
  end: string;
  timezone: "Asia/Jakarta";
  availableParticipants: Participant[];
  unavailableOptionalParticipants: Participant[];
  totalScore: number;
  scoreBreakdown: ScoreBreakdown;
  explanation: string;
  conflictProof: "passed";
}

export interface RelaxationRung {
  id: "R1" | "R2" | "R3" | "R4" | "R5";
  title: string;
  description: string;
  impact: string;
  changedConstraint: string;
  candidateCount?: number;
  applied: boolean;
  requiresReason: boolean;
}

export interface AuditEntry {
  id: string;
  at: string;
  actor: string;
  actorRole: UserRole | "system";
  action: string;
  entity: string;
  entityId: string;
  status: "success" | "warning" | "error";
  detail: string;
}

export type SolveStatus = "FEASIBLE" | "INFEASIBLE";

export interface SolveFeasibleResponse {
  status: "FEASIBLE";
  requestId: string;
  generatedAt: string;
  proposals: SlotProposal[];
  source: "mock-solver" | "solver-api";
}

export interface SolveInfeasibleResponse {
  status: "INFEASIBLE";
  requestId: string;
  generatedAt: string;
  reason: string;
  relaxations: RelaxationRung[];
  zeroDoubleBookingPreserved: true;
  source: "mock-solver" | "solver-api";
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

export interface Invitation {
  id: string;
  requestId: string;
  title: string;
  requester: string;
  deadline: string;
  status: "needs_response" | "confirmed" | "declined";
  otherParticipantStatus: "pending" | "confirmed";
  proposals: SlotProposal[];
}

export interface HealthStatus {
  name: string;
  status: "operational" | "degraded" | "offline" | "not_configured";
  detail: string;
  checkedAt: string;
}
