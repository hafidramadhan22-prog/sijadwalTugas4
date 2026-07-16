import {
  ArrowRight,
  CalendarPlus,
  Filter,
  History,
  Search,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { EmptyState, ErrorState, LoadingSkeleton } from "../../components/feedback";
import {
  AuditTimeline,
  RequestCard,
  RequestStatusTimeline,
  StatCard,
  StatusBadge,
} from "../../components/scheduling";
import { Badge, Button, Card, PageHeader, TextInput } from "../../components/ui";
import {
  allRequestStatuses,
  requestStatusLabels,
  requestTypeLabels,
} from "../../config/product";
import { useRequests } from "../../hooks/useRequests";
import { mockAuditEntries, mockRequests } from "../../mocks/fixtures";
import { adminService } from "../../services/admin";
import { schedulingService } from "../../services/scheduling";
import type {
  AuditEntry,
  SchedulingRequest,
  SchedulingRequestStatus,
  SchedulingRequestType,
} from "../../types/domain";

function RequestFilters({
  search,
  onSearch,
  status,
  onStatus,
  type,
  onType,
}: {
  search: string;
  onSearch: (value: string) => void;
  status: string;
  onStatus: (value: string) => void;
  type: string;
  onType: (value: string) => void;
}) {
  return (
    <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 md:grid-cols-[1fr_220px_220px]">
      <label className="relative">
        <span className="sr-only">Cari judul atau peserta</span>
        <Search className="pointer-events-none absolute left-3.5 top-3.5 text-slate-400" size={17} aria-hidden="true" />
        <TextInput className="pl-10" placeholder="Cari judul atau peserta…" value={search} onChange={(event) => onSearch(event.target.value)} />
      </label>
      <label className="relative">
        <span className="sr-only">Filter status</span>
        <select className="select" value={status} onChange={(event) => onStatus(event.target.value)}>
          <option value="all">Semua status</option>
          {allRequestStatuses.map((item) => <option key={item} value={item}>{requestStatusLabels[item]}</option>)}
        </select>
      </label>
      <label>
        <span className="sr-only">Filter jenis rapat</span>
        <select className="select" value={type} onChange={(event) => onType(event.target.value)}>
          <option value="all">Semua jenis</option>
          {(Object.keys(requestTypeLabels) as SchedulingRequestType[]).map((item) => <option key={item} value={item}>{requestTypeLabels[item]}</option>)}
        </select>
      </label>
    </div>
  );
}

function useFilteredRequests(requests: SchedulingRequest[]) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [type, setType] = useState("all");
  const visible = useMemo(() => {
    const query = search.toLowerCase().trim();
    return requests.filter((request) => {
      const searchable = `${request.title} ${request.requiredParticipants.map((participant) => participant.name).join(" ")}`.toLowerCase();
      return (
        (!query || searchable.includes(query)) &&
        (status === "all" || request.status === status) &&
        (type === "all" || request.type === type)
      );
    });
  }, [requests, search, status, type]);
  return { search, setSearch, status, setStatus, type, setType, visible };
}

export function CoordinatorDashboardPage() {
  const { requests, loading, error, reload } = useRequests();
  const filters = useFilteredRequests(requests);
  const count = (statuses: SchedulingRequestStatus[]) => requests.filter((request) => statuses.includes(request.status)).length;

  return (
    <div className="space-y-7">
      <PageHeader eyebrow="Dashboard Koordinator" title="Selamat datang, Koordinator" description="Pantau lifecycle request, tindak lanjuti proposal, dan jaga agar setiap booking melewati approval." actions={<Link to="/coordinator/requests/new"><Button><CalendarPlus size={17} aria-hidden="true" /> Buat Jadwal Baru</Button></Link>} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Pending" value={count(["pending"])} tone="slate" />
        <StatCard label="Sedang diproses" value={count(["solving"])} tone="blue" />
        <StatCard label="Perlu keputusan" value={count(["proposed", "negotiating"])} tone="amber" />
        <StatCard label="Menunggu approval" value={count(["awaiting_approval"])} tone="red" />
        <StatCard label="Infeasible" value={count(["infeasible"])} tone="red" />
        <StatCard label="Selesai" value={count(["booked"])} tone="green" />
        <StatCard label="Error" value={count(["error"])} tone="red" />
        <StatCard label="Total aktif" value={requests.filter((request) => !["cancelled", "booked"].includes(request.status)).length} tone="blue" />
      </div>
      <RequestFilters search={filters.search} onSearch={filters.setSearch} status={filters.status} onStatus={filters.setStatus} type={filters.type} onType={filters.setType} />
      <div className="grid gap-6 xl:grid-cols-[1.35fr_0.65fr]">
        <section>
          <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-extrabold text-slate-950">Permintaan terbaru</h2><Link to="/coordinator/requests" className="text-sm font-bold text-primary">Lihat semua</Link></div>
          {loading ? <LoadingSkeleton rows={4} /> : error ? <ErrorState message={error} onRetry={() => void reload()} /> : filters.visible.length === 0 ? <EmptyState title="Belum ada permintaan jadwal" description="Buat permintaan pertama untuk mencari waktu yang sesuai bagi para peserta." /> : <div className="space-y-3">{filters.visible.slice(0, 5).map((request) => <RequestCard key={request.id} request={request} />)}</div>}
        </section>
        <Card>
          <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-slate-700"><History size={18} /></span><div><h2 className="font-extrabold text-slate-950">Aktivitas terbaru</h2><p className="text-xs text-slate-500">Data fixture</p></div></div>
          <AuditTimeline entries={mockAuditEntries.slice(0, 4)} />
        </Card>
      </div>
    </div>
  );
}

