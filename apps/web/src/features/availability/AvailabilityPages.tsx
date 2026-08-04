import { CalendarClock, CalendarDays, Eye, Link2 } from "lucide-react";
import { useEffect, useState } from "react";
import { ErrorState, LoadingSkeleton, Toast } from "../../shared/components/feedback";
import { Badge, Button, Card, PageHeader } from "../../shared/components/ui";
import type {
  CalendarConnection,
  CalendarProvider,
  LecturerAvailability,
} from "../../shared/types/domain";
import { useAuth } from "../auth/AuthContext";
import { calendarService } from "../integrations/calendar/calendar.service";
import { AvailabilityBoard } from "./AvailabilityBoard";
import { availabilityService } from "./availability.repository";

function useAvailabilityData() {
  const [rows, setRows] = useState<LecturerAvailability[]>([]);
  const [calendarConnections, setCalendarConnections] = useState<
    CalendarConnection[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = async () => {
    setLoading(true);
    setError(null);
    try {
      const [availabilityRows, connections] = await Promise.all([
        availabilityService.list(),
        calendarService.list(),
      ]);
      setRows(availabilityRows);
      setCalendarConnections(connections);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Availability belum dapat dimuat.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reload();
  }, []);

  return {
    rows,
    setRows,
    calendarConnections,
    setCalendarConnections,
    loading,
    error,
    reload,
  };
}

export function LecturerAvailabilityPage() {
  const { user } = useAuth();
  const {
    rows,
    setRows,
    calendarConnections,
    setCalendarConnections,
    loading,
    error,
    reload,
  } = useAvailabilityData();
  const [notice, setNotice] = useState<string | null>(null);

  const toggle = async (
    lecturerId: string,
    date: string,
    startTime: string,
    endTime: string,
  ) => {
    if (lecturerId !== user?.id) return;
    setRows(await availabilityService.toggle(lecturerId, date, startTime, endTime));
    setNotice("Availability tanggal tersebut tersimpan pada demo browser.");
  };

  const connectCalendar = async (provider: CalendarProvider) => {
    if (!user) return;
    const connection = await calendarService.connect(user.id, provider);
    setCalendarConnections((current) => [
      ...current.filter((item) => item.lecturerId !== user.id),
      connection,
    ]);
    setNotice(`Simulasi ${provider === "google" ? "Google" : "Microsoft"} Calendar diaktifkan. Belum ada data kalender asli yang dibaca.`);
  };

  const ownAvailability = rows.find((row) => row.lecturerId === user?.id);
  const ownCalendar = calendarConnections.find(
    (connection) => connection.lecturerId === user?.id,
  );

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Availability dosen"
        title="Temukan waktu yang cocok bersama"
        description="Isi waktu luang Anda, lihat dosen lain, dan gunakan heatmap gabungan untuk menemukan slot terbaik."
        actions={<Badge tone="warning"><CalendarClock size={14} aria-hidden="true" /> Demo frontend</Badge>}
      />
      {notice && <Toast>{notice}</Toast>}
      {!loading && !error && ownAvailability && (
        <Card className="p-5 sm:p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-4">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary"><CalendarDays size={21} aria-hidden="true" /></span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-black text-slate-950">Sumber kalender Anda</h2>
                  <Badge tone={ownCalendar?.status === "connected" ? "success" : "warning"}>
                    <Link2 size={13} aria-hidden="true" />
                    {ownCalendar?.status === "connected"
                      ? `${ownCalendar.provider === "google" ? "Google" : "Microsoft"} · simulasi`
                      : "Belum terhubung"}
                  </Badge>
                </div>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Pilih sumber kalender untuk mendemokan alur koneksi. Versi frontend ini belum menjalankan OAuth dan belum membaca agenda asli.</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={() => void connectCalendar("google")}>Simulasikan Google</Button>
              <Button type="button" variant="secondary" onClick={() => void connectCalendar("microsoft")}>Simulasikan Microsoft</Button>
            </div>
          </div>
        </Card>
      )}
      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void reload()} />
      ) : (
        <AvailabilityBoard calendarConnections={calendarConnections} rows={rows} editableLecturerId={user?.id} onToggle={(lecturerId, date, startTime, endTime) => void toggle(lecturerId, date, startTime, endTime)} />
      )}
      <Toast tone="info">Pilih nama Anda untuk mengedit slot. Tampilan Gabungan hanya menghitung dosen yang dipilih dan selalu bersifat baca-saja.</Toast>
    </div>
  );
}

export function AdminAvailabilityPage() {
  const { rows, calendarConnections, loading, error, reload } = useAvailabilityData();

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Monitoring availability"
        title="Availability seluruh dosen"
        description="Admin dapat melihat availability individual dan heatmap gabungan tanpa mengubah jawaban dosen."
        actions={<Badge tone="info"><Eye size={14} aria-hidden="true" /> Baca-saja</Badge>}
      />
      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void reload()} />
      ) : (
        <AvailabilityBoard calendarConnections={calendarConnections} rows={rows} />
      )}
    </div>
  );
}
