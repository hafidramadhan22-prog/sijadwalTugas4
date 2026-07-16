import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  Database,
  Gauge,
  KeyRound,
  Link2,
  MailPlus,
  Search,
  Server,
  Settings,
  ShieldCheck,
  UserCog,
  Wrench,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { EmptyState, ErrorState, LoadingSkeleton, Toast } from "../../components/feedback";
import { AuditTimeline, StatCard } from "../../components/scheduling";
import { Badge, Button, Card, ConfirmDialog, FormField, PageHeader, TextInput } from "../../components/ui";
import { rolePermissions } from "../../config/access";
import {
  PROVISIONAL_NEGOTIATION_ROUND_LIMIT,
  roleLabels,
} from "../../config/product";
import { mockRequests } from "../../mocks/fixtures";
import { adminService } from "../../services/admin";
import type {
  AuditEntry,
  HealthStatus,
  ManagedUser,
  UserRole,
} from "../../types/domain";
import { formatDateTimeRange } from "../../utils/date";

function UserStatusBadge({ status }: { status: ManagedUser["status"] }) {
  return <Badge tone={status === "active" ? "success" : status === "invited" ? "info" : "neutral"}>{status === "active" ? "Aktif" : status === "invited" ? "Diundang" : "Nonaktif"}</Badge>;
}

function HealthBadge({ status }: { status: HealthStatus["status"] }) {
  const config = {
    operational: ["success", "Operasional"],
    degraded: ["warning", "Terdegradasi"],
    offline: ["error", "Offline"],
    not_configured: ["neutral", "Belum dikonfigurasi"],
  } as const;
  return <Badge tone={config[status][0]}>{config[status][1]}</Badge>;
}

export function AdminDashboardPage() {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [health, setHealth] = useState<HealthStatus[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    Promise.all([adminService.listUsers(), adminService.health()]).then(([userData, healthData]) => { setUsers(userData); setHealth(healthData); }).finally(() => setLoading(false));
  }, []);
  if (loading) return <LoadingSkeleton rows={6} />;
  return (
    <div className="space-y-7">
      <PageHeader eyebrow="Dashboard Admin" title="Selamat datang, Admin" description="Kelola akun dan konfigurasi non-solver. Admin tidak menentukan slot, mengubah score, atau memberi approval jadwal." actions={<Link to="/admin/users"><Button><UserCog size={17} /> Kelola Pengguna</Button></Link>} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Pengguna aktif" value={users.filter((user) => user.status === "active").length} tone="green" />
        <StatCard label="Dosen" value={users.filter((user) => user.role === "lecturer").length} tone="blue" />
        <StatCard label="Koordinator" value={users.filter((user) => user.role === "coordinator").length} tone="amber" />
        <StatCard label="Scheduling request" value={mockRequests.length} tone="slate" />
        <StatCard label="Request error" value={mockRequests.filter((request) => request.status === "error").length} tone="red" />
      </div>
      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <Card>
          <div className="flex items-center justify-between"><div><h2 className="text-lg font-extrabold text-slate-950">Status layanan</h2><p className="mt-1 text-sm text-slate-500">Data demo, bukan monitoring production</p></div><Link to="/admin/system-status" className="text-sm font-bold text-primary">Detail</Link></div>
          <div className="mt-5 divide-y divide-slate-200">{health.map((service) => <div key={service.name} className="flex items-center justify-between gap-4 py-3"><div><p className="text-sm font-bold text-slate-900">{service.name}</p><p className="mt-0.5 text-xs text-slate-500">{service.detail}</p></div><HealthBadge status={service.status} /></div>)}</div>
        </Card>
        <Card>
          <h2 className="text-lg font-extrabold text-slate-950">Aktivitas administrasi</h2>
          <div className="mt-5 space-y-4">{[
            [UserCog, "Role pengguna ditinjau", "15 Jul · Rizal Maulana"],
            [Settings, "Konfigurasi timezone dibuka", "15 Jul · Admin"],
            [Link2, "Status integrasi diperiksa", "14 Jul · Sistem mock"],
          ].map(([Icon, title, detail]) => { const Visual = Icon as typeof UserCog; return <div key={String(title)} className="flex gap-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-700"><Visual size={17} /></span><div><p className="text-sm font-bold text-slate-900">{String(title)}</p><p className="text-xs text-slate-500">{String(detail)}</p></div></div>; })}</div>
        </Card>
      </div>
    </div>
  );
}

