import { mockUsers } from "../../mocks/fixtures";
import { apiRequest, mockDelay } from "../../shared/api/client";
import { isMockApi } from "../../shared/config/product";
import type { ManagedUser } from "../../shared/types/domain";

export interface SheetSyncCounts {
  lecturers?: {
    sourceRows: number;
    created: number;
    updated: number;
    unchanged: number;
    deactivated: number;
  };
  rooms?: {
    sourceRows: number;
    created: number;
    updated: number;
    unchanged: number;
    deactivated: number;
  };
}

export interface SheetSyncStatus {
  source: string;
  configured: boolean;
  automaticSync: boolean;
  spreadsheetId?: string | null;
  status: "never_synced" | "previewing" | "syncing" | "ready" | "failed";
  lastStartedAt?: string | null;
  lastSuccessAt?: string | null;
  lastError?: string | null;
  counts: SheetSyncCounts;
}

export interface SheetSyncResult {
  source: string;
  spreadsheetId: string;
  mode: "preview" | "applied";
  fetchedAt: string;
  contentHash: string;
  counts: SheetSyncCounts;
  errors: string[];
}

export interface IntegrationSummary {
  telegram: { configured: boolean; linkedAccounts: number };
  calendar: { googleConfigured: boolean; microsoftConfigured: boolean };
  mcp: {
    enabled: boolean;
    transport: string;
    hermesServiceConfigured: boolean;
    actorMode: "telegram-token" | "local-static" | "disabled";
  };
  googleSheets: SheetSyncStatus;
}

export const adminService = {
  async listUsers(): Promise<ManagedUser[]> {
    if (!isMockApi) return apiRequest<ManagedUser[]>("/admin/users");
    await mockDelay(40);
    return mockUsers;
  },

  async integrationSummary(): Promise<IntegrationSummary> {
    if (!isMockApi) return apiRequest<IntegrationSummary>("/admin/integrations");
    await mockDelay(40);
    return {
      telegram: {
        configured: false,
        linkedAccounts: mockUsers.filter((user) => user.telegramLinked).length,
      },
      calendar: { googleConfigured: false, microsoftConfigured: false },
      mcp: {
        enabled: true,
        transport: "stdio",
        hermesServiceConfigured: false,
        actorMode: "disabled",
      },
      googleSheets: {
        source: "google-sheet-sita",
        configured: true,
        automaticSync: false,
        spreadsheetId: "demo-sheet",
        status: "ready",
        lastSuccessAt: new Date().toISOString(),
        counts: {
          lecturers: { sourceRows: 20, created: 0, updated: 0, unchanged: 20, deactivated: 0 },
          rooms: { sourceRows: 5, created: 0, updated: 0, unchanged: 5, deactivated: 0 },
        },
      },
    };
  },

  async syncGoogleSheets(): Promise<SheetSyncResult> {
    if (!isMockApi) {
      return apiRequest<SheetSyncResult>("/admin/data-source/google-sheets/sync", {
        method: "POST",
        timeoutMs: 30_000,
      });
    }
    await mockDelay(80);
    return {
      source: "google-sheet-sita",
      spreadsheetId: "demo-sheet",
      mode: "applied",
      fetchedAt: new Date().toISOString(),
      contentHash: "demo",
      counts: {
        lecturers: { sourceRows: 20, created: 0, updated: 0, unchanged: 20, deactivated: 0 },
        rooms: { sourceRows: 5, created: 0, updated: 0, unchanged: 5, deactivated: 0 },
      },
      errors: [],
    };
  },
};
