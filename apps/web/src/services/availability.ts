import { isMockApi } from "../config/product";
import { mockAvailability } from "../mocks/fixtures";
import type { AvailabilityInterval } from "../types/domain";
import { readStorage, writeStorage } from "../utils/storage";
import { apiRequest, mockDelay } from "./client";

const AVAILABILITY_KEY = "sijadwal.mock-availability";

function mockIntervals(): AvailabilityInterval[] {
  return readStorage<AvailabilityInterval[]>(AVAILABILITY_KEY, mockAvailability);
}

export const availabilityService = {
  async getMine(weekStart: string): Promise<AvailabilityInterval[]> {
    if (!isMockApi) {
      return apiRequest<AvailabilityInterval[]>(
        `/availability/me?week=${encodeURIComponent(weekStart)}`,
      );
    }
    await mockDelay();
    const weekEnd = new Date(`${weekStart}T00:00:00+07:00`);
    weekEnd.setDate(weekEnd.getDate() + 7);
    return mockIntervals().filter((interval) => {
      const start = new Date(interval.start);
      return start >= new Date(`${weekStart}T00:00:00+07:00`) && start < weekEnd;
    });
  },

  async saveMine(
    intervals: AvailabilityInterval[],
  ): Promise<{ saved: number; audited: true; mock: boolean }> {
    if (!isMockApi) {
      return apiRequest<{ saved: number; audited: true; mock: boolean }>(
        "/availability/me",
        { method: "PUT", body: JSON.stringify({ intervals, confirmed: true }) },
      );
    }
    await mockDelay(180);
    const locked = mockIntervals().filter(
      (interval) =>
        interval.kind === "busy" || interval.kind === "confirmed_booking",
    );
    writeStorage(AVAILABILITY_KEY, [...locked, ...intervals]);
    return { saved: intervals.length, audited: true, mock: true };
  },
};
