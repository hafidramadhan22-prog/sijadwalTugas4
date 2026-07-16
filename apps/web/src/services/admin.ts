import { isMockApi } from "../config/product";
import {
  mockAuditEntries,
  mockHealthStatuses,
  mockUsers,
} from "../mocks/fixtures";
import type {
  AuditEntry,
  HealthStatus,
  ManagedUser,
  UserRole,
} from "../types/domain";
import { readStorage, writeStorage } from "../utils/storage";
import { apiRequest, mockDelay } from "./client";

const USERS_KEY = "sijadwal.mock-users";

function userStore(): ManagedUser[] {
  return readStorage<ManagedUser[]>(USERS_KEY, mockUsers);
}

export const adminService = {
  async listUsers(): Promise<ManagedUser[]> {
    if (!isMockApi) return apiRequest<ManagedUser[]>("/admin/users");
    await mockDelay();
    return userStore();
  },

  async getUser(id: string): Promise<ManagedUser> {
    if (!isMockApi) return apiRequest<ManagedUser>(`/admin/users/${id}`);
    await mockDelay();
    const found = userStore().find((user) => user.id === id);
    if (!found) throw new Error("Pengguna tidak ditemukan.");
    return found;
  },

  async changeRole(id: string, role: UserRole): Promise<ManagedUser> {
    if (!isMockApi) {
      return apiRequest<ManagedUser>(`/admin/users/${id}/role`, {
        method: "PUT",
        body: JSON.stringify({ role, confirmed: true }),
      });
    }
    await mockDelay();
    const users = userStore();
    const found = users.find((user) => user.id === id);
    if (!found) throw new Error("Pengguna tidak ditemukan.");
    const updated = { ...found, role };
    writeStorage(
      USERS_KEY,
      users.map((user) => (user.id === id ? updated : user)),
    );
    return updated;
  },

  async auditLogs(): Promise<AuditEntry[]> {
    if (!isMockApi) return apiRequest<AuditEntry[]>("/audit-logs");
    await mockDelay();
    return mockAuditEntries;
  },

  async health(): Promise<HealthStatus[]> {
    if (!isMockApi) return apiRequest<HealthStatus[]>("/admin/system-status");
    await mockDelay();
    return mockHealthStatuses;
  },
};
