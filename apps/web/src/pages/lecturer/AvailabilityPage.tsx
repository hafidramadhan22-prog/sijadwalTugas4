import {
  ArrowLeft,
  ArrowRight,
  Info,
  RotateCcw,
  Save,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ErrorState, LoadingSkeleton, Toast } from "../../components/feedback";
import { Button, Card, ConfirmDialog, PageHeader } from "../../components/ui";
import { supportsTimePreference } from "../../config/product";
import {
  AvailabilityLegend,
  WeekAvailabilityGrid,
  type AvailabilityCell,
} from "../../features/availability/WeekAvailabilityGrid";
import { availabilityService } from "../../services/availability";
import type {
  AvailabilityInterval,
  AvailabilityWriteInterval,
  TimeOfDayPreference,
} from "../../types/domain";
import {
  addDaysToDateOnly,
  addMinutesToTime,
  formatShortDate,
  jakartaSlotParts,
  startOfJakartaWeek,
  toJakartaIso,
} from "../../utils/date";

const SLOT_MILLISECONDS = 30 * 60 * 1000;

function slotsFromIntervals(
  intervals: AvailabilityInterval[],
  kind: "available" | "override_available",
): Set<string> {
  const result = new Set<string>();
  intervals
    .filter((interval) => interval.kind === kind)
    .forEach((interval) => {
      const start = Date.parse(interval.start);
      const end = Date.parse(interval.end);
      for (let cursor = start; cursor < end; cursor += SLOT_MILLISECONDS) {
        const parts = jakartaSlotParts(new Date(cursor));
        result.add(`${parts.date}|${parts.time}`);
      }
    });
  return result;
}

function setsEqual(left: ReadonlySet<string>, right: ReadonlySet<string>): boolean {
  return left.size === right.size && Array.from(left).every((item) => right.has(item));
}

function intervalsFromSlots(
  keys: ReadonlySet<string>,
  kind: "available" | "override_available",
): AvailabilityWriteInterval[] {
  const byDate = new Map<string, number[]>();
  Array.from(keys).forEach((key) => {
    const [date, time] = key.split("|");
    const [hours, minutes] = time.split(":").map(Number);
    const values = byDate.get(date) ?? [];
    values.push(hours * 60 + minutes);
    byDate.set(date, values);
  });

  const intervals: AvailabilityWriteInterval[] = [];
  Array.from(byDate.entries()).forEach(([date, minutes]) => {
    const sorted = Array.from(new Set(minutes)).sort((a, b) => a - b);
    let start = sorted[0];
    let previous = sorted[0];
    const push = () => {
      const startTime = `${String(Math.floor(start / 60)).padStart(2, "0")}:${String(start % 60).padStart(2, "0")}`;
      const previousTime = `${String(Math.floor(previous / 60)).padStart(2, "0")}:${String(previous % 60).padStart(2, "0")}`;
      intervals.push({
        start: toJakartaIso(date, startTime),
        end: toJakartaIso(date, addMinutesToTime(previousTime, 30)),
        kind,
        source: "form",
      });
    };
    sorted.slice(1).forEach((value) => {
      if (value === previous + 30) {
        previous = value;
        return;
      }
      push();
      start = value;
      previous = value;
    });
    if (sorted.length > 0) push();
  });
  return intervals;
}