export function UsersPage() {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("all");
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => { void adminService.listUsers().then(setUsers).finally(() => setLoading(false)); }, []);
  const visible = useMemo(() => users.filter((user) => (`${user.name} ${user.email}`).toLowerCase().includes(search.toLowerCase()) && (role === "all" || user.role === role)), [users, search, role]);
  return (
    <div className="space-y-7">
      <PageHeader eyebrow="Account management" title="Pengguna" description="Kelola status dan role dengan confirmation gate. Penghapusan permanen tidak disediakan pada prototype." actions={<Button onClick={() => setNotice("Undangan demo belum dikirim. Endpoint backend dan template email belum tersedia.")}><MailPlus size={17} /> Undang pengguna</Button>} />
      {notice && <Toast tone="info">{notice}</Toast>}
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-[1fr_220px]"><label className="relative"><span className="sr-only">Cari pengguna</span><Search className="absolute left-3.5 top-3.5 text-slate-400" size={17} /><TextInput className="pl-10" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nama atau email…" /></label><select className="select" aria-label="Filter role" value={role} onChange={(event) => setRole(event.target.value)}><option value="all">Semua role</option><option value="lecturer">Dosen</option><option value="coordinator">Koordinator</option><option value="admin">Admin</option></select></div>
      {loading ? <LoadingSkeleton rows={6} /> : visible.length === 0 ? <EmptyState title="Pengguna tidak ditemukan" description="Ubah filter atau kata pencarian." /> : (
        <Card className="overflow-hidden p-0"><div className="overflow-x-auto"><table className="w-full min-w-[760px]"><thead className="bg-slate-50 text-left text-xs font-bold uppercase text-slate-500"><tr><th className="px-5 py-3">Pengguna</th><th className="px-5 py-3">Role</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Integrasi</th><th className="px-5 py-3"><span className="sr-only">Tindakan</span></th></tr></thead><tbody className="divide-y divide-slate-200">{visible.map((user) => <tr key={user.id}><td className="px-5 py-4"><p className="text-sm font-bold text-slate-900">{user.name}</p><p className="text-xs text-slate-500">{user.email}</p></td><td className="px-5 py-4"><Badge>{roleLabels[user.role]}</Badge></td><td className="px-5 py-4"><UserStatusBadge status={user.status} /></td><td className="px-5 py-4 text-sm text-slate-600">{user.calendarProvider ?? "—"}</td><td className="px-5 py-4 text-right"><Link to={`/admin/users/${user.id}`} className="inline-flex items-center gap-1 text-sm font-bold text-primary">Detail <ArrowRight size={15} /></Link></td></tr>)}</tbody></table></div></Card>
      )}
    </div>
  );
}

export function UserDetailPage() {
  const { id } = useParams();
  const [user, setUser] = useState<ManagedUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [nextRole, setNextRole] = useState<UserRole | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => { void adminService.getUser(id ?? "").then(setUser).finally(() => setLoading(false)); }, [id]);
  if (loading) return <LoadingSkeleton rows={4} />;
  if (!user) return <ErrorState message="Pengguna tidak ditemukan." />;
  const applyRole = async () => {
    if (!nextRole) return;
    const updated = await adminService.changeRole(user.id, nextRole);
    setUser(updated);
    setMessage("Perubahan role dicatat pada mock lokal. Backend production tetap harus memvalidasi permission dan menulis audit event.");
    setNextRole(null);
  };
  return (
    <div className="space-y-7">
      <PageHeader eyebrow={`Pengguna ${user.id}`} title={user.name} description={user.email} actions={<UserStatusBadge status={user.status} />} />
      {message && <Toast tone="info">{message}</Toast>}
      <div className="grid gap-6 lg:grid-cols-[0.75fr_1.25fr]">
        <Card><span className="mx-auto grid h-20 w-20 place-items-center rounded-3xl bg-primary-soft text-2xl font-black text-primary">{user.name.split(" ").slice(0, 2).map((part) => part[0]).join("")}</span><div className="mt-5 text-center"><h2 className="font-extrabold text-slate-950">{user.name}</h2><p className="mt-1 text-sm text-slate-500">{user.faculty}</p><div className="mt-4"><Badge>{roleLabels[user.role]}</Badge></div></div></Card>
        <div className="space-y-6">
          <Card><h2 className="font-extrabold text-slate-950">Ubah role</h2><p className="mt-2 text-sm leading-6 text-slate-600">Perubahan role memengaruhi menu dan permission prototype. Authorization production wajib diperiksa backend.</p><div className="mt-5 grid gap-3 sm:grid-cols-3">{(["lecturer", "coordinator", "admin"] as UserRole[]).map((roleOption) => <button key={roleOption} type="button" className={`rounded-xl border p-4 text-left transition ${user.role === roleOption ? "border-primary bg-primary-soft" : "border-slate-200 hover:border-slate-300"}`} disabled={user.role === roleOption} onClick={() => setNextRole(roleOption)}><span className="block text-sm font-extrabold">{roleLabels[roleOption]}</span><span className="mt-1 block text-xs text-slate-500">{rolePermissions[roleOption].length} permission UI</span></button>)}</div></Card>
          <Card><h2 className="font-extrabold text-slate-950">Status akun</h2><p className="mt-2 text-sm text-slate-600">Nonaktifkan melalui backend dengan confirmation dan audit. Penghapusan permanen satu klik tidak tersedia.</p><Button variant="secondary" className="mt-4" onClick={() => setMessage("Perubahan status hanya disimulasikan; endpoint backend belum tersedia.")}>{user.status === "active" ? "Nonaktifkan akun" : "Aktifkan akun"}</Button></Card>
        </div>
      </div>
      <ConfirmDialog open={nextRole !== null} title="Konfirmasi perubahan role" description={nextRole ? `Role akan berubah dari ${roleLabels[user.role]} menjadi ${roleLabels[nextRole]}. Navigation dan permission UI berubah; backend production tetap menjadi sumber authorization.` : ""} confirmLabel="Ubah role" tone="warning" onClose={() => setNextRole(null)} onConfirm={() => void applyRole()} />
    </div>
  );
}

