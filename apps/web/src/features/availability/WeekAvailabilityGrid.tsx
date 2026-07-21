import { CalendarX2, LockKeyhole } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { AvailabilityInterval, AvailabilityKind } from "../../types/domain";
import {
  addDaysToDateOnly,
  addMinutesToTime,
  formatShortDate,
  isHalfOpenOverlap,
  toJakartaIso,
} from "../../utils/date";

export type AvailabilityCellState =
  | "empty"
  | "selected"
  | "busy"
  | "override_available"
  | "confirmed_booking";

export interface AvailabilityCell {
  key: string;
  date: string;
  time: string;
  endTime: string;
  state: AvailabilityCellState;
  label?: string;
}

interface WeekAvailabilityGridProps {
  weekStart: string;
  intervals: AvailabilityInterval[];
  selected: ReadonlySet<string>;
  overrides: ReadonlySet<string>;
  onCellAction: (cell: AvailabilityCell) => void;
  onDragCell: (cell: AvailabilityCell, mode: "select" | "remove") => void;
}

const dayFormatter = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  weekday: "short",
});

function timeSlots(): string[] {
  const slots: string[] = [];
  let time = "07:00";
  while (time < "18:00") {
    slots.push(time);
    time = addMinutesToTime(time, 30);
  }
  return slots;
}

function intervalForCell(
  intervals: AvailabilityInterval[],
  date: string,
  time: string,
  endTime: string,
  kind: AvailabilityKind,
): AvailabilityInterval | undefined {
  const start = toJakartaIso(date, time);
  const end = toJakartaIso(date, endTime);
  return intervals.find(
    (interval) =>
      interval.kind === kind &&
      isHalfOpenOverlap(start, end, interval.start, interval.end),
  );
}

