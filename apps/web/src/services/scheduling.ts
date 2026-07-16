import { isMockApi } from "../config/product";
import {
  mockRelaxations,
  mockRequests,
  mockSlotProposals,
} from "../mocks/fixtures";
import type {
  RelaxationRung,
  SchedulingRequest,
  SolveFeasibleResponse,
  SolveInfeasibleResponse,
} from "../types/domain";
import { readStorage, writeStorage } from "../utils/storage";
import { apiRequest, mockDelay } from "./client";

const REQUESTS_KEY = "sijadwal.mock-requests";

function requestStore(): SchedulingRequest[] {
  return readStorage<SchedulingRequest[]>(REQUESTS_KEY, mockRequests);
}

function updateRequest(
  id: string,
  patch: Partial<SchedulingRequest>,
): SchedulingRequest {
  const requests = requestStore();
  const found = requests.find((request) => request.id === id);
  if (!found) throw new Error("Permintaan jadwal tidak ditemukan.");
  const updated = { ...found, ...patch, updatedAt: new Date().toISOString() };
  writeStorage(
    REQUESTS_KEY,
    requests.map((request) => (request.id === id ? updated : request)),
  );
  return updated;
}

export const schedulingService = {
  async list(): Promise<SchedulingRequest[]> {
    if (!isMockApi) return apiRequest<SchedulingRequest[]>("/scheduling-requests");
    await mockDelay();
    return requestStore();
  },

  async get(id: string): Promise<SchedulingRequest> {
    if (!isMockApi) return apiRequest<SchedulingRequest>(`/scheduling-requests/${id}`);
    await mockDelay();
    const found = requestStore().find((request) => request.id === id);
    if (!found) throw new Error("Permintaan jadwal tidak ditemukan.");
    return found;
  },

  async create(
    input: Omit<
      SchedulingRequest,
      "id" | "status" | "createdAt" | "updatedAt" | "history" | "negotiationRound"
    >,
  ): Promise<SchedulingRequest> {
    if (!isMockApi) {
      return apiRequest<SchedulingRequest>("/scheduling-requests", {
        method: "POST",
        body: JSON.stringify(input),
      });
    }
    await mockDelay(180);
    const now = new Date().toISOString();
    const created: SchedulingRequest = {
      ...input,
      id: `req-demo-${Date.now()}`,
      status: "pending",
      negotiationRound: 0,
      createdAt: now,
      updatedAt: now,
      history: [
        {
          status: "pending",
          at: now,
          note: "Request demo dibuat; belum ada booking.",
        },
      ],
    };
    writeStorage(REQUESTS_KEY, [created, ...requestStore()]);
    return created;
  },

  async getSolveResult(id: string): Promise<SolveFeasibleResponse> {
    if (!isMockApi) {
      return apiRequest<SolveFeasibleResponse>(
        `/scheduling-requests/${id}/solve-result`,
      );
    }
    await mockDelay();
    return {
      status: "FEASIBLE",
      requestId: id,
      generatedAt: "2026-07-16T08:45:00+07:00",
      // Urutan ini sengaja dipertahankan apa adanya dari adapter mock.
      proposals: mockSlotProposals.map((proposal) => ({ ...proposal, requestId: id })),
      source: "mock-solver",
    };
  },

  async getInfeasibleResult(id: string): Promise<SolveInfeasibleResponse> {
    if (!isMockApi) {
      return apiRequest<SolveInfeasibleResponse>(
        `/scheduling-requests/${id}/solve-result`,
      );
    }
    await mockDelay();
    return {
      status: "INFEASIBLE",
      requestId: id,
      generatedAt: "2026-07-16T08:40:00+07:00",
      reason:
        "Belum ditemukan slot 120 menit yang memenuhi seluruh constraint awal.",
      relaxations: mockRelaxations,
      zeroDoubleBookingPreserved: true,
      source: "mock-solver",
    };
  },

  async selectProposal(
    requestId: string,
    proposalId: string,
  ): Promise<SchedulingRequest> {
    if (!isMockApi) {
      return apiRequest<SchedulingRequest>(
        `/scheduling-requests/${requestId}/select`,
        { method: "POST", body: JSON.stringify({ proposalId }) },
      );
    }
    await mockDelay();
    return updateRequest(requestId, {
      selectedProposalId: proposalId,
      status: "awaiting_approval",
    });
  },

  async applyRelaxation(
    requestId: string,
    rung: RelaxationRung["id"],
    reason?: string,
  ): Promise<{ accepted: true; status: "solving"; audited: boolean }> {
    if (!isMockApi) {
      return apiRequest<{ accepted: true; status: "solving"; audited: boolean }>(
        `/scheduling-requests/${requestId}/resolve`,
        { method: "POST", body: JSON.stringify({ rung, reason }) },
      );
    }
    await mockDelay();
    updateRequest(requestId, {
      status: "solving",
      appliedRelaxations: [rung],
      overrideReason: rung === "R5" ? reason : undefined,
    });
    return { accepted: true, status: "solving", audited: rung === "R5" };
  },

  async decideApproval(
    requestId: string,
    decision: "approve" | "reject" | "return",
  ): Promise<{
    request: SchedulingRequest;
    notifications: "simulated" | "not_started";
  }> {
    if (!isMockApi) {
      return apiRequest<{
        request: SchedulingRequest;
        notifications: "simulated" | "not_started";
      }>(`/scheduling-requests/${requestId}/approval`, {
        method: "POST",
        body: JSON.stringify({ decision, confirmed: true }),
      });
    }
    await mockDelay(180);
    const status = decision === "approve" ? "approved" : "pending";
    return {
      request: updateRequest(requestId, { status }),
      notifications: decision === "approve" ? "simulated" : "not_started",
    };
  },
};