export function RolesPage() {
  return (
    <div className="space-y-7">
      <PageHeader eyebrow="RBAC prototype" title="Role & akses" description="Mapping terpusat untuk affordance frontend. Ini bukan pengganti authorization backend." />
      <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-950"><ShieldCheck className="mr-2 inline" size={18} /><strong>Admin tidak otomatis dapat memberi approval jadwal.</strong> Admin juga tidak dapat mengubah score solver, zero double booking, atau availability dosen.</div>
      <div className="grid gap-5 lg:grid-cols-3">{(["lecturer", "coordinator", "admin"] as UserRole[]).map((role) => <Card key={role}><span className="grid h-11 w-11 place-items-center rounded-xl bg-slate-950 text-white"><KeyRound size={19} /></span><h2 className="mt-4 text-lg font-extrabold text-slate-950">{roleLabels[role]}</h2><p className="mt-1 text-xs text-slate-500">{rolePermissions[role].length} permission prototype</p><ul className="mt-5 space-y-2">{rolePermissions[role].map((permission) => <li key={permission} className="rounded-lg bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700">{permission}</li>)}</ul></Card>)}</div>
    </div>
  );
}

export function SettingsPage() {
  const [saved, setSaved] = useState(false);
  return (
    <div className="space-y-7">
      <PageHeader eyebrow="Konfigurasi non-solver" title="Pengaturan sistem" description="Nilai fixture untuk institusi dan UX. Hard constraint zero double booking tidak dapat dikonfigurasi di sini." />
      {saved && <Toast>Perubahan hanya disimpan sebagai simulasi UI; endpoint settings backend belum tersedia.</Toast>}
      <Card><div className="grid gap-6 sm:grid-cols-2"><FormField label="Nama institusi"><TextInput defaultValue="Telkom University" /></FormField><FormField label="Fakultas"><TextInput defaultValue="Fakultas Informatika" /></FormField><FormField label="Program studi"><TextInput defaultValue="S1 Informatika" /></FormField><FormField label="Timezone default"><TextInput defaultValue="Asia/Jakarta" /></FormField><FormField label="Jam kerja default"><TextInput defaultValue="07:00–18:00" /></FormField><FormField label="Durasi slot availability"><TextInput type="number" defaultValue={30} /></FormField></div><Button className="mt-7" onClick={() => setSaved(true)}>Simpan konfigurasi demo</Button></Card>
      <Card className="border-amber-300"><div className="flex items-center gap-3"><AlertTriangle className="text-amber-700" /><div><h2 className="font-extrabold text-slate-950">Konfigurasi menunggu ratifikasi</h2><p className="text-sm text-slate-600">Ditampilkan sebagai provisional, bukan keputusan final.</p></div></div><div className="mt-5 grid gap-4 sm:grid-cols-2">{[
        ["Ronde negosiasi", `Default ${PROVISIONAL_NEGOTIATION_ROUND_LIMIT} (proposal)`],
        ["Urutan relaxation ladder", "R1–R5 (proposal tim)"],
        ["Scope ruangan sidang", "Optional / menunggu keputusan"],
        ["Ownership lintas kelompok", "Availability tetap FR-J8-10"],
      ].map(([label, value]) => <div key={label} className="rounded-xl bg-amber-50 p-4"><p className="text-xs font-bold uppercase text-amber-800">{label}</p><p className="mt-1 text-sm font-semibold text-amber-950">{value}</p><Badge tone="warning">Menunggu keputusan</Badge></div>)}</div></Card>
    </div>
  );
}

