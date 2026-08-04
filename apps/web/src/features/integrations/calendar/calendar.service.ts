import { mockUsers } from "../../../mocks/fixtures";
import { apiRequest, mockDelay } from "../../../shared/api/client";
import { calendarPaths, isMockApi } from "../../../shared/config/product";
import { readStorage, writeStorage } from "../../../shared/lib/storage";
import type {
  CalendarConnection,
  CalendarProvider,
} from "../../../shared/types/domain";

export const CALENDAR_CONNECTIONS_STORAGE_KEY =
  "sita.demo-calendar-connections-v1";

const seededConnections: Record<string, Omit<CalendarConnection, "lecturerId">> = {
  "demo-lecturer": { provider: null, status: "not_connected" },
  "lecturer-02": {
    provider: "microsoft",
    status: "connected",
    connectedAt: "2026-08-01T09:00:00+07:00",
    lastSyncedAt: "2026-08-04T08:45:00+07:00",
  },
  "lecturer-03": {
    provider: "google",
    status: "connected",
    connectedAt: "2026-08-02T09:00:00+07:00",
    lastSyncedAt: "2026-08-04T08:50:00+07:00",
  },
  "lecturer-04": { provider: null, status: "not_connected" },
};

function requirePath(path: string, label: string): string {
  if (!path) {
    throw new Error(
      `${label} belum dikonfigurasi. Isi path integrasi kalender pada apps/web/.env.`,
    );
  }
  return path;
}

function seedCalendarConnections(): CalendarConnection[] {
  return mockUsers
    .filter((user) => user.role === "lecturer")
    .map((user) => ({
      lecturerId: user.id,
      ...(seededConnections[user.id] ?? {
        provider: null,
        status: "not_connected" as const,
      }),
    }));
}

function connectionStore(): CalendarConnection[] {
  const seeded = seedCalendarConnections();
  const stored = readStorage<CalendarConnection[]>(
    CALENDAR_CONNECTIONS_STORAGE_KEY,
    seeded,
  );
  const storedByLecturer = new Map(
    stored.map((connection) => [connection.lecturerId, connection]),
  );
  return seeded.map(
    (connection) => storedByLecturer.get(connection.lecturerId) ?? connection,
  );
}

function authorizationPath(provider: CalendarProvider): string {
  return provider === "google"
    ? calendarPaths.authorizeGoogle
    : calendarPaths.authorizeMicrosoft;
}

export const calendarService = {
  async list(): Promise<CalendarConnection[]> {
    if (isMockApi) {
      await mockDelay(40);
      return connectionStore();
    }
    const path = requirePath(calendarPaths.status, "Status kalender");
    return apiRequest<CalendarConnection[]>(path);
  },

  async getStatus(lecturerId: string): Promise<CalendarConnection> {
    const connections = await this.list();
    return (
      connections.find((connection) => connection.lecturerId === lecturerId) ?? {
        lecturerId,
        provider: null,
        status: "not_connected",
      }
    );
  },

  async connect(
    lecturerId: string,
    provider: CalendarProvider,
  ): Promise<CalendarConnection> {
    if (isMockApi) {
      await mockDelay(120);
      const now = new Date().toISOString();
      const connections = connectionStore().map((connection) =>
        connection.lecturerId === lecturerId
          ? {
              ...connection,
              provider,
              status: "connected" as const,
              connectedAt: connection.connectedAt ?? now,
              lastSyncedAt: now,
            }
          : connection,
      );
      writeStorage(CALENDAR_CONNECTIONS_STORAGE_KEY, connections);
      return (
        connections.find((connection) => connection.lecturerId === lecturerId) ?? {
          lecturerId,
          provider,
          status: "connected",
          connectedAt: now,
          lastSyncedAt: now,
        }
      );
    }

    const path = requirePath(
      authorizationPath(provider),
      `OAuth ${provider === "google" ? "Google" : "Microsoft"} Calendar`,
    );
    const result = await apiRequest<{ authorizationUrl: string }>(path, {
      method: "POST",
    });
    window.location.assign(result.authorizationUrl);
    return {
      lecturerId,
      provider,
      status: "not_connected",
    };
  },

  async revoke(lecturerId: string): Promise<CalendarConnection> {
    if (isMockApi) {
      await mockDelay(80);
      const disconnected: CalendarConnection = {
        lecturerId,
        provider: null,
        status: "not_connected",
      };
      const connections = connectionStore().map((connection) =>
        connection.lecturerId === lecturerId ? disconnected : connection,
      );
      writeStorage(CALENDAR_CONNECTIONS_STORAGE_KEY, connections);
      return disconnected;
    }
    const path = requirePath(calendarPaths.revoke, "Pencabutan kalender");
    await apiRequest<void>(path, { method: "DELETE" });
    return { lecturerId, provider: null, status: "not_connected" };
  },
};
