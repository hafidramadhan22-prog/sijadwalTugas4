import {
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Link2,
  Search,
  Users,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Badge, Card, TextInput } from "../../shared/components/ui";
import type {
  CalendarConnection,
  LecturerAvailability,
} from "../../shared/types/domain";
import { isLecturerAvailable } from "./availability.repository";

interface AvailabilityBoardProps {
  rows: LecturerAvailability[];
  calendarConnections?: CalendarConnection[];
  editableLecturerId?: string;
  onToggle?: (
    lecturerId: string,
    date: string,
    startTime: string,
    endTime: string,
  ) => void;
}

interface DateColumn {
  id: string;
  dayLabel: string;
  dateLabel: string;
}

interface TimeSlot {
  id: string;
  startTime: string;
  endTime: string;
  label: string;
}

const DAY_MS = 86_400_000;
const MAX_RANGE_DAYS = 14;

function localIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(date: string, amount: number): string {
  const value = new Date(`${date}T12:00:00`);
  value.setDate(value.getDate() + amount);
  return localIsoDate(value);
}

function longDateLabel(date: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(`${date}T12:00:00`));
}

function rangeLabel(startDate: string, endDate: string): string {
  if (startDate === endDate) return longDateLabel(startDate);
  return `${longDateLabel(startDate)} – ${longDateLabel(endDate)}`;
}

function calendarCells(month: Date): Date[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1, 12);
  const cursor = new Date(first);
  cursor.setDate(first.getDate() - first.getDay());
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(cursor);
    date.setDate(cursor.getDate() + index);
    return date;
  });
}

function CalendarPopover({
  startDate,
  endDate,
  onChange,
  onClose,
}: {
  startDate: string;
  endDate: string;
  onChange: (start: string, end: string) => void;
  onClose: () => void;
}) {
  const [visibleMonth, setVisibleMonth] = useState(
    () => new Date(`${startDate}T12:00:00`),
  );
  const [pendingStart, setPendingStart] = useState<string | null>(null);
  const [error, setError] = useState("");
  const days = calendarCells(visibleMonth);
  const today = localIsoDate(new Date());

  const selectDate = (date: string) => {
    if (!pendingStart) {
      setPendingStart(date);
      onChange(date, date);
      setError("");
      return;
    }

    const start = date < pendingStart ? date : pendingStart;
    const end = date < pendingStart ? pendingStart : date;
    const difference = Math.round(
      (new Date(`${end}T12:00:00`).getTime() - new Date(`${start}T12:00:00`).getTime()) / DAY_MS,
    );
    if (difference >= MAX_RANGE_DAYS) {
      setError(`Pilih rentang maksimal ${MAX_RANGE_DAYS} hari.`);
      return;
    }
    onChange(start, end);
    onClose();
  };

  return (
    <div className="absolute right-0 top-full z-30 mt-3 w-[min(92vw,360px)] rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl shadow-slate-900/20" role="dialog" aria-label="Pilih rentang tanggal availability">
      <div className="flex items-center justify-between gap-2">
        <button type="button" className="icon-button" aria-label="Bulan sebelumnya" onClick={() => setVisibleMonth((current) => new Date(current.getFullYear(), current.getMonth() - 1, 1, 12))}><ChevronLeft size={18} aria-hidden="true" /></button>
        <p className="text-sm font-black capitalize text-slate-950">{new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(visibleMonth)}</p>
        <div className="flex items-center gap-1">
          <button type="button" className="icon-button" aria-label="Bulan berikutnya" onClick={() => setVisibleMonth((current) => new Date(current.getFullYear(), current.getMonth() + 1, 1, 12))}><ChevronRight size={18} aria-hidden="true" /></button>
          <button type="button" className="icon-button" aria-label="Tutup kalender" onClick={onClose}><X size={17} aria-hidden="true" /></button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-7 text-center text-[11px] font-bold uppercase text-slate-400" aria-hidden="true">
        {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map((day) => <span key={day} className="py-1">{day}</span>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {days.map((day) => {
          const iso = localIsoDate(day);
          const outsideMonth = day.getMonth() !== visibleMonth.getMonth();
          const endpoint = iso === startDate || iso === endDate;
          const inRange = iso >= startDate && iso <= endDate;
          const ariaLabel = new Intl.DateTimeFormat("id-ID", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
          }).format(day);
          return (
            <button
              key={iso}
              type="button"
              aria-label={`Pilih ${ariaLabel}`}
              aria-pressed={inRange}
              onClick={() => selectDate(iso)}
              className={`relative grid aspect-square place-items-center rounded-lg text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${endpoint ? "bg-primary text-white shadow-sm" : inRange ? "bg-red-50 text-red-800" : outsideMonth ? "text-slate-300 hover:bg-slate-50" : "text-slate-700 hover:bg-slate-100"} ${iso === today && !endpoint ? "ring-1 ring-inset ring-primary" : ""}`}
            >
              {day.getDate()}
            </button>
          );
        })}
      </div>
      <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
        <p className="text-[11px] leading-4 text-slate-500">{pendingStart ? "Pilih tanggal akhir, atau gunakan satu hari." : "Pilih tanggal mulai."}</p>
        {pendingStart && <button type="button" className="shrink-0 text-xs font-bold text-primary hover:underline" onClick={onClose}>Gunakan satu hari</button>}
      </div>
      {error && <p className="mt-2 text-xs font-bold text-red-700" role="alert">{error}</p>}
    </div>
  );
}

function toMinutes(value: string): number {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

function toTime(value: number): string {
  return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
}

function makeDateColumns(startDate: string, endDate: string): DateColumn[] {
  if (!startDate || !endDate) return [];
  const start = new Date(`${startDate}T12:00:00`);
  const end = new Date(`${endDate}T12:00:00`);
  if (end < start || (end.getTime() - start.getTime()) / DAY_MS >= MAX_RANGE_DAYS) return [];

  const dates: DateColumn[] = [];
  for (const cursor = new Date(start); cursor <= end; cursor.setDate(cursor.getDate() + 1)) {
    dates.push({
      id: localIsoDate(cursor),
      dayLabel: new Intl.DateTimeFormat("id-ID", { weekday: "long" }).format(cursor),
      dateLabel: new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
      }).format(cursor),
    });
  }
  return dates;
}