export function AcademicPeriodsPage() {
  const periods = [
    ["2026/2027 Ganjil", "3 Agustus – 18 Desember 2026", "Aktif"],
    ["2025/2026 Genap", "19 Januari – 10 Juli 2026", "Selesai"],
  ];
  return (
    <div className="space-y-7"><PageHeader eyebrow="Referensi data" title="Periode akademik" description="Periode digunakan sebagai batas recurrence dan window. Data berikut masih fixture." actions={<Button><CalendarDays size={17} /> Tambah periode</Button>} /><div className="space-y-4">{periods.map(([name, range, status]) => <Card key={name} className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="font-extrabold text-slate-950">{name}</h2><p className="mt-1 text-sm text-slate-500">{range}</p></div><Badge tone={status === "Aktif" ? "success" : "neutral"}>{status}</Badge></Card>)}</div></div>
  );
}

export function IntegrationsPage() {
  const [health, setHealth] = useState<HealthStatus[]>([]);
  useEffect(() => { void adminService.health().then(setHealth); }, []);
  const icons = { API: Server, Solver: Wrench, PostgreSQL: Database, n8n: Activity, "Email / ICS": MailPlus };
  return (
    <div className="space-y-7"><PageHeader eyebrow="Integration registry" title="Integrasi" description="Status mock untuk API, solver, database, orkestrasi, dan notifikasi. Secret tidak disimpan di frontend." actions={<Badge tone="warning">Data demo</Badge>} /><div className="grid gap-5 md:grid-cols-2">{health.map((service) => { const Icon = icons[service.name as keyof typeof icons] ?? Link2; return <Card key={service.name}><div className="flex items-start justify-between gap-4"><span className="grid h-11 w-11 place-items-center rounded-xl bg-slate-100 text-slate-700"><Icon size={19} /></span><HealthBadge status={service.status} /></div><h2 className="mt-4 font-extrabold text-slate-950">{service.name}</h2><p className="mt-2 text-sm leading-6 text-slate-600">{service.detail}</p></Card>; })}</div></div>
  );
}

export function AdminAuditLogsPage() {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  useEffect(() => { void adminService.auditLogs().then(setEntries).finally(() => setLoading(false)); }, []);
  const visible = entries.filter((entry) => `${entry.actor} ${entry.action} ${entry.entity}`.toLowerCase().includes(query.toLowerCase()));
  return (
    <div className="space-y-7"><PageHeader eyebrow="Immutable view" title="Audit log" description="Login, role, konfigurasi, solver run, approval, booking, override, error, dan retry. Frontend tidak menyediakan edit atau hapus." actions={<Badge tone="info">Read-only</Badge>} /><Card><div className="mb-5 grid gap-3 md:grid-cols-4"><TextInput value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Actor / aksi / entity" aria-label="Filter actor atau aksi" /><select className="select" aria-label="Filter jenis aksi"><option>Semua aksi</option><option>Solver run</option><option>Approval</option><option>Override</option></select><TextInput type="date" aria-label="Filter tanggal" /><select className="select" aria-label="Filter status"><option>Semua status</option><option>Success</option><option>Warning</option><option>Error</option></select></div>{loading ? <LoadingSkeleton rows={5} /> : visible.length ? <AuditTimeline entries={visible} /> : <EmptyState title="Audit tidak ditemukan" description="Ubah filter untuk melihat event lain." />}</Card></div>
  );
}

export function SystemStatusPage() {
  const [health, setHealth] = useState<HealthStatus[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => { void adminService.health().then(setHealth).finally(() => setLoading(false)); }, []);
  return (
    <div className="space-y-7"><PageHeader eyebrow="Observability" title="Status sistem" description="Mock monitoring. Production membutuhkan endpoint health yang tervalidasi dan tidak membocorkan secret." actions={<Badge tone="warning">Mock status</Badge>} />{loading ? <LoadingSkeleton rows={5} /> : <div className="space-y-4">{health.map((service) => <Card key={service.name} className="flex flex-col gap-4 sm:flex-row sm:items-center"><span className="grid h-12 w-12 place-items-center rounded-xl bg-slate-100 text-slate-700"><Gauge size={20} /></span><div className="min-w-0 flex-1"><h2 className="font-extrabold text-slate-950">{service.name}</h2><p className="mt-1 text-sm text-slate-600">{service.detail}</p><p className="mt-1 text-xs text-slate-400">Diperiksa {formatDateTimeRange(service.checkedAt, service.checkedAt).replace(/–.* WIB$/, " WIB")}</p></div><HealthBadge status={service.status} /></Card>)}</div>}</div>
  );
}
