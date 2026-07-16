import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  History,
  RotateCcw,
  Save,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PageHeader, Button, Card, ConfirmDialog } from "../../components/ui";
import { ErrorState, LoadingSkeleton, Toast } from "../../components/feedback";
import {
  AvailabilityLegend,
  WeekAvailabilityGrid,
  type AvailabilityCell,
} from "../../features/availability/WeekAvailabilityGrid";
import { useAuth } from "../../features/auth/AuthContext";
import { availabilityService } from "../../services/availability";
import type { AvailabilityInterval } from "../../types/domain";
import {
  addDays,
  formatShortDate,
  isoDateOnly,
  startOfMonday,
  toJakartaIso,
} from "../../utils/date";

function slotsFromIntervals(
  intervals: AvailabilityInterval[],
  kind: "available" | "override_available",
): Set<string> {
  const result = new Set<string>();
  intervals
    .filter((interval) => interval.kind === kind)
    .forEach((interval) => {
      const start = new Date(interval.start);
      const end = new Date(interval.end);
      for (const cursor = new Date(start); cursor < end; cursor.setMinutes(cursor.getMinutes() + 30)) {
        const date = interval.start.slice(0, 10);
        const time = `${String(cursor.getHours()).padStart(2, "0")}:${String(cursor.getMinutes()).padStart(2, "0")}`;
        result.add(`${date}|${time}`);
      }
    });
  return result;
}

