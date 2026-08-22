import {
  CalendarCheck2,
  CalendarDays,
  Database,
  Link2,
  RefreshCw,
  Send,
  Users,
  Workflow,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { EventCard } from "../meetings/MeetingCards";
import { EmptyState, ErrorState, LoadingSkeleton } from "../../shared/components/feedback";
import { Badge, Button, Card, PageHeader } from "../../shared/components/ui";
import { availabilityService } from "../availability/availability.repository";
import { calendarService } from "../integrations/calendar/calendar.service";
import { eventsService } from "../meetings/meeting.repository";
import type {
  AcademicEvent,
  CalendarConnection,
  LecturerAvailability,
  ManagedUser,
} from "../../shared/types/domain";
import {
  adminService,
  type IntegrationSummary,
  type SheetSyncStatus,
} from "./admin.service";

function useAdminUsers() {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  useEffect(() => {
    void adminService.listUsers().then(setUsers);
  }, []);
  return users;
}

function useAllEvents() {
  const [events, setEvents] = useState<AcademicEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = async () => {
    setLoading(true);
    setError(null);
    try {
      setEvents(await eventsService.listAll());
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Data event belum dapat dimuat.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reload();
  }, []);

  return { events, loading, error, reload };
}

function Stat({ label, value, icon: Icon }: { label: string; value: number; icon: typeof Users }) {
  return (
    <Card>
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary-soft text-primary"><Icon size={18} /></span>
      <p className="mt-5 text-3xl font-black text-slate-950">{value}</p>
      <p className="mt-1 text-sm font-semibold text-slate-500">{label}</p>
    </Card>
  );
}

export function AdminDashboardPage() {
  const { events, loading, error, reload } = useAllEvents();
  const lecturers = useAdminUsers().filter((user) => user.role === "lecturer");

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Dashboard admin"
        title="Pantau aktivitas SiTa"
        description="Admin melihat event, respons peserta, dan status integrasi tanpa mengatur alur yang rumit."
        actions={<Link to="/admin/events"><Button><CalendarDays size={17} /> Lihat Semua Event</Button></Link>}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Dosen aktif" value={lecturers.length} icon={Users} />
        <Stat label="Total event" value={events.length} icon={CalendarDays} />
        <Stat label="Menunggu respons" value={events.filter((event) => event.status === "collecting_responses").length} icon={Send} />
        <Stat label="Diterima" value={events.filter((event) => event.status === "confirmed").length} icon={CalendarCheck2} />
      </div>
      <section>
        <div className="mb-4 flex items-center justify-between gap-4">
          <div><h2 className="text-xl font-black text-slate-950">Aktivitas terbaru</h2><p className="mt-1 text-sm text-slate-500">Event terbaru dari dosen SiTa.</p></div>
          <Badge tone="success">Data terpantau</Badge>
        </div>
        {loading ? <LoadingSkeleton rows={3} /> : error ? <ErrorState message={error} onRetry={() => void reload()} /> : (
          <div className="grid gap-4 lg:grid-cols-2">
            {events.slice(0, 4).map((event) => <EventCard key={event.id} event={event} to={`/admin/events/${event.id}`} />)}
          </div>
        )}
      </section>
    </div>
  );
}

export function AdminEventsPage() {
  const { events, loading, error, reload } = useAllEvents();
  return (
    <div className="space-y-7">
      <PageHeader eyebrow="Monitoring" title="Semua event" description="Lihat event yang dibuat dosen dan progres jawaban pesertanya." />
      {loading ? <LoadingSkeleton rows={5} /> : error ? <ErrorState message={error} onRetry={() => void reload()} /> : events.length === 0 ? (
        <EmptyState title="Belum ada event" description="Event yang dibuat dosen akan tampil di halaman ini." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {events.map((event) => <EventCard key={event.id} event={event} to={`/admin/events/${event.id}`} />)}
        </div>
      )}
    </div>
  );
}

