import { isMockApi } from "../config/product";
import type {
  AvailabilityInterval,
  AvailabilitySaveInput,
} from "../types/domain";
import {
  addDaysToDateOnly,
  jakartaDateOnly,
  toJakartaIso,
} from "../utils/date";
import { readStorage, writeStorage } from "../utils/storage";
import { apiRequest, mockDelay } from "./client";

const AVAILABILITY_KEY = "sijadwal.mock-availability-v2";

function intervalsInWeek(
  intervals: AvailabilityInterval[],
  weekStart: string,
): AvailabilityInterval[] {
  const weekEnd = addDaysToDateOnly(weekStart, 7);
  return intervals.filter((interval) => {
    const date = jakartaDateOnly(interval.start);
    return date >= weekStart && date < weekEnd;
  });
}

function mockIntervals(): AvailabilityInterval[] {
  return readStorage<AvailabilityInterval[]>(AVAILABILITY_KEY, []);
}

function seedWeek(weekStart: string): AvailabilityInterval[] {
  const monday = weekStart;
  const tuesday = addDaysToDateOnly(weekStart, 1);
  const wednesday = addDaysToDateOnly(weekStart, 2);
  const thursday = addDaysToDateOnly(weekStart, 3);
  const friday = addDaysToDateOnly(weekStart, 4);
  return [
    {
      id: `${weekStart}-available`,
      start: toJakartaIso(monday, "08:00"),
      end: toJakartaIso(monday, "10:00"),
      kind: "available",
      source: "form",
      updatedAt: toJakartaIso(monday, "06:30"),
    },
    {
      id: `${weekStart}-busy-1`,
      start: toJakartaIso(tuesday, "09:00"),
      end: toJakartaIso(tuesday, "10:30"),
      kind: "busy",
      source: "calendar",
      label: "Sibuk dari kalender",
    },
    {
      id: `${weekStart}-booking`,
      start: toJakartaIso(wednesday, "13:00"),
      end: toJakartaIso(wednesday, "14:30"),
      kind: "confirmed_booking",
      source: "sijadwal",
      label: "Booking terkonfirmasi",
    },
    {
      id: `${weekStart}-override`,
      start: toJakartaIso(thursday, "10:00"),
      end: toJakartaIso(thursday, "11:00"),
      kind: "override_available",
      source: "form",
      updatedAt: toJakartaIso(monday, "07:00"),
    },
    {
      id: `${weekStart}-busy-2`,
      start: toJakartaIso(friday, "14:00"),
      end: toJakartaIso(friday, "16:00"),
      kind: "busy",
      source: "calendar",
      label: "Sibuk dari kalender",
    },
  ];
}

export const availabilityService = {
  async getMine(weekStart: string): Promise<AvailabilityInterval[]> {
    if (!isMockApi) {
      return apiRequest<AvailabilityInterval[]>(
        `/availability/me?week=${encodeURIComponent(weekStart)}`,
      );
    }
    await mockDelay();
    const all = mockIntervals();
    const existing = intervalsInWeek(all, weekStart);
    if (existing.length > 0) return existing;
    const seeded = seedWeek(weekStart);
    writeStorage(AVAILABILITY_KEY, [...all, ...seeded]);
    return seeded;
  },

  async saveMine(
    input: AvailabilitySaveInput,
  ): Promise<{ saved: number; audited: boolean; mock: boolean }> {
    if (!isMockApi) {
      return apiRequest<{ saved: number; audited: boolean; mock: boolean }>(
        "/availability/me",
        { method: "PUT", body: JSON.stringify(input) },
      );
    }
    await mockDelay(180);
    const all = mockIntervals();
    const weekEnd = addDaysToDateOnly(input.weekStart, 7);
    const preserved = all.filter((interval) => {
      const date = jakartaDateOnly(interval.start);
      const insideWeek = date >= input.weekStart && date < weekEnd;
      if (!insideWeek) return true;
      return interval.kind === "busy" || interval.kind === "confirmed_booking";
    });
    const updatedAt = new Date().toISOString();
    const editable: AvailabilityInterval[] = input.intervals.map(
      (interval, index) => ({
        ...interval,
        id: `${input.weekStart}-form-${index}`,
        updatedAt,
      }),
    );
    writeStorage(AVAILABILITY_KEY, [...preserved, ...editable]);
    return { saved: editable.length, audited: false, mock: true };
  },
};