export function AvailabilityPage() {
  const { user } = useAuth();
  const [weekStart, setWeekStart] = useState(() => startOfMonday(new Date("2026-07-16T00:00:00+07:00")));
  const [intervals, setIntervals] = useState<AvailabilityInterval[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [overrides, setOverrides] = useState<Set<string>>(new Set());
  const [initialSelected, setInitialSelected] = useState<Set<string>>(new Set());
  const [initialOverrides, setInitialOverrides] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const [overrideCell, setOverrideCell] = useState<AvailabilityCell | null>(null);
  const [lockedNotice, setLockedNotice] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await availabilityService.getMine(isoDateOnly(weekStart));
      const available = slotsFromIntervals(data, "available");
      const overrideAvailable = slotsFromIntervals(data, "override_available");
      setIntervals(data);
      setSelected(available);
      setOverrides(overrideAvailable);
      setInitialSelected(new Set(available));
      setInitialOverrides(new Set(overrideAvailable));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Data belum dapat dimuat.");
    } finally {
      setLoading(false);
    }
  }, [weekStart]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateSelected = (cell: AvailabilityCell, mode?: "select" | "remove") => {
    setSelected((current) => {
      const next = new Set(current);
      const shouldRemove = mode === "remove" || (mode === undefined && next.has(cell.key));
      if (shouldRemove) next.delete(cell.key);
      else next.add(cell.key);
      return next;
    });
  };

  const handleCellAction = (cell: AvailabilityCell) => {
    setLockedNotice(null);
    setSuccess(null);
    if (cell.state === "confirmed_booking") {
      setLockedNotice("Booking SIJADWAL yang sudah terkonfirmasi selalu terkunci dan tidak dapat dijadikan tersedia.");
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
    setSuccess(null);
    setLockedNotice(null);
  };

  const outgoingIntervals = useMemo(() => {
    if (!user) return [];
    const build = (
      keys: Set<string>,
      kind: "available" | "override_available",
    ): AvailabilityInterval[] =>
      Array.from(keys).map((key, index) => {
        const [date, time] = key.split("|");
        const [hours, minutes] = time.split(":").map(Number);
        const endDate = new Date(`${date}T${time}:00+07:00`);
        endDate.setMinutes(endDate.getMinutes() + 30);
        const endTime = `${String(endDate.getHours()).padStart(2, "0")}:${String(endDate.getMinutes()).padStart(2, "0")}`;
        return {
          id: `demo-${kind}-${index}`,
          userId: user.id,
          start: toJakartaIso(date, `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`),
          end: toJakartaIso(date, endTime),
          kind,
          source: "form",
          updatedAt: new Date().toISOString(),
        };
      });
    return [...build(selected, "available"), ...build(overrides, "override_available")];
  }, [selected, overrides, user]);

  const save = async () => {
    setSaveOpen(false);
    setSaving(true);
    try {
      await availabilityService.saveMine(outgoingIntervals);
      setInitialSelected(new Set(selected));
      setInitialOverrides(new Set(overrides));
      setSuccess("Tersimpan. Terima kasih — ketersediaan Anda membantu penjadwalan lebih cepat. Data ini masih tersimpan pada mock lokal.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Ketersediaan belum dapat disimpan.");
    } finally {
      setSaving(false);
    }
  };

  const weekEnd = addDays(weekStart, 4);
  const historyItems = intervals
    .filter((interval) => interval.updatedAt)
    .slice(0, 4);

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="FR-J8-10 · Implementasi lintas kelompok"
        title="Kalender ketersediaan"
        description="Tandai waktu KOSONG Anda — klik dan seret pada kisi. Data hanya untuk akun dosen yang sedang aktif."
        actions={
          <>
            <Button variant="secondary" onClick={reset}><RotateCcw size={16} aria-hidden="true" /> Reset</Button>
            <Button onClick={() => setSaveOpen(true)} disabled={saving}><Save size={16} aria-hidden="true" /> {saving ? "Menyimpan…" : "Simpan"}</Button>
          </>
        }
      />

      <Card>
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.1em] text-slate-500">Pekan aktif</p>
            <p className="mt-1 text-lg font-extrabold text-slate-950">{formatShortDate(weekStart.toISOString())}–{formatShortDate(weekEnd.toISOString())} 2026</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" aria-label="Pekan sebelumnya" onClick={() => setWeekStart(addDays(weekStart, -7))}><ArrowLeft size={17} aria-hidden="true" /></Button>
            <Button variant="secondary" onClick={() => setWeekStart(startOfMonday(new Date("2026-07-16T00:00:00+07:00")))}>Pekan ini</Button>
            <Button variant="secondary" aria-label="Pekan berikutnya" onClick={() => setWeekStart(addDays(weekStart, 7))}><ArrowRight size={17} aria-hidden="true" /></Button>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <AvailabilityLegend />
          <div className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-bold text-white">
            {selected.size + overrides.size} slot dipilih <span className="font-medium text-white/60">· 30 menit/slot</span>
          </div>
        </div>
        <p id="availability-instructions" className="mt-4 text-xs leading-5 text-slate-500">
          Mouse/pointer: klik atau seret. Keyboard: fokuskan sel dengan Tab, lalu tekan Enter atau Spasi. Slot sibuk memerlukan konfirmasi override; booking terkonfirmasi tidak dapat diubah.
        </p>

        <div className="mt-4">
          {loading ? (
            <LoadingSkeleton rows={5} />
          ) : error ? (
            <ErrorState message={error} onRetry={() => void load()} />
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
          {lockedNotice && <Toast tone="info">{lockedNotice}</Toast>}
          {success && <Toast>{success}</Toast>}
        </div>
      </Card>

      <Card>
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-slate-700"><History size={18} aria-hidden="true" /></span>
          <div><h2 className="font-extrabold text-slate-950">Riwayat pembaruan</h2><p className="text-xs text-slate-500">Fixture audit ketersediaan milik Anda</p></div>
        </div>
        {historyItems.length > 0 ? (
          <ul className="mt-5 divide-y divide-slate-200">
            {historyItems.map((item) => (
              <li key={item.id} className="flex flex-col gap-1 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                <span className="font-semibold text-slate-800">{item.kind === "override_available" ? "Override tersedia" : "Ketersediaan diperbarui"}</span>
                <span className="text-xs text-slate-500">{item.updatedAt?.replace("T", " · ").slice(0, 16)} WIB · sumber {item.source}</span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-5 rounded-xl bg-slate-50 p-4 text-sm text-slate-600"><CalendarClock size={17} className="mr-2 inline" aria-hidden="true" />Belum ada riwayat pada pekan ini.</div>
        )}
      </Card>

      <ConfirmDialog
        open={saveOpen}
        title="Simpan ketersediaan?"
        description={`Simpan ${selected.size + overrides.size} slot ketersediaan untuk pekan ${formatShortDate(weekStart.toISOString())}–${formatShortDate(weekEnd.toISOString())}?`}
        confirmLabel="Simpan ketersediaan"
        onClose={() => setSaveOpen(false)}
        onConfirm={() => void save()}
      />
      <ConfirmDialog
        open={overrideCell !== null}
        title="Konfirmasi override kalender"
        description="1 slot bertabrakan dengan jadwal kalender Anda yang berstatus sibuk. Simpan sebagai tetap tersedia (mengesampingkan status sibuk)? Override akan diaudit ketika API production tersedia."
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
    </div>
  );
}
