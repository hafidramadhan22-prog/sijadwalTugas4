import {
  CalendarCheck2,
  CalendarDays,
  CalendarPlus,
  Check,
  Clock3,
  Copy,
  Link2,
  Mail,
  MapPin,
  Plus,
  Send,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  CalendarPreviewCard,
  EventCard,
  EventStatusBadge,
  ResponseBadge,
  formatEventDate,
} from "../../components/events";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  Toast,
} from "../../components/feedback";
import {
  Badge,
  Button,
  Card,
  FormField,
  PageHeader,
  TextInput,
} from "../../components/ui";
import { useAuth } from "../../features/auth/AuthContext";
import { mockUsers } from "../../mocks/fixtures";
import { eventsService } from "../../services/events";
import { telegramService } from "../../services/telegram";
import type {
  AcademicEvent,
  CalendarPreview,
  EventCreateInput,
  EventParticipant,
  ManagedUser,
  TelegramAccountStatus,
} from "../../types/domain";

function calendarPreview(event: AcademicEvent): CalendarPreview {
  return {
    title: event.title,
    description: event.agenda,
    date: event.date,
    startTime: event.startTime,
    endTime: event.endTime,
    location: event.location,
    participantNames: [
      event.createdBy.name,
      ...event.participants.map((participant) => participant.name),
    ],
  };
}

function useMyEvents() {
  const { user } = useAuth();
  const [events, setEvents] = useState<AcademicEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      setEvents(await eventsService.listForUser(user));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Event belum dapat dimuat.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reload();
    // User hanya berubah ketika sesi diganti.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  return { user, events, loading, error, reload };
}

export function LecturerDashboardPage() {
  const { user, events, loading, error, reload } = useMyEvents();
  const created = events.filter((event) => event.createdBy.id === user?.id);
  const invitations = events.filter((event) =>
    event.participants.some(
      (participant) =>
        participant.email === user?.email && participant.response === "pending",
    ),
  );
  const confirmed = events.filter((event) => event.status === "confirmed");

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Ruang kerja dosen"
        title={`Selamat datang, ${user?.name ?? "Dosen"}`}
        description="Buat event, tambahkan peserta, lalu pantau responsnya dalam satu alur sederhana."
        actions={
          <Link to="/lecturer/events/new">
            <Button><CalendarPlus size={17} aria-hidden="true" /> Buat Event</Button>
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ["Event dibuat", created.length, CalendarPlus],
          ["Undangan baru", invitations.length, Mail],
          ["Sudah diterima", confirmed.length, CalendarCheck2],
        ].map(([label, value, Icon]) => {
          const Visual = Icon as typeof CalendarPlus;
          return (
            <Card key={String(label)}>
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary-soft text-primary">
                <Visual size={18} aria-hidden="true" />
              </span>
              <p className="mt-5 text-3xl font-black text-slate-950">{String(value)}</p>
              <p className="mt-1 text-sm font-semibold text-slate-500">{String(label)}</p>
            </Card>
          );
        })}
      </div>

      <section>
        <div className="mb-4 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-black text-slate-950">Event terdekat</h2>
            <p className="mt-1 text-sm text-slate-500">Semua aktivitas yang Anda buat atau terima.</p>
          </div>
          <Link to="/lecturer/events" className="text-sm font-bold text-primary">Lihat semua</Link>
        </div>
        {loading ? (
          <LoadingSkeleton rows={3} />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void reload()} />
        ) : events.length === 0 ? (
          <EmptyState title="Belum ada event" description="Buat event pertama dan tambahkan peserta yang ingin Anda undang." />
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {events.slice(0, 4).map((event) => (
              <EventCard key={event.id} event={event} to={`/lecturer/events/${event.id}`} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function LecturerEventsPage() {
  const { user, events, loading, error, reload } = useMyEvents();
  const created = events.filter((event) => event.createdBy.id === user?.id);

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Event saya"
        title="Event yang Anda buat"
        description="Buat, bagikan, dan lihat respons peserta tanpa alur yang rumit."
        actions={
          <Link to="/lecturer/events/new"><Button><Plus size={17} /> Event Baru</Button></Link>
        }
      />
      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void reload()} />
      ) : created.length === 0 ? (
        <EmptyState
          title="Belum ada event"
          description="Mulai dengan nama, agenda, waktu, dan peserta."
          action={<Link to="/lecturer/events/new"><Button>Buat Event</Button></Link>}
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {created.map((event) => (
            <EventCard key={event.id} event={event} to={`/lecturer/events/${event.id}`} />
          ))}
        </div>
      )}
    </div>
  );
}

