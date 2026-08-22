import { mockAccounts, mockUsers } from "../../mocks/fixtures";
import type {
  AcademicEvent,
  EventCreateInput,
  EventParticipant,
  ParticipantResponse,
  Room,
  User,
} from "../../shared/types/domain";
import { apiRequest, mockDelay } from "../../shared/api/client";
import { isMockApi } from "../../shared/config/product";
import { readStorage, writeStorage } from "../../shared/lib/storage";

export const EVENTS_STORAGE_KEY = "sijadwal.demo-events-v1";

const lecturer = mockAccounts[0];
const lecturer02 = mockUsers[1];
const lecturer03 = mockUsers[2];
const lecturer04 = mockUsers[3];

const seededEvents: AcademicEvent[] = [
  {
    id: "event-001",
    title: "Sinkronisasi Proyek SiTa",
    agenda: "Menyepakati progres frontend, integrasi Telegram, dan pembagian pekerjaan minggu ini.",
    date: "2026-08-04",
    startTime: "09:00",
    endTime: "10:00",
    location: "Ruang Rapat Fakultas Informatika",
    timezone: "Asia/Jakarta",
    createdBy: lecturer,
    participants: [
      {
        id: lecturer02.id,
        name: lecturer02.name,
        email: lecturer02.email,
        response: "accepted",
        respondedAt: "2026-07-31T09:15:00+07:00",
      },
      {
        id: lecturer03.id,
        name: lecturer03.name,
        email: lecturer03.email,
        response: "pending",
      },
    ],
    status: "collecting_responses",
    createdAt: "2026-07-31T08:00:00+07:00",
    updatedAt: "2026-07-31T09:15:00+07:00",
  },
  {
    id: "event-002",
    title: "Review Kesiapan Sidang",
    agenda: "Memeriksa daftar mahasiswa, kelengkapan ruang, dan kesiapan jadwal sidang periode Agustus.",
    date: "2026-08-06",
    startTime: "13:00",
    endTime: "14:30",
    location: "Online melalui Microsoft Teams",
    timezone: "Asia/Jakarta",
    createdBy: lecturer02,
    participants: [
      {
        id: lecturer.id,
        name: lecturer.name,
        email: lecturer.email,
        response: "pending",
      },
      {
        id: lecturer04.id,
        name: lecturer04.name,
        email: lecturer04.email,
        response: "accepted",
      },
    ],
    status: "collecting_responses",
    createdAt: "2026-07-30T10:00:00+07:00",
    updatedAt: "2026-07-30T10:00:00+07:00",
  },
  {
    id: "event-003",
    title: "Diskusi Evaluasi Semester",
    agenda: "Membahas hasil evaluasi semester dan tindak lanjut perbaikan proses akademik.",
    date: "2026-08-08",
    startTime: "10:00",
    endTime: "11:00",
    location: "Gedung Panambulai, Lantai 2",
    timezone: "Asia/Jakarta",
    createdBy: lecturer03,
    participants: [
      {
        id: lecturer.id,
        name: lecturer.name,
        email: lecturer.email,
        response: "accepted",
        respondedAt: "2026-07-30T14:00:00+07:00",
      },
      {
        id: lecturer04.id,
        name: lecturer04.name,
        email: lecturer04.email,
        response: "accepted",
        respondedAt: "2026-07-30T14:10:00+07:00",
      },
    ],
    status: "confirmed",
    createdAt: "2026-07-29T12:00:00+07:00",
    updatedAt: "2026-07-30T14:10:00+07:00",
  },
];

function eventStore(): AcademicEvent[] {
  const events = readStorage<AcademicEvent[]>(EVENTS_STORAGE_KEY, seededEvents);
  let migrated = false;
  const brandedEvents = events.map((event) => {
    if (
      event.id === "event-001" &&
      event.title === "Sinkronisasi Proyek SIJADWAL"
    ) {
      migrated = true;
      return { ...event, title: "Sinkronisasi Proyek SiTa" };
    }
    return event;
  });
  if (migrated) writeStorage(EVENTS_STORAGE_KEY, brandedEvents);
  return brandedEvents;
}