export function RequestsPage() {
  const { requests, loading, error, reload } = useRequests();
  const filters = useFilteredRequests(requests);
  return (
    <div className="space-y-7">
      <PageHeader eyebrow="Lifecycle scheduling" title="Permintaan jadwal" description="Seluruh request mock lintas status. Daftar ini tidak menjalankan solver di browser." actions={<Link to="/coordinator/requests/new"><Button><CalendarPlus size={17} /> Buat Jadwal</Button></Link>} />
      <RequestFilters search={filters.search} onSearch={filters.setSearch} status={filters.status} onStatus={filters.setStatus} type={filters.type} onType={filters.setType} />
      <div className="flex items-center gap-2 text-xs text-slate-500"><Filter size={14} /> {filters.visible.length} dari {requests.length} request ditampilkan</div>
      {loading ? <LoadingSkeleton rows={6} /> : error ? <ErrorState message={error} onRetry={() => void reload()} /> : filters.visible.length === 0 ? <EmptyState title="Tidak ada hasil" description="Ubah filter atau kata pencarian untuk melihat permintaan lain." /> : <div className="space-y-3">{filters.visible.map((request) => <RequestCard key={request.id} request={request} />)}</div>}
    </div>
  );
}

export function RequestDetailPage() {
  const { id } = useParams();
  const [request, setRequest] = useState<SchedulingRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    void schedulingService.get(id ?? "").then((data) => mounted && setRequest(data)).catch((caught: unknown) => mounted && setError(caught instanceof Error ? caught.message : "Data belum dapat dimuat.")).finally(() => mounted && setLoading(false));
    return () => { mounted = false; };
  }, [id]);

  if (loading) return <LoadingSkeleton rows={5} />;
  if (error || !request) return <ErrorState message={error ?? "Permintaan tidak ditemukan."} />;

  return (
    <div className="space-y-7">
      <PageHeader eyebrow={`Request ${request.id}`} title={request.title} description={request.description ?? "Tidak ada deskripsi tambahan."} actions={<StatusBadge status={request.status} />} />
      <div className="flex flex-wrap gap-3">
        {request.status === "proposed" && <Link to={`/coordinator/requests/${request.id}/results`}><Button>Lihat hasil solver <ArrowRight size={16} /></Button></Link>}
        {request.status === "infeasible" && <Link to={`/coordinator/requests/${request.id}/relaxation`}><Button>Tinjau relaksasi <SlidersHorizontal size={16} /></Button></Link>}
        {request.status === "awaiting_approval" && <Link to={`/coordinator/requests/${request.id}/approval`}><Button>Review approval <ShieldCheck size={16} /></Button></Link>}
        <Link to="/coordinator/requests"><Button variant="secondary">Kembali ke daftar</Button></Link>
      </div>
      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-6">
          <Card>
            <h2 className="text-lg font-extrabold text-slate-950">Detail constraint</h2>
            <dl className="mt-6 grid gap-5 sm:grid-cols-2">
              <div><dt className="text-xs font-bold uppercase text-slate-500">Pemohon</dt><dd className="mt-1 text-sm font-semibold text-slate-900">{request.requestedBy.name}</dd></div>
              <div><dt className="text-xs font-bold uppercase text-slate-500">Jenis</dt><dd className="mt-1 text-sm font-semibold text-slate-900">{requestTypeLabels[request.type]}</dd></div>
              <div><dt className="text-xs font-bold uppercase text-slate-500">Durasi</dt><dd className="mt-1 text-sm font-semibold text-slate-900">{request.durationMinutes} menit</dd></div>
              <div><dt className="text-xs font-bold uppercase text-slate-500">Window</dt><dd className="mt-1 text-sm font-semibold text-slate-900">{request.windowStart} – {request.windowEnd}</dd></div>
              <div><dt className="text-xs font-bold uppercase text-slate-500">Jam preferensi</dt><dd className="mt-1 text-sm font-semibold text-slate-900">{request.preferredStartTime}–{request.preferredEndTime} WIB</dd></div>
              <div><dt className="text-xs font-bold uppercase text-slate-500">Rekurensi</dt><dd className="mt-1 text-sm font-semibold text-slate-900">{request.recurrence.frequency === "weekly" ? `Mingguan · ${request.recurrence.occurrences} occurrence` : "Tidak berulang"}</dd></div>
              <div><dt className="text-xs font-bold uppercase text-slate-500">Ronde negosiasi</dt><dd className="mt-1 text-sm font-semibold text-slate-900">{request.negotiationRound} <Badge tone="warning">Bound provisional</Badge></dd></div>
              <div><dt className="text-xs font-bold uppercase text-slate-500">Jumlah proposal</dt><dd className="mt-1 text-sm font-semibold text-slate-900">{request.proposalCount}</dd></div>
            </dl>
          </Card>
          <Card>
            <h2 className="text-lg font-extrabold text-slate-950">Peserta</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2"><ParticipantList title="Wajib" participants={request.requiredParticipants} /><ParticipantList title="Opsional" participants={request.optionalParticipants} /></div>
          </Card>
        </div>
        <div className="space-y-6">
          <Card><h2 className="mb-5 text-lg font-extrabold text-slate-950">Riwayat status</h2><RequestStatusTimeline request={request} /></Card>
          <Card><h2 className="text-lg font-extrabold text-slate-950">Audit summary</h2><p className="mt-3 text-sm leading-6 text-slate-600">{mockAuditEntries.filter((entry) => entry.entityId === request.id).length} fixture audit terkait request ini. Audit production hanya ditulis dan dibaca melalui apps/api.</p></Card>
        </div>
      </div>
    </div>
  );
}