interface EventFormState {
  title: string;
  agenda: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
}

const initialEventForm: EventFormState = {
  title: "",
  agenda: "",
  date: "2026-08-05",
  startTime: "09:00",
  endTime: "10:00",
  location: "",
};

export function NewLecturerEventPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(initialEventForm);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guests, setGuests] = useState<Array<{ name: string; email: string }>>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const directory = mockUsers.filter(
    (item): item is ManagedUser => item.role === "lecturer" && item.id !== user?.id,
  );
  const participantCount = selectedIds.length + guests.length;

  const toggleLecturer = (id: string) => {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  };

  const addGuest = () => {
    const email = guestEmail.trim().toLowerCase();
    const name = guestName.trim();
    if (!name || !/^\S+@\S+\.\S+$/.test(email)) {
      setErrors((current) => ({ ...current, guest: "Isi nama dan email peserta yang valid." }));
      return;
    }
    if (guests.some((item) => item.email === email)) {
      setErrors((current) => ({ ...current, guest: "Email peserta sudah ditambahkan." }));
      return;
    }
    setGuests((current) => [...current, { name, email }]);
    setGuestName("");
    setGuestEmail("");
    setErrors((current) => ({ ...current, guest: "" }));
  };

  const validate = () => {
    const next: Record<string, string> = {};
    if (!form.title.trim()) next.title = "Nama event wajib diisi.";
    if (!form.agenda.trim()) next.agenda = "Agenda membantu peserta memahami tujuan event.";
    if (!form.date) next.date = "Tanggal wajib dipilih.";
    if (!form.startTime || !form.endTime || form.endTime <= form.startTime) {
      next.time = "Jam selesai harus lebih akhir dari jam mulai.";
    }
    if (!form.location.trim()) next.location = "Lokasi atau media pertemuan wajib diisi.";
    if (participantCount === 0) next.participants = "Tambahkan minimal satu peserta.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async () => {
    if (!user || !validate()) return;
    setSubmitting(true);
    const selected = directory
      .filter((item) => selectedIds.includes(item.id))
      .map((item) => ({ name: item.name, email: item.email }));
    const input: EventCreateInput = {
      ...form,
      title: form.title.trim(),
      agenda: form.agenda.trim(),
      location: form.location.trim(),
      participants: [...selected, ...guests],
    };
    try {
      const event = await eventsService.create(input, user);
      navigate(`/lecturer/events/${event.id}`, { replace: true });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Buat event"
        title="Satu form, langsung bagikan"
        description="Seperti pola sederhana crab.fit: tentukan event, pilih waktu, lalu tambahkan orang yang perlu hadir."
        actions={<Badge tone="warning">Demo frontend</Badge>}
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="space-y-6">
          <FormField label="Nama event" required error={errors.title}>
            <TextInput value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="Contoh: Review progres SiTa" />
          </FormField>
          <FormField label="Agenda" required hint="Akan tampil pada deskripsi kalender" error={errors.agenda}>
            <textarea className="input min-h-28 resize-y" value={form.agenda} onChange={(event) => setForm({ ...form, agenda: event.target.value })} placeholder="Tuliskan tujuan dan hal yang akan dibahas." />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Tanggal" required error={errors.date}>
              <TextInput type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} />
            </FormField>
            <FormField label="Mulai" required error={errors.time}>
              <TextInput type="time" value={form.startTime} onChange={(event) => setForm({ ...form, startTime: event.target.value })} />
            </FormField>
            <FormField label="Selesai" required>
              <TextInput type="time" value={form.endTime} onChange={(event) => setForm({ ...form, endTime: event.target.value })} />
            </FormField>
          </div>
          <FormField label="Lokasi atau media" required error={errors.location}>
            <TextInput value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} placeholder="Ruang rapat atau link pertemuan" />
          </FormField>

          <fieldset>
            <legend className="text-sm font-bold text-slate-800">Tambahkan peserta <span className="text-primary">*</span></legend>
            <p className="mt-1 text-xs text-slate-500">Pilih dosen dari daftar atau tambahkan email secara manual.</p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {directory.map((item) => {
                const selected = selectedIds.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleLecturer(item.id)}
                    className={`flex items-center gap-3 rounded-xl border p-3 text-left transition ${selected ? "border-primary bg-primary-soft" : "border-slate-200 hover:border-red-200"}`}
                  >
                    <span className={`grid h-9 w-9 place-items-center rounded-lg text-xs font-black ${selected ? "bg-primary text-white" : "bg-slate-100 text-slate-600"}`}>
                      {selected ? <Check size={16} /> : item.lecturerCode}
                    </span>
                    <span className="min-w-0">
                      <strong className="block truncate text-sm text-slate-900">{item.name}</strong>
                      <span className="block truncate text-xs text-slate-500">{item.email}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_1.2fr_auto]">
              <TextInput aria-label="Nama peserta tambahan" value={guestName} onChange={(event) => setGuestName(event.target.value)} placeholder="Nama peserta" />
              <TextInput aria-label="Email peserta tambahan" type="email" value={guestEmail} onChange={(event) => setGuestEmail(event.target.value)} placeholder="email@telkomuniversity.ac.id" />
              <Button type="button" variant="secondary" onClick={addGuest}><UserPlus size={16} /> Tambah</Button>
            </div>
            {(errors.participants || errors.guest) && <p className="mt-2 text-xs font-semibold text-red-700" role="alert">{errors.participants || errors.guest}</p>}
            {guests.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {guests.map((guest) => (
                  <span key={guest.email} className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700">
                    {guest.name}
                    <button type="button" aria-label={`Hapus ${guest.name}`} onClick={() => setGuests((current) => current.filter((item) => item.email !== guest.email))}><X size={13} /></button>
                  </span>
                ))}
              </div>
            )}
          </fieldset>

          <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end">
            <Link to="/lecturer/events"><Button variant="secondary">Batal</Button></Link>
            <Button disabled={submitting} onClick={() => void submit()}>
              <Send size={17} /> {submitting ? "Membuat event…" : `Buat & Undang ${participantCount} Peserta`}
            </Button>
          </div>
        </Card>

        <aside className="space-y-4">
          <Card>
            <p className="text-xs font-extrabold uppercase tracking-[0.12em] text-primary">Alur sederhana</p>
            <ol className="mt-4 space-y-4 text-sm text-slate-600">
              {["Isi event dan agenda", "Tambahkan peserta", "Peserta menerima atau menolak", "Event siap ditambahkan ke kalender"].map((item, index) => (
                <li key={item} className="flex gap-3">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-slate-950 text-xs font-black text-white">{index + 1}</span>
                  <span className="pt-1">{item}</span>
                </li>
              ))}
            </ol>
          </Card>
          <Toast tone="info">Data demo tersimpan pada browser ini. Tidak ada undangan, Telegram, atau kalender yang benar-benar dikirim.</Toast>
        </aside>
      </div>
    </div>
  );
}

