import {
  ArrowRight,
  CalendarDays,
  CalendarPlus,
  Download,
  Link2,
  MessageSquareText,
  RefreshCw,
  UserCircle,
  XCircle,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { EmptyState, Toast } from "../../components/feedback";
import { SlotProposalCard, StatCard } from "../../components/scheduling";
import { Badge, Button, Card, ConfirmDialog, FormField, PageHeader } from "../../components/ui";
import { isMockApi, NEGOTIATION_ROUND_LIMIT } from "../../config/product";
import { useAuth } from "../../features/auth/AuthContext";
import { mockInvitations } from "../../mocks/fixtures";
import { telegramService } from "../../services/telegram";
import type { TelegramAccountStatus } from "../../types/domain";
import { formatDateTimeRange, jakartaGreeting } from "../../utils/date";

export function LecturerDashboardPage() {
  const { user } = useAuth();
  const [telegram, setTelegram] = useState<TelegramAccountStatus>({ status: "not_linked" });

  useEffect(() => {
    void telegramService.getStatus().then(setTelegram).catch(() => setTelegram({ status: "error" }));
  }, []);

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Ruang kerja dosen · M1"
        title={`${jakartaGreeting()}, ${user?.name ?? "Bapak/Ibu Dosen"}`}
        description="Tautkan Telegram sekali saja dan lengkapi waktu kosong Anda. Semua perubahan tetap membutuhkan konfirmasi sebelum disimpan."
        actions={<Link to="/lecturer/availability"><Button><CalendarPlus size={17} aria-hidden="true" /> Isi Ketersediaan</Button></Link>}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Fase aktif" value="M1" detail="Input layer & identitas" tone="green" />
        <StatCard label="Telegram" value={telegram.status === "linked" ? "Aktif" : "Belum"} detail={telegram.status === "linked" ? `@${telegram.telegramUsername}` : "Tautkan dari bot"} tone="amber" />
        <StatCard label="Zona waktu" value="WIB" detail="Asia/Jakarta" tone="blue" />
        <StatCard label="Kalender OAuth" value="M5" detail="Belum diaktifkan" tone="slate" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.35fr_0.65fr]">
        <Card>
          <p className="text-xs font-extrabold uppercase tracking-[0.13em] text-primary">Langkah utama</p>
          <h2 className="mt-3 text-xl font-black text-slate-950">Tandai waktu kosong untuk pekan aktif</h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">Kisi ketersediaan mendukung klik, seret, touch, dan keyboard. Slot sibuk tetap terlihat dan hanya dapat dioverride dengan persetujuan eksplisit.</p>
          <Link to="/lecturer/availability" className="button-primary mt-6 inline-flex">Buka form ketersediaan <ArrowRight size={16} /></Link>
        </Card>

        <div className="space-y-6">
          <Card className="border-red-100 bg-red-50/40">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary-soft text-primary"><Link2 size={19} aria-hidden="true" /></span>
            <h2 className="mt-4 font-extrabold text-slate-950">{telegram.status === "linked" ? "Telegram sudah tertaut" : "Telegram belum tertaut"}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">{telegram.status === "linked" ? `Pesan dari @${telegram.telegramUsername} dapat diteruskan melalui layanan penjadwalan.` : "Buka tautan sekali pakai dari bot untuk memverifikasi identitas kampus."}</p>
            <Link to="/lecturer/profile" className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-primary">Kelola tautan <ArrowRight size={15} /></Link>
          </Card>
          <Card>
            <div className="flex items-center justify-between"><div><p className="text-xs font-bold uppercase text-slate-500">Integrasi kalender</p><p className="mt-2 font-extrabold text-slate-950">Microsoft utama · Google sekunder</p></div><Badge tone="warning">M5</Badge></div>
            <p className="mt-3 text-xs leading-5 text-slate-500">Belum terhubung. Izin kalender akan diminta terpisah ketika fitur M5 aktif.</p>
          </Card>
        </div>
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
          <div><p className="text-xs font-bold uppercase text-slate-500">Ronde negosiasi</p><p className="mt-2 text-sm font-bold text-slate-900">1 / {NEGOTIATION_ROUND_LIMIT} <Badge tone="success">Locked</Badge></p></div>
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
  const [telegram, setTelegram] = useState<TelegramAccountStatus>({ status: "not_linked" });
  const [revokeOpen, setRevokeOpen] = useState(false);

  useEffect(() => {
    void telegramService.getStatus().then(setTelegram).catch(() => setTelegram({ status: "error" }));
  }, []);

  const revoke = async () => {
    setRevokeOpen(false);
    try {
      setTelegram(await telegramService.revoke());
      setNotice("Tautan Telegram telah dicabut. Gunakan tautan baru dari bot untuk menautkan ulang.");
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : "Tautan belum dapat dicabut.");
    }
  };

  return (
    <div className="space-y-7">
      <PageHeader eyebrow="Akun dosen · M1" title="Profil & tautan" description="Identitas berasal dari sesi aktif. Telegram ditautkan satu kali melalui token yang singkat dan sekali pakai." />
      <div className="grid gap-6 lg:grid-cols-[0.7fr_1.3fr]">
        <Card className="text-center"><span className="mx-auto grid h-20 w-20 place-items-center rounded-3xl bg-primary-soft text-2xl font-black text-primary"><UserCircle size={36} /></span><h2 className="mt-4 text-lg font-extrabold text-slate-950">{user?.name}</h2><p className="mt-1 text-sm text-slate-500">{user?.email}</p><div className="mt-3"><Badge tone={isMockApi ? "warning" : "success"}>{isMockApi ? "Mode demo" : "Identitas terverifikasi"}</Badge></div></Card>
        <div className="space-y-6">
          <Card><h2 className="font-extrabold text-slate-950">Informasi akademik</h2><dl className="mt-5 grid gap-4 sm:grid-cols-2"><div><dt className="text-xs font-bold uppercase text-slate-500">Fakultas</dt><dd className="mt-1 text-sm font-semibold">{user?.faculty}</dd></div><div><dt className="text-xs font-bold uppercase text-slate-500">Program studi</dt><dd className="mt-1 text-sm font-semibold">{user?.studyProgram}</dd></div></dl></Card>
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><Link2 size={20} className="text-primary" /><div><h2 className="font-extrabold text-slate-950">Telegram</h2><p className="text-xs text-slate-500">Penautan akun satu kali</p></div></div><Badge tone={telegram.status === "linked" ? "success" : telegram.status === "error" ? "error" : "warning"}>{telegram.status === "linked" ? "Tertaut" : telegram.status === "error" ? "Perlu perhatian" : "Belum tertaut"}</Badge></div>
            <p className="mt-4 text-sm leading-6 text-slate-600">{telegram.status === "linked" ? `Akun @${telegram.telegramUsername} tertaut. Chat hanya menjadi jalur input; setiap write tetap menunggu konfirmasi.` : "Kirim pesan ke bot lalu buka tautan sekali pakai untuk menghubungkan identitas Telegram dengan akun kampus."}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {telegram.status === "linked" ? <Button variant="danger" onClick={() => setRevokeOpen(true)}>Cabut tautan</Button> : isMockApi ? <Link to="/link/telegram?token=demo-link-valid" className="button-secondary">Buka tautan demo</Link> : <Badge tone="info">Gunakan tautan dari bot</Badge>}
            </div>
          </Card>
          <Card><div className="flex items-center justify-between gap-3"><div className="flex items-center gap-3"><CalendarDays size={20} className="text-primary" /><div><h2 className="font-extrabold text-slate-950">Kalender Microsoft / Google</h2><p className="text-xs text-slate-500">Calendar OAuth · M5</p></div></div><Badge tone="warning">Belum aktif</Badge></div><p className="mt-4 text-sm leading-6 text-slate-600">Ketika aktif, sistem membaca status sibuk/kosong dan judul acara. Judul disimpan terenkripsi, tidak ditampilkan, dan hanya dipakai untuk klasifikasi. Memutus tautan menghapus data kalender tersinkron; fakta audit tetap ada.</p><Button variant="secondary" className="mt-4" onClick={() => setNotice("Integrasi kalender dijadwalkan pada M5 dan belum meminta izin apa pun pada M1.")}>Pelajari status</Button></Card>
        </div>
      </div>
      {notice && <Toast tone="info">{notice}</Toast>}
      <ConfirmDialog open={revokeOpen} title="Cabut tautan Telegram?" description="Bot tidak lagi dapat mengaitkan pesan baru dengan akun dosen ini. Riwayat audit penautan tetap tersimpan tanpa mengubah data jadwal." confirmLabel="Cabut tautan" tone="danger" onClose={() => setRevokeOpen(false)} onConfirm={() => void revoke()} />
    </div>
  );
}