function makeTimeSlots(startTime: string, endTime: string, duration: number): TimeSlot[] {
  const start = toMinutes(startTime);
  const end = toMinutes(endTime);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return [];

  const slots: TimeSlot[] = [];
  for (let cursor = start; cursor + duration <= end; cursor += duration) {
    const slotStart = toTime(cursor);
    const slotEnd = toTime(cursor + duration);
    slots.push({
      id: `${slotStart}-${slotEnd}`,
      startTime: slotStart,
      endTime: slotEnd,
      label: `${slotStart}–${slotEnd}`,
    });
  }
  return slots;
}

function heatClass(available: number, total: number): string {
  if (available === 0 || total === 0) return "border-slate-200 bg-slate-50 text-slate-400";
  const ratio = available / total;
  if (ratio === 1) return "border-red-700 bg-red-700 text-white shadow-md shadow-red-200";
  if (ratio >= 0.75) return "border-red-400 bg-red-400 text-white";
  if (ratio >= 0.5) return "border-red-200 bg-red-200 text-red-950";
  return "border-red-100 bg-red-50 text-red-800";
}

function providerName(connection?: CalendarConnection): string {
  if (connection?.status !== "connected" || !connection.provider) {
    return "Kalender belum terhubung";
  }
  return connection.provider === "google"
    ? "Google Calendar · demo"
    : "Microsoft Calendar · demo";
}