export function AdminEventDetailPage() {
  const { id = "" } = useParams();
  const [event, setEvent] = useState<AcademicEvent | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void eventsService.get(id).then(setEvent).catch((caught) => setError(caught instanceof Error ? caught.message : "Event tidak ditemukan."));
  }, [id]);

  if (error) return <ErrorState message={error} />;
  if (!event) return <LoadingSkeleton rows={4} />;

  return (
    <div className="space-y-7">
      <PageHeader eyebrow="Detail event" title={event.title} description={event.agenda} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <h2 className="font-black text-slate-950">Informasi</h2>
          <dl className="mt-5 space-y-4 text-sm">
            <div><dt className="text-xs font-bold uppercase text-slate-400">Pembuat</dt><dd className="mt-1 font-semibold text-slate-800">{event.createdBy.name}</dd></div>
            <div><dt className="text-xs font-bold uppercase text-slate-400">Jadwal</dt><dd className="mt-1 font-semibold text-slate-800">{event.date}, {event.startTime}–{event.endTime} WIB</dd></div>
            <div><dt className="text-xs font-bold uppercase text-slate-400">Lokasi</dt><dd className="mt-1 font-semibold text-slate-800">{event.location}</dd></div>
          </dl>
        </Card>
        <Card>
          <h2 className="font-black text-slate-950">Respons peserta</h2>
          <ul className="mt-5 space-y-3">
            {event.participants.map((participant) => (
              <li key={participant.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3">
                <div><p className="text-sm font-bold text-slate-900">{participant.name}</p><p className="text-xs text-slate-500">{participant.email}</p></div>
                <Badge tone={participant.response === "accepted" ? "success" : participant.response === "declined" ? "error" : "neutral"}>{participant.response === "accepted" ? "Diterima" : participant.response === "declined" ? "Tidak bisa" : "Menunggu"}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

export function AdminUsersPage() {
  const lecturers = useAdminUsers().filter((user) => user.role === "lecturer");
  const [availabilityRows, setAvailabilityRows] = useState<LecturerAvailability[]>([]);

  useEffect(() => {
    void availabilityService.list().then(setAvailabilityRows);
  }, []);

  return (
    <div className="space-y-7">
      <PageHeader eyebrow="Data dosen" title="Dosen SiTa" description="Daftar sederhana untuk melihat identitas dan status koneksi Telegram." />
      <Card className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px]">
            <thead className="bg-slate-50 text-left text-xs font-bold uppercase text-slate-500"><tr><th className="px-5 py-3">Dosen</th><th className="px-5 py-3">Kode</th><th className="px-5 py-3">Program studi</th><th className="px-5 py-3">Availability</th><th className="px-5 py-3">Telegram</th></tr></thead>
            <tbody className="divide-y divide-slate-200">
              {lecturers.map((user) => {
                const availableSlots = availabilityRows.find((row) => row.lecturerId === user.id)?.recurringAvailableSlots.length ?? 0;
                return (
                  <tr key={user.id}><td className="px-5 py-4"><p className="text-sm font-bold text-slate-900">{user.name}</p><p className="text-xs text-slate-500">{user.email}</p></td><td className="px-5 py-4 text-sm font-bold text-slate-700">{user.lecturerCode}</td><td className="px-5 py-4 text-sm text-slate-600">{user.studyProgram}</td><td className="px-5 py-4"><Link to="/admin/availability" className="text-sm font-bold text-primary underline underline-offset-2">{availableSlots} pola jam/minggu</Link></td><td className="px-5 py-4"><Badge tone={user.telegramLinked ? "success" : "warning"}>{user.telegramLinked ? "Terhubung" : "Belum"}</Badge></td></tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

export function AdminIntegrationsPage() {
  const lecturers = useAdminUsers().filter((user) => user.role === "lecturer");
  const [calendarConnections, setCalendarConnections] = useState<
    CalendarConnection[]
  >([]);
  const [summary, setSummary] = useState<IntegrationSummary | null>(null);
  const [sheetStatus, setSheetStatus] = useState<SheetSyncStatus | null>(null);
  const [syncingSheet, setSyncingSheet] = useState(false);
  const [sheetNotice, setSheetNotice] = useState<string | null>(null);

  useEffect(() => {
    void calendarService.list().then(setCalendarConnections);
    void adminService.integrationSummary().then((value) => {
      setSummary(value);
      setSheetStatus(value.googleSheets);
    });
  }, []);

  const syncGoogleSheet = async () => {
    setSyncingSheet(true);
    setSheetNotice(null);
    try {
      const result = await adminService.syncGoogleSheets();
      const refreshed = await adminService.integrationSummary();
      setSummary(refreshed);
      setSheetStatus(refreshed.googleSheets);
      const lecturers = result.counts.lecturers;
      const rooms = result.counts.rooms;
      setSheetNotice(
        `Sinkronisasi selesai: ${lecturers?.sourceRows ?? 0} dosen dan ${rooms?.sourceRows ?? 0} ruang dibaca.`,
      );
    } catch (caught) {
      setSheetNotice(caught instanceof Error ? caught.message : "Google Sheet belum dapat disinkronkan.");
    } finally {
      setSyncingSheet(false);
    }
  };

  const telegramLinked =
    summary?.telegram.linkedAccounts ??
    lecturers.filter((user) => user.telegramLinked).length;
  const calendarLinked = calendarConnections.filter(
    (connection) => connection.status === "connected",
  ).length;

  return (
    <div className="space-y-7">
      <PageHeader eyebrow="Integrasi" title="Dua kanal, satu alur penjadwalan" description="Website dan satu bot Telegram menggunakan data meeting yang sama; kalender menjadi tujuan sinkronisasi setiap dosen." />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-blue-50 text-blue-700"><Send size={21} /></span>
          <div className="mt-5 flex items-center justify-between gap-3"><h2 className="text-lg font-black text-slate-950">Bot Telegram SiTa</h2><Badge tone={summary?.telegram.configured ? "success" : "warning"}>{telegramLinked}/{lecturers.length} dosen</Badge></div>
          <p className="mt-3 text-sm leading-6 text-slate-600">Satu bot Telegram menjadi kanal pendamping untuk undangan, respons, pengingat, dan pembaruan availability. Tidak ada chatbot di website dan bot tidak memiliki database jadwal terpisah.</p>
        </Card>
        <Card>
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-primary-soft text-primary"><Link2 size={21} /></span>
          <div className="mt-5 flex items-center justify-between gap-3"><h2 className="text-lg font-black text-slate-950">Google / Microsoft Calendar</h2><Badge tone={calendarLinked > 0 ? "info" : "warning"}>{calendarLinked}/{lecturers.length} terhubung</Badge></div>
          <p className="mt-3 text-sm leading-6 text-slate-600">Kalender pribadi menjadi sumber status sibuk dan tujuan meeting yang sudah dikonfirmasi. Mode API menjalankan OAuth dan sinkronisasi melalui backend; mode mock hanya menampilkan simulasi.</p>
          <div className="mt-5 flex flex-wrap gap-3"><Button disabled>Google Calendar</Button><Button variant="secondary" disabled>Microsoft Calendar</Button></div>
        </Card>
        <Card>
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-violet-50 text-violet-700"><Workflow size={21} /></span>
          <div className="mt-5 flex items-center justify-between gap-3">
            <h2 className="text-lg font-black text-slate-950">Hermes / MCP</h2>
            <Badge tone={summary?.mcp.hermesServiceConfigured ? "success" : "warning"}>
              {summary?.mcp.hermesServiceConfigured ? "Actor Telegram aktif" : "Belum dikonfigurasi"}
            </Badge>
          </div>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            Hermes memakai Telegram ID yang sudah tertaut untuk memperoleh token actor singkat. MCP dan REST API tetap menjalankan permission dosen yang sama dengan website.
          </p>
          <p className="mt-4 text-xs font-bold uppercase tracking-[0.12em] text-slate-500">
            {summary?.mcp.transport ?? "stdio"} · {summary?.mcp.actorMode === "telegram-token" ? "actor dari Telegram" : summary?.mcp.actorMode === "local-static" ? "fallback development" : "actor dinonaktifkan"}
          </p>
        </Card>
        <Card>
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-700"><Database size={21} /></span>
          <div className="mt-5 flex items-center justify-between gap-3">
            <h2 className="text-lg font-black text-slate-950">Master data Google Sheet</h2>
            <Badge tone={sheetStatus?.status === "ready" ? "success" : sheetStatus?.status === "failed" ? "error" : "warning"}>
              {sheetStatus?.status === "ready" ? "Tersinkron" : sheetStatus?.status === "failed" ? "Gagal" : "Belum sinkron"}
            </Badge>
          </div>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            Data dosen dan ruangan dibaca dari workbook yang sama untuk website dan bot. Meeting, respons, availability, serta token tetap disimpan di database SiTa.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-sm">
            <div><p className="text-xs font-bold uppercase text-slate-400">Dosen sumber</p><p className="mt-1 font-black text-slate-900">{sheetStatus?.counts.lecturers?.sourceRows ?? 0}</p></div>
            <div><p className="text-xs font-bold uppercase text-slate-400">Ruangan sumber</p><p className="mt-1 font-black text-slate-900">{sheetStatus?.counts.rooms?.sourceRows ?? 0}</p></div>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            {sheetStatus?.lastSuccessAt
              ? `Terakhir berhasil ${new Date(sheetStatus.lastSuccessAt).toLocaleString("id-ID")}`
              : "Belum pernah berhasil disinkronkan."}
          </p>
          {sheetStatus?.lastError && <p className="mt-2 text-xs font-semibold text-red-700" role="alert">{sheetStatus.lastError}</p>}
          {sheetNotice && <p className="mt-2 text-xs font-semibold text-slate-700" role="status">{sheetNotice}</p>}
          <Button className="mt-5" disabled={!sheetStatus?.configured || syncingSheet} onClick={() => void syncGoogleSheet()}>
            <RefreshCw size={17} className={syncingSheet ? "animate-spin" : ""} />
            {syncingSheet ? "Menyinkronkan…" : "Sinkronkan Sekarang"}
          </Button>
        </Card>
      </div>
    </div>
  );
}