function statusFrom(participants: EventParticipant[]): AcademicEvent["status"] {
  if (participants.some((item) => item.response === "declined")) {
    return "needs_attention";
  }
  if (
    participants.length > 0 &&
    participants.every((item) => item.response === "accepted")
  ) {
    return "confirmed";
  }
  return "collecting_responses";
}

function persist(events: AcademicEvent[]): AcademicEvent[] {
  writeStorage(EVENTS_STORAGE_KEY, events);
  return events;
}

function newId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export const roomsService = {
  async list(): Promise<Room[]> {
    if (!isMockApi) return apiRequest<Room[]>("/rooms");
    await mockDelay(30);
    return ["TULT 0501", "TULT 0502", "TULT 0503", "TULT 0504", "TULT 0505"].map(
      (code) => ({ id: `room-${code.toLowerCase().replaceAll(" ", "-")}`, code, name: code }),
    );
  },
};

export const eventsService = {
  async listAll(): Promise<AcademicEvent[]> {
    if (!isMockApi) return apiRequest<AcademicEvent[]>("/meetings");
    await mockDelay();
    return eventStore();
  },

  async listForUser(user: User): Promise<AcademicEvent[]> {
    if (!isMockApi) return apiRequest<AcademicEvent[]>("/meetings");
    await mockDelay();
    return eventStore().filter(
      (event) =>
        event.createdBy.id === user.id ||
        event.participants.some((item) => item.email === user.email),
    );
  },

  async get(id: string): Promise<AcademicEvent> {
    if (!isMockApi) return apiRequest<AcademicEvent>(`/meetings/${id}`);
    await mockDelay(60);
    const event = eventStore().find((item) => item.id === id);
    if (!event) throw new Error("Event tidak ditemukan.");
    return event;
  },

  async create(input: EventCreateInput, createdBy: User): Promise<AcademicEvent> {
    if (!isMockApi) {
      return apiRequest<AcademicEvent>("/meetings", {
        method: "POST",
        body: JSON.stringify({
          title: input.title,
          agenda: input.agenda,
          date: input.date,
          startTime: input.startTime,
          endTime: input.endTime,
          location: input.location,
          participantEmails: input.participants.map((item) => item.email),
        }),
      });
    }
    await mockDelay(160);
    const now = new Date().toISOString();
    const participants: EventParticipant[] = input.participants.map(
      (item) => ({ ...item, id: newId("participant"), response: "pending" }),
    );
    const event: AcademicEvent = {
      id: newId("event"),
      ...input,
      participants,
      timezone: "Asia/Jakarta",
      createdBy,
      status: statusFrom(participants),
      createdAt: now,
      updatedAt: now,
    };
    persist([event, ...eventStore()]);
    return event;
  },

  async respond(
    eventId: string,
    participantEmail: string,
    response: Exclude<ParticipantResponse, "pending">,
  ): Promise<AcademicEvent> {
    if (!isMockApi) {
      return apiRequest<AcademicEvent>(`/meetings/${eventId}/responses/me`, {
        method: "POST",
        body: JSON.stringify({ response }),
      });
    }
    await mockDelay(120);
    let updated: AcademicEvent | undefined;
    const events = eventStore().map((event) => {
      if (event.id !== eventId) return event;
      const respondedAt = new Date().toISOString();
      const participants = event.participants.map((participant) =>
        participant.email === participantEmail
          ? { ...participant, response, respondedAt }
          : participant,
      );
      updated = {
        ...event,
        participants,
        status: statusFrom(participants),
        updatedAt: respondedAt,
      };
      return updated;
    });
    if (!updated) throw new Error("Event tidak ditemukan.");
    persist(events);
    return updated;
  },

  async simulateParticipantAccept(
    eventId: string,
    participantId: string,
  ): Promise<AcademicEvent> {
    if (!isMockApi) {
      throw new Error("Simulasi respons hanya tersedia pada mode demo browser.");
    }
    const event = await this.get(eventId);
    const participant = event.participants.find((item) => item.id === participantId);
    if (!participant) throw new Error("Peserta tidak ditemukan.");
    return this.respond(eventId, participant.email, "accepted");
  },
};