export function AvailabilityPage() {
  const [weekStart, setWeekStart] = useState(() => startOfJakartaWeek());
  const [intervals, setIntervals] = useState<AvailabilityInterval[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [overrides, setOverrides] = useState<Set<string>>(new Set());
  const [initialSelected, setInitialSelected] = useState<Set<string>>(new Set());
  const [initialOverrides, setInitialOverrides] = useState<Set<string>>(new Set());
  const [preference, setPreference] = useState<TimeOfDayPreference | undefined>();
  const [initialPreference, setInitialPreference] = useState<TimeOfDayPreference | undefined>();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const [overrideCell, setOverrideCell] = useState<AvailabilityCell | null>(null);
  const [pendingWeek, setPendingWeek] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const dirty =
    !setsEqual(selected, initialSelected) ||
    !setsEqual(overrides, initialOverrides) ||
    preference !== initialPreference;
  const selectedCount = selected.size + overrides.size;

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setSaveError(null);
    setSuccess(null);
    try {
      const data = await availabilityService.getMine(weekStart);
      const available = slotsFromIntervals(data, "available");
      const overrideAvailable = slotsFromIntervals(data, "override_available");
      setIntervals(data);
      setSelected(available);
      setOverrides(overrideAvailable);
      setInitialSelected(new Set(available));
      setInitialOverrides(new Set(overrideAvailable));
      setPreference(undefined);
      setInitialPreference(undefined);
    } catch (caught) {
      setLoadError(caught instanceof Error ? caught.message : "Data belum dapat dimuat.");
    } finally {
      setLoading(false);
    }
  }, [weekStart]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (!dirty) return;
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const updateSelected = (cell: AvailabilityCell, mode?: "select" | "remove") => {
    setSuccess(null);
    setSaveError(null);
    setSelected((current) => {
      const next = new Set(current);
      const shouldRemove = mode === "remove" || (mode === undefined && next.has(cell.key));
      if (shouldRemove) next.delete(cell.key);
      else next.add(cell.key);
      return next;
    });
  };

  const handleCellAction = (cell: AvailabilityCell) => {
    setNotice(null);
    setSuccess(null);
    setSaveError(null);
    if (cell.state === "confirmed_booking") {
      setNotice("Booking SIJADWAL yang sudah terkonfirmasi selalu terkunci dan tidak dapat dijadikan tersedia.");
      return;
    }
    if (cell.state === "busy") {
      setOverrideCell(cell);
      return;
    }
    if (cell.state === "override_available") {
      setOverrides((current) => {
        const next = new Set(current);
        next.delete(cell.key);
        return next;
      });
      return;
    }
    updateSelected(cell);
  };

  const reset = () => {
    setSelected(new Set(initialSelected));
    setOverrides(new Set(initialOverrides));
    setPreference(initialPreference);
    setSuccess(null);
    setSaveError(null);
    setNotice(null);
  };

  const outgoingIntervals = useMemo(
    () => [
      ...intervalsFromSlots(selected, "available"),
      ...intervalsFromSlots(overrides, "override_available"),
    ],
    [selected, overrides],
  );

  const requestSave = () => {
    setNotice(null);
    if (selectedCount === 0) {
      setNotice("Belum ada slot yang dipilih. Penghapusan seluruh ketersediaan harus menggunakan aksi terpisah setelah kontrak backend disepakati.");
      return;
    }
    setSaveOpen(true);
  };

  const save = async () => {
    setSaveOpen(false);
    setSaving(true);
    setSaveError(null);
    try {
      await availabilityService.saveMine({
        weekStart,
        intervals: outgoingIntervals,
        confirmed: true,
        ...(supportsTimePreference && preference ? { preference } : {}),
      });
      setInitialSelected(new Set(selected));
      setInitialOverrides(new Set(overrides));
      setInitialPreference(preference);
      setSuccess(
        preference
          ? `Tersimpan. Preferensi ${preference} dicatat sebagai pertimbangan (bukan keharusan). Terima kasih — ketersediaan Anda membantu penjadwalan lebih cepat.`
          : "Tersimpan. Terima kasih — ketersediaan Anda membantu penjadwalan lebih cepat.",
      );
    } catch (caught) {
      setSaveError(caught instanceof Error ? caught.message : "Ketersediaan belum dapat disimpan.");
    } finally {
      setSaving(false);
    }
  };

  const requestWeekChange = (next: string) => {
    if (next === weekStart) return;
    if (dirty) {
      setPendingWeek(next);
      return;
    }
    setWeekStart(next);
  };

  const weekEnd = addDaysToDateOnly(weekStart, 4);

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="M1 · FR-J8-10"
        title="Kalender ketersediaan"
        description="Tandai waktu KOSONG Anda — klik dan seret pada kisi. Semua waktu ditampilkan dalam Asia/Jakarta (WIB)."
        actions={
          <>
            <Button variant="secondary" onClick={reset} disabled={!dirty || saving}><RotateCcw size={16} aria-hidden="true" /> Reset</Button>
            <Button onClick={requestSave} disabled={!dirty || saving}><Save size={16} aria-hidden="true" /> {saving ? "Menyimpan…" : "Simpan"}</Button>
          </>
        }
      />

      <Card>
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.1em] text-slate-500">Pekan aktif</p>
            <p className="mt-1 text-lg font-extrabold text-slate-950">{formatShortDate(weekStart)}–{formatShortDate(weekEnd)} {weekEnd.slice(0, 4)}</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" aria-label="Pekan sebelumnya" onClick={() => requestWeekChange(addDaysToDateOnly(weekStart, -7))}><ArrowLeft size={17} aria-hidden="true" /></Button>
            <Button variant="secondary" onClick={() => requestWeekChange(startOfJakartaWeek())}>Pekan ini</Button>
            <Button variant="secondary" aria-label="Pekan berikutnya" onClick={() => requestWeekChange(addDaysToDateOnly(weekStart, 7))}><ArrowRight size={17} aria-hidden="true" /></Button>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <AvailabilityLegend />
          <div className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-bold text-white" aria-live="polite">
            {selectedCount} slot dipilih <span className="font-medium text-white/60">· 30 menit/slot</span>
          </div>
        </div>

        {supportsTimePreference && (
          <fieldset className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <legend className="px-1 text-sm font-extrabold text-slate-900">Kapan Anda paling nyaman disidangkan? <span className="font-medium text-slate-500">(opsional)</span></legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {(["pagi", "siang", "sore"] as const).map((value) => (
                <Button key={value} type="button" variant={preference === value ? "primary" : "secondary"} onClick={() => setPreference((current) => current === value ? undefined : value)}>
                  {value[0].toUpperCase() + value.slice(1)}
                </Button>
              ))}
            </div>
          </fieldset>
        )}

        <p id="availability-instructions" className="mt-4 text-xs leading-5 text-slate-500">
          Mouse/touch: klik atau seret. Keyboard: fokuskan sel dengan Tab, lalu tekan Enter atau Spasi. Slot sibuk memerlukan konfirmasi override; booking terkonfirmasi tidak dapat diubah.
        </p>

        <div className="mt-4" aria-busy={loading}>
          {loading ? (
            <LoadingSkeleton rows={5} />
          ) : loadError ? (
            <ErrorState message={loadError} onRetry={() => void load()} />
          ) : (
            <WeekAvailabilityGrid
              weekStart={weekStart}
              intervals={intervals}
              selected={selected}
              overrides={overrides}
              onCellAction={handleCellAction}
              onDragCell={updateSelected}
            />
          )}
        </div>
        <div className="mt-4 space-y-3" aria-live="polite">
          {dirty && <Toast tone="info">Ada perubahan yang belum disimpan.</Toast>}
          {notice && <Toast tone="info">{notice}</Toast>}
          {saveError && <Toast tone="error">{saveError}</Toast>}
          {success && <Toast>{success}</Toast>}
        </div>
      </Card>

      <Card className="border-blue-100 bg-blue-50/35">
        <div className="flex gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-100 text-blue-800"><Info size={18} aria-hidden="true" /></span>
          <div>
            <h2 className="font-extrabold text-slate-950">Tentang data pada kisi</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">Status sibuk ditampilkan tanpa judul acara. Data demo memakai blok uji agar alur override M1 dapat diverifikasi; sinkronisasi kalender sebenarnya baru diaktifkan pada M5.</p>
          </div>
        </div>
      </Card>

      <ConfirmDialog
        open={saveOpen}
        title="Simpan ketersediaan?"
        description={`Simpan ${selectedCount} slot ketersediaan untuk pekan ${formatShortDate(weekStart)}–${formatShortDate(weekEnd)}? ${overrides.size} slot merupakan override kalender.${preference ? ` Preferensi ${preference} dicatat sebagai pertimbangan.` : ""}`}
        confirmLabel="Simpan"
        onClose={() => setSaveOpen(false)}
        onConfirm={() => void save()}
      />
      <ConfirmDialog
        open={overrideCell !== null}
        title="Konfirmasi override kalender"
        description="1 slot bertabrakan dengan jadwal kalender Anda yang berstatus sibuk. Simpan sebagai tetap tersedia (mengesampingkan status sibuk)?"
        confirmLabel="Ya, tetap tersedia"
        cancelLabel="Lewati slot itu"
        tone="warning"
        onClose={() => setOverrideCell(null)}
        onConfirm={() => {
          if (overrideCell) {
            setOverrides((current) => new Set(current).add(overrideCell.key));
            setOverrideCell(null);
          }
        }}
      />
      <ConfirmDialog
        open={pendingWeek !== null}
        title="Buang perubahan pekan ini?"
        description="Perubahan yang belum disimpan akan hilang ketika Anda berpindah pekan."
        confirmLabel="Buang dan pindah"
        tone="warning"
        onClose={() => setPendingWeek(null)}
        onConfirm={() => {
          if (pendingWeek) setWeekStart(pendingWeek);
          setPendingWeek(null);
        }}
      />
    </div>
  );
}