export function LecturerEventDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [event, setEvent] = useState<AcademicEvent | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    void eventsService
      .get(id ?? "")
      .then(setEvent)
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Event belum dapat dimuat."))
      .finally(() => setLoading(false));
  }, [id]);

  const copyLink = async () => {
    const link = `${window.location.origin}/lecturer/events/${event?.id ?? ""}`;
    try {
      await navigator.clipboard.writeText(link);
      setNotice("Tautan demo berhasil disalin.");
    } catch {
      setNotice(`Tautan demo: ${link}`);
    }
  };

  const simulateAccept = async (participant: EventParticipant) => {
    if (!event) return;
    setEvent(await eventsService.simulateParticipantAccept(event.id, participant.id));
    setNotice(`${participant.name} menerima undangan dalam simulasi demo.`);
  };

  if (loading) return <LoadingSkeleton rows={4} />;
  if (error || !event) return <ErrorState message={error ?? "Event tidak ditemukan."} />;

  const isCreator = event.createdBy.id === user?.id;

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow={isCreator ? "Event yang Anda buat" : "Undangan event"}
        title={event.title}
        description={event.agenda}
        actions={<EventStatusBadge status={event.status} />}
      />
      {notice && <Toast>{notice}</Toast>}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <Card>
          <div className="grid gap-5 sm:grid-cols-2">
            <div><p className="text-xs font-bold uppercase text-slate-400">Tanggal</p><p className="mt-1 font-bold text-slate-900">{formatEventDate(event.date)}</p></div>
            <div><p className="text-xs font-bold uppercase text-slate-400">Waktu</p><p className="mt-1 font-bold text-slate-900">{event.startTime}–{event.endTime} WIB</p></div>
            <div><p className="text-xs font-bold uppercase text-slate-400">Lokasi</p><p className="mt-1 font-bold text-slate-900">{event.location}</p></div>
            <div><p className="text-xs font-bold uppercase text-slate-400">Dibuat oleh</p><p className="mt-1 font-bold text-slate-900">{event.createdBy.name}</p></div>
          </div>
          <div className="mt-6 border-t border-slate-200 pt-6">
            <p className="text-xs font-bold uppercase text-slate-400">Agenda</p>
            <p className="mt-2 whitespace-pre-line text-sm leading-7 text-slate-700">{event.agenda}</p>
          </div>
          {isCreator && (
            <div className="mt-6 flex flex-wrap gap-3 border-t border-slate-200 pt-6">
              <Button onClick={() => void copyLink()}><Copy size={16} /> Salin Tautan Undangan</Button>
              <Link to="/lecturer/events"><Button variant="secondary">Kembali</Button></Link>
            </div>
          )}
        </Card>

        <Card>
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-black text-slate-950">Peserta</h2>
              <p className="mt-1 text-xs text-slate-500">{event.participants.length} orang diundang</p>
            </div>
            <Users size={21} className="text-primary" />
          </div>
          <ul className="mt-5 space-y-3">
            {event.participants.map((participant) => (
              <li key={participant.id} className="rounded-xl border border-slate-200 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0"><p className="truncate text-sm font-bold text-slate-900">{participant.name}</p><p className="truncate text-xs text-slate-500">{participant.email}</p></div>
                  <ResponseBadge response={participant.response} />
                </div>
                {isCreator && participant.response === "pending" && (
                  <button type="button" className="mt-3 text-xs font-bold text-primary underline" onClick={() => void simulateAccept(participant)}>
                    Simulasikan peserta menerima
                  </button>
                )}
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {event.status === "confirmed" && <CalendarPreviewCard preview={calendarPreview(event)} />}
    </div>
  );
}

export function LecturerInvitationsPage() {
  const { user, events, loading, error, reload } = useMyEvents();
  const [notice, setNotice] = useState<string | null>(null);
  const invitations = events.filter(
    (event) =>
      event.createdBy.id !== user?.id &&
      event.participants.some((participant) => participant.email === user?.email),
  );

  const respond = async (event: AcademicEvent, accepted: boolean) => {
    if (!user) return;
    await eventsService.respond(event.id, user.email, accepted ? "accepted" : "declined");
    setNotice(accepted ? "Undangan diterima. Preview kalender sekarang tersedia." : "Respons tidak bisa hadir sudah disimpan pada demo.");
    await reload();
  };

  return (
    <div className="space-y-7">
      <PageHeader eyebrow="Undangan" title="Event yang mengundang Anda" description="Baca agenda, pilih respons, lalu lihat bentuk event yang nantinya dikirim ke kalender." />
      {notice && <Toast>{notice}</Toast>}
      {loading ? <LoadingSkeleton rows={3} /> : error ? <ErrorState message={error} /> : invitations.length === 0 ? (
        <EmptyState title="Belum ada undangan" description="Undangan dari dosen lain akan tampil di sini." />
      ) : (
        <div className="space-y-5">
          {invitations.map((event) => {
            const response = event.participants.find((participant) => participant.email === user?.email)?.response ?? "pending";
            return (
              <Card key={event.id}>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-[0.12em] text-primary">Dari {event.createdBy.name}</p>
                    <h2 className="mt-2 text-xl font-black text-slate-950">{event.title}</h2>
                    <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">{event.agenda}</p>
                  </div>
                  <ResponseBadge response={response} />
                </div>
                <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold text-slate-500">
                  <span className="inline-flex items-center gap-1.5"><Clock3 size={14} /> {formatEventDate(event.date)}, {event.startTime}–{event.endTime}</span>
                  <span className="inline-flex items-center gap-1.5"><MapPin size={14} /> {event.location}</span>
                </div>
                {response === "pending" && (
                  <div className="mt-5 flex flex-wrap gap-3 border-t border-slate-200 pt-5">
                    <Button onClick={() => void respond(event, true)}><Check size={17} /> Terima</Button>
                    <Button variant="secondary" onClick={() => void respond(event, false)}><X size={17} /> Tidak Bisa</Button>
                  </div>
                )}
                {response === "accepted" && <div className="mt-5"><CalendarPreviewCard preview={calendarPreview(event)} /></div>}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function LecturerProfilePage() {
  const { user } = useAuth();
  const [telegram, setTelegram] = useState<TelegramAccountStatus>({ status: "not_linked" });
  const [calendarNotice, setCalendarNotice] = useState<string | null>(null);

  useEffect(() => {
    void telegramService.getStatus().then(setTelegram);
  }, []);

  return (
    <div className="space-y-7">
      <PageHeader eyebrow="Profil" title={user?.name ?? "Dosen"} description="Identitas demo serta koneksi Telegram dan kalender SiTa." />
      {calendarNotice && <Toast tone="info">{calendarNotice}</Toast>}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <h2 className="font-black text-slate-950">Identitas</h2>
          <dl className="mt-5 space-y-4 text-sm">
            <div><dt className="text-xs font-bold uppercase text-slate-400">Email</dt><dd className="mt-1 font-semibold text-slate-800">{user?.email}</dd></div>
            <div><dt className="text-xs font-bold uppercase text-slate-400">Fakultas</dt><dd className="mt-1 font-semibold text-slate-800">{user?.faculty}</dd></div>
          </dl>
        </Card>
        <Card>
          <div className="flex items-start gap-4">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-blue-50 text-blue-700"><Send size={19} /></span>
            <div><h2 className="font-black text-slate-950">Bot Telegram SiTa</h2><p className="mt-1 text-sm text-slate-600">Satu bot untuk undangan, respons, dan pengingat event.</p></div>
          </div>
          <div className="mt-5 flex items-center justify-between rounded-xl border border-slate-200 p-4">
            <div><p className="text-sm font-bold text-slate-900">Status koneksi</p><p className="mt-1 text-xs text-slate-500">{telegram.telegramUsername ? `@${telegram.telegramUsername}` : "Belum ditautkan"}</p></div>
            <Badge tone={telegram.status === "linked" ? "success" : "warning"}>{telegram.status === "linked" ? "Terhubung" : "Demo"}</Badge>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link to="/link/telegram?token=demo-link-valid">
              <Button><Link2 size={16} aria-hidden="true" /> {telegram.status === "linked" ? "Kelola Tautan" : "Tautkan Telegram"}</Button>
            </Link>
            <span className="text-xs leading-5 text-slate-500">Alur penautan dapat dicoba pada mode demo.</span>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex items-start gap-4">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary"><CalendarDays size={19} aria-hidden="true" /></span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-black text-slate-950">Kalender Microsoft / Google</h2>
                  <Badge tone="warning">Belum terhubung</Badge>
                </div>
                <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
                  Setelah seluruh peserta menerima, judul, waktu, lokasi, peserta, dan deskripsi agenda akan disiapkan untuk kalender.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3">
              <Button onClick={() => setCalendarNotice("Google Calendar belum dapat ditautkan pada demo frontend. Integrasi menunggu backend dan OAuth Google.")}>
                <CalendarDays size={16} aria-hidden="true" /> Hubungkan Google Calendar
              </Button>
              <Button variant="secondary" onClick={() => setCalendarNotice("Microsoft Calendar belum dapat ditautkan pada demo frontend. Integrasi menunggu backend dan OAuth Microsoft.")}>
                Hubungkan Microsoft Calendar
              </Button>
            </div>
          </div>
          <p className="mt-5 border-t border-slate-200 pt-4 text-xs leading-5 text-slate-500">
            Tombol tetap ditampilkan untuk mendemonstrasikan alur. Tidak ada data kalender yang dibaca atau dikirim dari frontend ini.
          </p>
        </Card>
      </div>
    </div>
  );
}