export function AvailabilityBoard({
  rows,
  calendarConnections = [],
  editableLecturerId,
  onToggle,
}: AvailabilityBoardProps) {
  const today = localIsoDate(new Date());
  const [selectedLecturerId, setSelectedLecturerId] = useState<string>("all");
  const [comparisonIds, setComparisonIds] = useState<string[]>(() => rows.map((row) => row.lecturerId));
  const [search, setSearch] = useState("");
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(() => addDays(today, 4));
  const [startTime, setStartTime] = useState("08:00");
  const [endTime, setEndTime] = useState("17:00");
  const [slotDuration, setSlotDuration] = useState(60);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const datePickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!datePickerOpen) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!datePickerRef.current?.contains(event.target as Node)) setDatePickerOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDatePickerOpen(false);
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [datePickerOpen]);

  const normalizedSearch = search.trim().toLowerCase();
  const filteredRows = rows.filter(
    (row) =>
      !normalizedSearch ||
      row.lecturerName.toLowerCase().includes(normalizedSearch) ||
      (normalizedSearch.length <= 3 && row.lecturerCode.toLowerCase().includes(normalizedSearch)),
  );
  const calendarByLecturer = useMemo(
    () =>
      new Map(
        calendarConnections.map((connection) => [
          connection.lecturerId,
          connection,
        ]),
      ),
    [calendarConnections],
  );
  const selectedLecturer = rows.find((row) => row.lecturerId === selectedLecturerId);
  const selectedCalendar = selectedLecturer
    ? calendarByLecturer.get(selectedLecturer.lecturerId)
    : undefined;
  const activeRows = useMemo(
    () =>
      selectedLecturer
        ? [selectedLecturer]
        : rows.filter((row) => comparisonIds.includes(row.lecturerId)),
    [comparisonIds, rows, selectedLecturer],
  );

  const timeError = toMinutes(endTime) <= toMinutes(startTime)
    ? "Jam selesai harus lebih akhir dari jam mulai."
    : "";

  const dates = useMemo(
    () => makeDateColumns(startDate, endDate),
    [startDate, endDate],
  );
  const timeSlots = useMemo(
    () => makeTimeSlots(startTime, endTime, slotDuration),
    [startTime, endTime, slotDuration],
  );

  const slotCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const date of dates) {
      for (const time of timeSlots) {
        counts.set(
          `${date.id}_${time.id}`,
          activeRows.filter((row) =>
            isLecturerAvailable(row, date.id, time.startTime, time.endTime),
          ).length,
        );
      }
    }
    return counts;
  }, [activeRows, dates, timeSlots]);

  const toggleComparedLecturer = (lecturerId: string) => {
    setComparisonIds((current) =>
      current.includes(lecturerId)
        ? current.filter((id) => id !== lecturerId)
        : [...current, lecturerId],
    );
  };

  return (
    <div className="space-y-5">
      <Card className="overflow-hidden p-0">
        <div className="border-b border-slate-200 p-5 sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.13em] text-primary">Availability dosen</p>
              <h2 className="mt-2 text-xl font-black text-slate-950">Cari dosen atau lihat gabungan</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Gabungkan hanya dosen yang ingin dibandingkan. Warna lebih pekat berarti lebih banyak dosen tersedia.</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div ref={datePickerRef} className="relative">
                <button
                  type="button"
                  aria-label="Pilih rentang tanggal"
                  aria-expanded={datePickerOpen}
                  onClick={() => setDatePickerOpen((current) => !current)}
                  className="inline-flex min-h-11 items-center gap-3 rounded-xl bg-primary px-4 py-2.5 text-left text-white shadow-lg shadow-red-200 transition hover:-translate-y-0.5 hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                >
                  <CalendarDays size={18} aria-hidden="true" />
                  <span>
                    <span className="block text-[10px] font-bold uppercase tracking-[0.1em] text-red-100">Pilih tanggal</span>
                    <span className="mt-0.5 block text-xs font-black">{rangeLabel(startDate, endDate)}</span>
                  </span>
                  <ChevronDown size={16} aria-hidden="true" />
                </button>
                {datePickerOpen && (
                  <CalendarPopover
                    startDate={startDate}
                    endDate={endDate}
                    onChange={(start, end) => {
                      setStartDate(start);
                      setEndDate(end);
                    }}
                    onClose={() => setDatePickerOpen(false)}
                  />
                )}
              </div>
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500"><Users size={15} aria-hidden="true" /> {rows.length} dosen</div>
            </div>
          </div>

          <div className="relative mt-5 max-w-xl">
            <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} aria-hidden="true" />
            <TextInput aria-label="Cari availability dosen" className="input pl-11" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nama atau kode dosen (maks. 3 karakter)" />
          </div>

          <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Pilih tampilan availability dosen">
            <button type="button" role="tab" aria-selected={selectedLecturerId === "all"} onClick={() => setSelectedLecturerId("all")} className={`rounded-full px-4 py-2 text-xs font-bold transition ${selectedLecturerId === "all" ? "bg-slate-950 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>Gabungan</button>
            {filteredRows.map((row) => (
              <button key={row.lecturerId} type="button" role="tab" aria-selected={selectedLecturerId === row.lecturerId} onClick={() => setSelectedLecturerId(row.lecturerId)} className={`rounded-full px-4 py-2 text-xs font-bold transition ${selectedLecturerId === row.lecturerId ? "bg-primary text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>
                {row.lecturerName} · {row.lecturerCode}
              </button>
            ))}
          </div>

          {selectedLecturerId === "all" ? (
            <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-black text-slate-900">Dosen dalam gabungan</p>
                  <p className="mt-1 text-xs text-slate-500">{comparisonIds.length} dosen dipilih</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" className="text-xs font-bold text-primary hover:underline" onClick={() => setComparisonIds(Array.from(new Set([...comparisonIds, ...filteredRows.map((row) => row.lecturerId)])))}>Pilih semua hasil</button>
                  <button type="button" className="text-xs font-bold text-slate-500 hover:text-primary" onClick={() => setComparisonIds([])}>Bersihkan</button>
                </div>
              </div>
              {filteredRows.length === 0 ? (
                <p className="mt-4 rounded-xl border border-dashed border-slate-200 bg-white p-4 text-center text-sm text-slate-500">Dosen tidak ditemukan.</p>
              ) : (
                <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                  {filteredRows.map((row) => (
                    <label key={row.lecturerId} className={`flex cursor-pointer items-start gap-3 rounded-xl border bg-white p-3 transition ${comparisonIds.includes(row.lecturerId) ? "border-primary ring-1 ring-red-100" : "border-slate-200 hover:border-red-200"}`}>
                      <input type="checkbox" aria-label={`Gabungkan ${row.lecturerName}`} checked={comparisonIds.includes(row.lecturerId)} onChange={() => toggleComparedLecturer(row.lecturerId)} className="mt-1 h-4 w-4 accent-red-600" />
                      <span className="min-w-0">
                        <strong className="block truncate text-sm text-slate-900">{row.lecturerName} · {row.lecturerCode}</strong>
                        <span className="mt-1 flex items-center gap-1 truncate text-[11px] text-slate-500"><Link2 size={11} aria-hidden="true" /> {providerName(calendarByLecturer.get(row.lecturerId))}</span>
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          ) : selectedLecturer ? (
            <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <Badge tone={selectedCalendar?.status === "connected" ? "success" : "warning"}><Link2 size={13} aria-hidden="true" /> {providerName(selectedCalendar)}</Badge>
              <span className="text-xs text-slate-500">Pola mingguan dan perubahan tanggal khusus ditampilkan bersama.</span>
            </div>
          ) : null}

          <div className="mt-5 flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-950 text-white"><Clock3 size={17} aria-hidden="true" /></span>
              <div>
                <p className="text-sm font-black text-slate-900">Atur tampilan jam</p>
                <p className="mt-1 text-xs text-slate-500">Slot pada tabel langsung mengikuti jam dan durasi yang dipilih.</p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-3 lg:w-[620px]">
              <label className="text-xs font-bold text-slate-600">
                Jam mulai
                <TextInput aria-label="Jam mulai availability" type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} />
              </label>
              <label className="text-xs font-bold text-slate-600">
                Jam selesai
                <TextInput aria-label="Jam selesai availability" type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} />
              </label>
              <label className="text-xs font-bold text-slate-600">
                Durasi slot
                <select aria-label="Durasi slot availability" className="input" value={slotDuration} onChange={(event) => setSlotDuration(Number(event.target.value))}>
                  <option value={30}>30 menit</option>
                  <option value={60}>1 jam</option>
                  <option value={120}>2 jam</option>
                  <option value={180}>3 jam</option>
                  <option value={240}>4 jam</option>
                  <option value={300}>5 jam</option>
                  <option value={360}>6 jam</option>
                </select>
              </label>
            </div>
          </div>
          {timeError && <p className="mt-3 text-xs font-bold text-red-700" role="alert">{timeError}</p>}
        </div>

        {activeRows.length === 0 ? (
          <div className="p-10 text-center">
            <Users className="mx-auto text-slate-300" aria-hidden="true" />
            <h3 className="mt-3 font-black text-slate-900">Pilih minimal satu dosen</h3>
            <p className="mt-1 text-sm text-slate-500">Centang dosen yang ingin dimasukkan ke tampilan gabungan.</p>
          </div>
        ) : timeError || dates.length === 0 || timeSlots.length === 0 ? (
          <div className="p-10 text-center">
            <Clock3 className="mx-auto text-slate-300" aria-hidden="true" />
            <h3 className="mt-3 font-black text-slate-900">Periksa rentang pencarian</h3>
            <p className="mt-1 text-sm text-slate-500">Tanggal dan jam yang valid diperlukan untuk menampilkan availability.</p>
          </div>
        ) : (
          <div className="overflow-x-auto p-4 sm:p-6">
            <table className="w-full min-w-max border-separate border-spacing-2" aria-label="Grid availability dosen">
              <thead>
                <tr>
                  <th scope="col" className="sticky left-0 z-10 w-28 bg-white px-2 pb-2 text-left text-xs font-bold uppercase tracking-wide text-slate-400">Waktu</th>
                  {dates.map((date) => (
                    <th key={date.id} scope="col" className="min-w-36 px-2 pb-2 text-center">
                      <span className="block text-sm font-black capitalize text-slate-900">{date.dayLabel}</span>
                      <span className="mt-0.5 block text-[11px] font-semibold text-slate-400">{date.dateLabel}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {timeSlots.map((time) => (
                  <tr key={time.id}>
                    <th scope="row" className="sticky left-0 z-10 whitespace-nowrap bg-white px-2 text-left text-xs font-bold text-slate-600">{time.label}</th>
                    {dates.map((date) => {
                      const slotId = `${date.id}_${time.id}`;
                      const count = slotCounts.get(slotId) ?? 0;
                      const available = selectedLecturer ? isLecturerAvailable(selectedLecturer, date.id, time.startTime, time.endTime) : false;
                      const editable = selectedLecturer?.lecturerId === editableLecturerId && Boolean(onToggle);
                      const label = selectedLecturer
                        ? `${selectedLecturer.lecturerName}, ${date.dayLabel} ${date.dateLabel} ${time.label}: ${available ? "tersedia" : "tidak tersedia"}`
                        : `${date.dayLabel} ${date.dateLabel} ${time.label}: ${count} dari ${activeRows.length} dosen tersedia`;
                      const cellClass = selectedLecturer
                        ? available
                          ? "border-primary bg-primary text-white shadow-md shadow-red-100"
                          : "border-slate-200 bg-white text-slate-400"
                        : heatClass(count, activeRows.length);

                      return (
                        <td key={slotId} className="p-0.5 text-center">
                          {editable && selectedLecturer ? (
                            <button type="button" aria-label={label} aria-pressed={available} onClick={() => onToggle?.(selectedLecturer.lecturerId, date.id, time.startTime, time.endTime)} className={`grid min-h-16 w-full place-items-center rounded-xl border px-2 text-xs font-black transition hover:-translate-y-0.5 hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${cellClass}`}>
                              {available ? <Check size={18} aria-hidden="true" /> : "Pilih"}
                            </button>
                          ) : (
                            <div role="gridcell" aria-label={label} className={`grid min-h-16 place-items-center rounded-xl border px-2 text-xs font-black ${cellClass}`}>
                              {selectedLecturer ? (available ? <Check size={18} aria-hidden="true" /> : "—") : `${count}/${activeRows.length}`}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-5 py-4 text-xs text-slate-600 sm:px-6">
          <p>{selectedLecturerId === "all" ? "Hasil gabungan hanya menghitung dosen yang dicentang." : selectedLecturerId === editableLecturerId ? "Klik slot untuk mengubah availability Anda pada tanggal tersebut." : "Availability dosen lain ditampilkan dalam mode baca-saja."}</p>
          <div className="flex items-center gap-3 font-semibold">
            <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-slate-100 ring-1 ring-slate-200" /> Tidak tersedia</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-primary" /> Tersedia</span>
          </div>
        </div>
      </Card>
    </div>
  );
}