export function WeekAvailabilityGrid({
  weekStart,
  intervals,
  selected,
  overrides,
  onCellAction,
  onDragCell,
}: WeekAvailabilityGridProps) {
  const [dragMode, setDragMode] = useState<"select" | "remove" | null>(null);
  const days = useMemo(
    () => Array.from({ length: 5 }, (_, index) => addDaysToDateOnly(weekStart, index)),
    [weekStart],
  );
  const slots = useMemo(timeSlots, []);

  useEffect(() => {
    const stopDragging = () => setDragMode(null);
    window.addEventListener("pointerup", stopDragging);
    return () => window.removeEventListener("pointerup", stopDragging);
  }, []);

  const getCell = (date: string, time: string): AvailabilityCell => {
    const endTime = addMinutesToTime(time, 30);
    const key = `${date}|${time}`;
    const confirmed = intervalForCell(
      intervals,
      date,
      time,
      endTime,
      "confirmed_booking",
    );
    if (confirmed) {
      return {
        key,
        date,
        time,
        endTime,
        state: "confirmed_booking",
        label: confirmed.label,
      };
    }
    if (overrides.has(key)) {
      return { key, date, time, endTime, state: "override_available" };
    }
    const busy = intervalForCell(intervals, date, time, endTime, "busy");
    if (busy) {
      return { key, date, time, endTime, state: "busy", label: busy.label };
    }
    if (selected.has(key)) {
      return { key, date, time, endTime, state: "selected" };
    }
    return { key, date, time, endTime, state: "empty" };
  };

  const cellClasses: Record<AvailabilityCellState, string> = {
    empty: "bg-white hover:bg-red-50/70 hover:shadow-[inset_0_0_0_1px_rgba(215,25,32,.24)]",
    selected: "bg-emerald-600 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,.15)] hover:bg-emerald-700",
    busy: "cursor-not-allowed bg-amber-100 text-amber-900 bg-[repeating-linear-gradient(135deg,transparent,transparent_5px,rgba(180,83,9,0.10)_5px,rgba(180,83,9,0.10)_10px)]",
    override_available: "bg-blue-600 text-white shadow-[inset_0_0_0_2px_rgba(147,197,253,.75)]",
    confirmed_booking: "cursor-not-allowed bg-[#0b1835] text-white",
  };

  const stateLabels: Record<AvailabilityCellState, string> = {
    empty: "belum dipilih",
    selected: "tersedia",
    busy: "sibuk dari kalender; aktifkan override melalui konfirmasi",
    override_available: "override tersedia",
    confirmed_booking: "booking SIJADWAL terkonfirmasi dan terkunci",
  };

  return (
    <div className="nav-scrollbar overflow-x-auto rounded-[1.35rem] border border-slate-200 shadow-[0_12px_35px_rgba(15,23,42,.06)]" tabIndex={0} aria-label="Kalender ketersediaan mingguan; geser horizontal pada layar kecil">
      <table className="w-full min-w-[760px] table-fixed border-collapse select-none" aria-describedby="availability-instructions">
        <thead className="sticky top-0 z-10 bg-[#0b1835]">
          <tr>
            <th scope="col" className="w-20 border-b border-r border-white/10 px-3 py-4 text-left text-[11px] font-extrabold uppercase tracking-[0.12em] text-red-300">WIB</th>
            {days.map((day) => (
              <th key={day} scope="col" className="border-b border-r border-white/10 px-3 py-4 text-center last:border-r-0">
                <span className="block text-[11px] font-extrabold uppercase tracking-[0.1em] text-slate-400">{dayFormatter.format(new Date(`${day}T00:00:00+07:00`))}</span>
                <span className="mt-1 block text-sm font-black text-white">{formatShortDate(day)}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {slots.map((time) => (
            <tr key={time}>
              <th scope="row" className="border-b border-r border-slate-200 bg-slate-50/90 px-3 text-left align-middle text-[11px] font-extrabold text-slate-500">{time}</th>
              {days.map((day) => {
                const cell = getCell(day, time);
                const canDrag = cell.state === "empty" || cell.state === "selected";
                const title = `${dayFormatter.format(new Date(`${day}T00:00:00+07:00`))}, ${formatShortDate(day)}, ${time}–${cell.endTime} WIB: ${stateLabels[cell.state]}`;
                return (
                  <td key={cell.key} className="h-10 border-b border-r border-slate-200 p-0 last:border-r-0">
                    <button
                      type="button"
                      className={`flex h-10 w-full touch-none items-center justify-center text-[10px] font-extrabold transition duration-150 ${cellClasses[cell.state]}`}
                      aria-label={title}
                      aria-pressed={cell.state === "selected" || cell.state === "override_available"}
                      title={title}
                      onClick={(event) => {
                        if (!canDrag || event.detail === 0) onCellAction(cell);
                      }}
                      onPointerDown={(event) => {
                        if (!canDrag) return;
                        event.preventDefault();
                        const mode = cell.state === "selected" ? "remove" : "select";
                        setDragMode(mode);
                        onDragCell(cell, mode);
                      }}
                      onPointerEnter={() => {
                        if (dragMode && canDrag) onDragCell(cell, dragMode);
                      }}
                    >
                      {cell.state === "confirmed_booking" && <LockKeyhole size={12} aria-hidden="true" />}
                      {cell.state === "busy" && <CalendarX2 size={12} aria-hidden="true" />}
                      {cell.state === "override_available" && "OVR"}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AvailabilityLegend() {
  const items = [
    ["bg-emerald-600", "Tersedia"],
    ["bg-amber-100 ring-1 ring-amber-300", "Sibuk dari kalender"],
    ["bg-blue-600", "Override tersedia"],
    ["bg-slate-800", "Booking terkonfirmasi"],
    ["bg-white ring-1 ring-slate-300", "Belum dipilih"],
  ];
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-2" aria-label="Legenda kalender ketersediaan">
      {items.map(([className, label]) => (
        <li key={label} className="flex items-center gap-2 text-xs font-semibold text-slate-600">
          <span className={`h-3.5 w-3.5 rounded ${className}`} aria-hidden="true" /> {label}
        </li>
      ))}
    </ul>
  );
}