function ParticipantList({ title, participants }: { title: string; participants: SchedulingRequest["requiredParticipants"] }) {
  return (
    <div className="rounded-xl border border-slate-200 p-4"><p className="text-xs font-bold uppercase text-slate-500">{title} · {participants.length}</p>{participants.length === 0 ? <p className="mt-3 text-sm text-slate-500">Tidak ada peserta.</p> : <ul className="mt-3 space-y-3">{participants.map((participant) => <li key={participant.id} className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">{participant.lecturerCode}</span><span className="text-sm font-semibold text-slate-800">{participant.name}</span></li>)}</ul>}</div>
  );
}

export function CoordinatorCalendarPage() {
  const scheduled = mockRequests.filter((request) => ["proposed", "awaiting_approval", "booked"].includes(request.status));
  return (
    <div className="space-y-7">
      <PageHeader eyebrow="Tampilan operasional" title="Kalender koordinator" description="Ringkasan proposal dan booking fixture. Kalender ini tidak memilih slot terbaik atau mengubah ranking solver." />
      <Card>
        <div className="grid grid-cols-5 border-b border-slate-200 text-center text-xs font-bold uppercase text-slate-500">{["Sen", "Sel", "Rab", "Kam", "Jum"].map((day) => <div key={day} className="border-r border-slate-200 p-3 last:border-r-0">{day}</div>)}</div>
        <div className="grid min-h-96 grid-cols-5">{Array.from({ length: 10 }, (_, index) => <div key={index} className="min-h-36 border-b border-r border-slate-200 p-2 last:border-r-0"><span className="text-xs font-bold text-slate-400">{20 + index}</span>{index < scheduled.length && <Link to={`/coordinator/requests/${scheduled[index].id}`} className="mt-2 block rounded-lg bg-primary-soft p-2 text-xs font-bold leading-5 text-primary">{scheduled[index].title}<span className="block font-medium text-red-700/70">{requestStatusLabels[scheduled[index].status]}</span></Link>}</div>)}</div>
      </Card>
    </div>
  );
}

export function CoordinatorAuditPage() {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => { void adminService.auditLogs().then(setEntries).finally(() => setLoading(false)); }, []);
  return (
    <div className="space-y-7">
      <PageHeader eyebrow="Read-only" title="Audit scheduling" description="Aktivitas solver, approval, override, booking, dan retry. Koordinator tidak dapat mengedit audit event." actions={<Badge tone="warning">Data demo</Badge>} />
      <Card><div className="mb-5 grid gap-3 sm:grid-cols-3"><TextInput placeholder="Cari actor…" aria-label="Filter actor" /><select className="select" aria-label="Filter jenis aksi"><option>Semua aksi</option><option>Solver run</option><option>Approval</option><option>Override</option></select><TextInput type="date" aria-label="Filter tanggal" /></div>{loading ? <LoadingSkeleton rows={4} /> : <AuditTimeline entries={entries} />}</Card>
    </div>
  );
}
