import {
  ArrowRight,
  CalendarCheck,
  CalendarDays,
  CalendarPlus,
  Clock3,
  Download,
  Inbox,
  Link2,
  MessageSquareText,
  RefreshCw,
  UserCircle,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { EmptyState, Toast } from "../../components/feedback";
import { SlotProposalCard, StatCard } from "../../components/scheduling";
import { Badge, Button, Card, ConfirmDialog, FormField, PageHeader } from "../../components/ui";
import { PROVISIONAL_NEGOTIATION_ROUND_LIMIT } from "../../config/product";
import { useAuth } from "../../features/auth/AuthContext";
import { mockAvailability, mockInvitations } from "../../mocks/fixtures";
import { formatDateTimeRange } from "../../utils/date";

export function LecturerDashboardPage() {
  const selectedSlots = mockAvailability.filter(
    (interval) => interval.kind === "available" || interval.kind === "override_available",
  ).length;
  const needsResponse = mockInvitations.filter((invitation) => invitation.status === "needs_response").length;

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Dashboard Dosen"
        title="Selamat datang, Dosen"
        description="Lengkapi ketersediaan dan respons proposal yang menunggu Anda. Hanya tindakan milik akun ini yang tersedia."
        actions={<Link to="/lecturer/availability"><Button><CalendarPlus size={17} aria-hidden="true" /> Isi Ketersediaan</Button></Link>}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Slot pekan ini" value={selectedSlots * 2} detail="30 menit per slot" tone="green" />
        <StatCard label="Perlu direspons" value={needsResponse} detail="Sebelum batas waktu" tone="amber" />
        <StatCard label="Menunggu konfirmasi" value={1} detail="Peserta lain belum lengkap" tone="blue" />
        <StatCard label="Jadwal terkonfirmasi" value={2} detail="7 hari ke depan" tone="slate" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.35fr_0.65fr]">
        <Card>
          <div className="flex items-center justify-between gap-4">
            <div><h2 className="text-lg font-extrabold text-slate-950">Perlu tindakan Anda</h2><p className="mt-1 text-sm text-slate-500">Proposal belum akan dibooking sebelum konfirmasi.</p></div>
            <Link to="/lecturer/invitations" className="text-sm font-bold text-primary">Lihat semua</Link>
          </div>
          <div className="mt-5 space-y-3">
            {mockInvitations.filter((invitation) => invitation.status === "needs_response").map((invitation) => (
              <Link key={invitation.id} to={`/lecturer/invitations/${invitation.id}`} className="flex items-center gap-4 rounded-2xl border border-slate-200 p-4 transition hover:border-red-200 hover:bg-red-50/30">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-amber-50 text-amber-800"><Clock3 size={20} aria-hidden="true" /></span>
                <span className="min-w-0 flex-1"><strong className="block truncate text-sm text-slate-900">{invitation.title}</strong><span className="mt-1 block text-xs text-slate-500">Diajukan {invitation.requester} · 3 opsi</span></span>
                <ArrowRight size={17} className="text-slate-400" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </Card>

        <div className="space-y-6">
          <Card className="border-red-100 bg-red-50/40">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary-soft text-primary"><CalendarCheck size={19} aria-hidden="true" /></span>
            <h2 className="mt-4 font-extrabold text-slate-950">Ketersediaan belum lengkap</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">Tambahkan slot Jumat agar solver memiliki lebih banyak alternatif.</p>
            <Link to="/lecturer/availability" className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-primary">Lengkapi sekarang <ArrowRight size={15} /></Link>
          </Card>
          <Card>
            <div className="flex items-center justify-between"><div><p className="text-xs font-bold uppercase text-slate-500">Integrasi kalender</p><p className="mt-2 font-extrabold text-slate-950">Google Calendar</p></div><Badge tone="success">Tersambung</Badge></div>
            <p className="mt-3 text-xs leading-5 text-slate-500">Free/busy-only · sinkron terakhir 16 Jul, 08.00 WIB.</p>
          </Card>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Link to="/lecturer/invitations" className="button-secondary"><Inbox size={17} /> Lihat Undangan</Link>
        <Link to="/lecturer/schedule" className="button-secondary"><CalendarDays size={17} /> Lihat Jadwal Saya</Link>
      </div>
    </div>
  );
}

export function InvitationsPage() {
  const [filter, setFilter] = useState<"all" | "needs_response" | "confirmed">("all");
  const visible = mockInvitations.filter((invitation) => filter === "all" || invitation.status === filter);
  return (
    <div className="space-y-7">
      <PageHeader eyebrow="Proposal jadwal" title="Undangan" description="Respons hanya berlaku untuk kehadiran dan preferensi milik Anda sendiri." />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter undangan">
        {(["all", "needs_response", "confirmed"] as const).map((value) => (
          <Button key={value} variant={filter === value ? "primary" : "secondary"} onClick={() => setFilter(value)}>{value === "all" ? "Semua" : value === "needs_response" ? "Perlu respons" : "Terkonfirmasi"}</Button>
        ))}
      </div>
      {visible.length === 0 ? (
        <EmptyState title="Tidak ada undangan" description="Tidak ada undangan pada filter ini. Proposal baru akan muncul ketika solver dan pemohon mengirimkannya." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {visible.map((invitation) => (
            <Card key={invitation.id}>
              <div className="flex items-start justify-between gap-3"><Badge tone={invitation.status === "needs_response" ? "warning" : "success"}>{invitation.status === "needs_response" ? "Perlu respons" : "Terkonfirmasi"}</Badge><span className="text-xs text-slate-500">Batas {formatDateTimeRange(invitation.deadline, invitation.deadline).replace(/–.* WIB$/, " WIB")}</span></div>
              <h2 className="mt-4 font-extrabold text-slate-950">{invitation.title}</h2>
              <p className="mt-2 text-sm text-slate-500">Pemohon: {invitation.requester} · {invitation.proposals.length} proposal</p>
              <Link to={`/lecturer/invitations/${invitation.id}`} className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-primary">Lihat detail <ArrowRight size={16} /></Link>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function InvitationDetailPage() {
  const { id } = useParams();
  const invitation = mockInvitations.find((item) => item.id === id) ?? mockInvitations[0];
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [declineReason, setDeclineReason] = useState("");
  const [preference, setPreference] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  return (
    <div className="space-y-7">
      <PageHeader eyebrow="Undangan detail" title={invitation.title} description={`Diajukan oleh ${invitation.requester}. Pilih opsi, tolak dengan alasan, atau kirim preferensi untuk re-solve.`} />
      <Card>
        <div className="grid gap-5 sm:grid-cols-3">
          <div><p className="text-xs font-bold uppercase text-slate-500">Batas respons</p><p className="mt-2 text-sm font-bold text-slate-900">{formatDateTimeRange(invitation.deadline, invitation.deadline).replace(/–.* WIB$/, " WIB")}</p></div>
          <div><p className="text-xs font-bold uppercase text-slate-500">Status peserta lain</p><p className="mt-2"><Badge tone={invitation.otherParticipantStatus === "confirmed" ? "success" : "warning"}>{invitation.otherParticipantStatus === "confirmed" ? "Sudah konfirmasi" : "Menunggu"}</Badge></p></div>
          <div><p className="text-xs font-bold uppercase text-slate-500">Ronde negosiasi</p><p className="mt-2 text-sm font-bold text-slate-900">1 / {PROVISIONAL_NEGOTIATION_ROUND_LIMIT} <Badge tone="warning">Provisional</Badge></p></div>
        </div>
      </Card>

      <div className="space-y-5">
        {invitation.proposals.map((proposal) => (
          <SlotProposalCard key={proposal.id} proposal={proposal} selectLabel="Terima opsi ini" onSelect={() => { setSelectedId(proposal.id); setConfirmOpen(true); }} />
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <div className="flex items-center gap-3"><MessageSquareText className="text-primary" size={20} /><h2 className="font-extrabold text-slate-950">Ajukan preferensi lain</h2></div>
          <p className="mt-2 text-sm leading-6 text-slate-600">Preferensi akan dikirim sebagai constraint tambahan ke API untuk re-solve. Frontend tidak mencari slot.</p>
          <FormField label="Preferensi tambahan">
            <textarea className="input mt-4 min-h-24" value={preference} onChange={(event) => setPreference(event.target.value)} placeholder="Contoh: Kamis depan pukul 08.00–11.00 saya tersedia." />
          </FormField>
          <Button className="mt-4" disabled={!preference.trim()} onClick={() => { setMessage("Preferensi tersimpan pada mock. Endpoint re-solve production belum terhubung."); setPreference(""); }}><RefreshCw size={16} /> Minta pencarian ulang</Button>
        </Card>
        <Card>
          <div className="flex items-center gap-3"><XCircle className="text-red-700" size={20} /><h2 className="font-extrabold text-slate-950">Tolak undangan</h2></div>
          <FormField label="Alasan penolakan" required>
            <textarea className="input mt-4 min-h-24" value={declineReason} onChange={(event) => setDeclineReason(event.target.value)} placeholder="Berikan alasan agar pemohon dapat menyesuaikan request." />
          </FormField>
          <Button variant="danger" className="mt-4" disabled={!declineReason.trim()} onClick={() => { setMessage("Penolakan dicatat pada mock untuk akun Anda. Belum ada data production yang diubah."); setDeclineReason(""); }}>Tolak dengan alasan</Button>
        </Card>
      </div>
      {message && <Toast tone="info">{message}</Toast>}
      <ConfirmDialog
        open={confirmOpen}
        title="Konfirmasi pilihan jadwal"
        description="Anda hanya mengonfirmasi kehadiran milik sendiri. Booking belum terjadi sampai seluruh gate yang diwajibkan terpenuhi."
        confirmLabel="Ya, terima opsi"
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => { setConfirmOpen(false); setMessage(`Opsi ${selectedId ?? ""} dikonfirmasi pada mock. Menunggu gate peserta lain.`); }}
      />
    </div>
  );
}

export function LecturerSchedulePage() {
  const [filter, setFilter] = useState("all");
  const schedules = [
    { id: "s1", title: "Rapat Prodi", type: "structural", status: "confirmed", start: "2026-07-20T13:00:00+07:00", end: "2026-07-20T15:00:00+07:00", location: "Ruang Rapat Lt. 2" },
    { id: "s2", title: "Meeting Persiapan Akreditasi", type: "meeting", status: "tentative", start: "2026-07-21T09:00:00+07:00", end: "2026-07-21T10:00:00+07:00", location: "Microsoft Teams" },
    { id: "s3", title: "Sidang TA Rizky Pratama", type: "defense", status: "confirmed", start: "2026-07-23T10:00:00+07:00", end: "2026-07-23T12:00:00+07:00", location: "Ruang C201" },
  ];
  const visible = schedules.filter((item) => filter === "all" || item.type === filter);
  return (
    <div className="space-y-7">
      <PageHeader eyebrow="Agenda pribadi" title="Jadwal saya" description="Agenda fixture terkonfirmasi dan tentative untuk akun Anda. Unduhan ICS memerlukan endpoint backend." />
      <div className="flex flex-wrap gap-2">
        {[ ["all", "Semua"], ["structural", "Struktural"], ["meeting", "Meeting"], ["defense", "Sidang"] ].map(([value, label]) => <Button key={value} variant={filter === value ? "primary" : "secondary"} onClick={() => setFilter(value)}>{label}</Button>)}
      </div>
      {visible.length === 0 ? <EmptyState title="Belum ada jadwal" description="Jadwal yang telah melewati gate konfirmasi akan muncul di sini." /> : (
        <div className="space-y-3">
          {visible.map((item) => (
            <Card key={item.id} className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary"><CalendarDays size={20} /></span>
              <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h2 className="font-extrabold text-slate-950">{item.title}</h2><Badge tone={item.status === "confirmed" ? "success" : "warning"}>{item.status === "confirmed" ? "Confirmed" : "Tentative"}</Badge></div><p className="mt-1 text-sm text-slate-600">{formatDateTimeRange(item.start, item.end)} · {item.location}</p></div>
              <Button variant="secondary" disabled title="Endpoint ICS belum tersedia"><Download size={16} /> ICS</Button>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function LecturerProfilePage() {
  const { user } = useAuth();
  const [notice, setNotice] = useState<string | null>(null);
  return (
    <div className="space-y-7">
      <PageHeader eyebrow="Akun dosen" title="Profil" description="Informasi identitas fixture dan status integrasi milik akun aktif." />
      <div className="grid gap-6 lg:grid-cols-[0.7fr_1.3fr]">
        <Card className="text-center"><span className="mx-auto grid h-20 w-20 place-items-center rounded-3xl bg-primary-soft text-2xl font-black text-primary"><UserCircle size={36} /></span><h2 className="mt-4 text-lg font-extrabold text-slate-950">{user?.name}</h2><p className="mt-1 text-sm text-slate-500">{user?.email}</p><Badge tone="success">Akun demo aktif</Badge></Card>
        <div className="space-y-6">
          <Card><h2 className="font-extrabold text-slate-950">Informasi akademik</h2><dl className="mt-5 grid gap-4 sm:grid-cols-2"><div><dt className="text-xs font-bold uppercase text-slate-500">Fakultas</dt><dd className="mt-1 text-sm font-semibold">{user?.faculty}</dd></div><div><dt className="text-xs font-bold uppercase text-slate-500">Program studi</dt><dd className="mt-1 text-sm font-semibold">{user?.studyProgram}</dd></div></dl></Card>
          <Card><div className="flex items-center justify-between"><div className="flex items-center gap-3"><Link2 size={20} className="text-primary" /><div><h2 className="font-extrabold text-slate-950">Google Calendar</h2><p className="text-xs text-slate-500">Free/busy-only</p></div></div><Badge tone="success">Tersambung</Badge></div><p className="mt-4 text-sm leading-6 text-slate-600">Judul dan isi acara tidak dibaca. Memutus integrasi production akan menghapus data sinkron per sumber, sedangkan fakta audit tetap ada.</p><Button variant="secondary" className="mt-4" onClick={() => setNotice("Disconnect belum dijalankan. Endpoint OAuth backend belum tersedia.")}>Kelola integrasi</Button></Card>
        </div>
      </div>
      {notice && <Toast tone="info">{notice}</Toast>}
    </div>
  );
}
