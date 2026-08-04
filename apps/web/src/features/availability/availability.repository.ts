import { mockUsers } from "../../mocks/fixtures";
import { mockDelay } from "../../shared/api/client";
import type { LecturerAvailability } from "../../shared/types/domain";
import { readStorage, writeStorage } from "../../shared/lib/storage";

export const AVAILABILITY_STORAGE_KEY = "sita.demo-availability-v2";

const seededHours: Record<string, Record<number, number[]>> = {
  "demo-lecturer": { 1: [8, 9, 10, 11], 2: [10, 11, 13, 14], 3: [8, 9], 4: [13, 14], 5: [8, 9, 10, 11] },
  "lecturer-02": { 1: [8, 9], 2: [10, 11], 3: [8, 9, 10, 11], 4: [13, 14], 5: [8, 9] },
  "lecturer-03": { 1: [10, 11], 2: [10, 11, 13, 14], 3: [8, 9], 4: [13, 14, 15, 16], 5: [8, 9] },
  "lecturer-04": { 1: [8, 9, 10, 11], 2: [13, 14], 3: [8, 9], 4: [10, 11, 13, 14], 5: [8, 9, 10, 11] },
};

function recurringSlotsFor(lecturerId: string): string[] {
  return Object.entries(seededHours[lecturerId] ?? {}).flatMap(([day, hours]) =>
    hours.map((hour) => `${day}-${String(hour).padStart(2, "0")}`),
  );
}

function toMinutes(value: string): number {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

export function availabilitySlotId(date: string, startTime: string, endTime: string): string {
  return `${date}_${startTime}_${endTime}`;
}

export function isLecturerAvailable(
  row: LecturerAvailability,
  date: string,
  startTime: string,
  endTime: string,
): boolean {
  const slotId = availabilitySlotId(date, startTime, endTime);
  if (Object.prototype.hasOwnProperty.call(row.slotOverrides, slotId)) {
    return row.slotOverrides[slotId];
  }

  const weekday = new Date(`${date}T12:00:00`).getDay();
  const start = toMinutes(startTime);
  const end = toMinutes(endTime);
  if (weekday === 0 || weekday === 6 || end <= start) return false;

  for (let cursor = Math.floor(start / 60) * 60; cursor < end; cursor += 60) {
    const hour = String(Math.floor(cursor / 60)).padStart(2, "0");
    if (!row.recurringAvailableSlots.includes(`${weekday}-${hour}`)) return false;
  }
  return true;
}

function seedRows(): LecturerAvailability[] {
  return mockUsers
    .filter((user) => user.role === "lecturer")
    .map((user) => ({
      lecturerId: user.id,
      lecturerName: user.name,
      lecturerEmail: user.email,
      lecturerCode: (user.lecturerCode ?? "---").slice(0, 3).toUpperCase(),
      recurringAvailableSlots: recurringSlotsFor(user.id),
      slotOverrides: {},
      updatedAt: "2026-08-04T09:00:00+07:00",
    }));
}

function availabilityStore(): LecturerAvailability[] {
  const stored = readStorage<LecturerAvailability[]>(AVAILABILITY_STORAGE_KEY, seedRows());
  const storedById = new Map(stored.map((row) => [row.lecturerId, row]));
  return seedRows().map((seeded) => {
    const storedRow = storedById.get(seeded.lecturerId);
    if (!storedRow) return seeded;
    return {
      ...seeded,
      recurringAvailableSlots:
        storedRow.recurringAvailableSlots ?? seeded.recurringAvailableSlots,
      slotOverrides: storedRow.slotOverrides ?? {},
      updatedAt: storedRow.updatedAt ?? seeded.updatedAt,
    };
  });
}

export const availabilityService = {
  async list(): Promise<LecturerAvailability[]> {
    await mockDelay();
    return availabilityStore();
  },

  async toggle(
    lecturerId: string,
    date: string,
    startTime: string,
    endTime: string,
  ): Promise<LecturerAvailability[]> {
    await mockDelay(80);
    const rows = availabilityStore().map((row) => {
      if (row.lecturerId !== lecturerId) return row;
      const slotId = availabilitySlotId(date, startTime, endTime);
      const currentlyAvailable = isLecturerAvailable(row, date, startTime, endTime);
      return {
        ...row,
        slotOverrides: { ...row.slotOverrides, [slotId]: !currentlyAvailable },
        updatedAt: new Date().toISOString(),
      };
    });
    writeStorage(AVAILABILITY_STORAGE_KEY, rows);
    return rows;
  },
};
