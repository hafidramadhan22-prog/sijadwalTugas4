import { ArrowLeft, ArrowRight, CalendarPlus, CheckCircle2, Info } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Toast } from "../../components/feedback";
import { Badge, Button, Card, FormField, PageHeader, TextInput } from "../../components/ui";
import {
  DEFAULT_TIMEZONE,
  PROVISIONAL_NEGOTIATION_ROUND_LIMIT,
} from "../../config/product";
import { useAuth } from "../../features/auth/AuthContext";
import { mockParticipants } from "../../mocks/fixtures";
import { schedulingService } from "../../services/scheduling";
import type {
  Participant,
  SchedulingRequest,
  SchedulingRequestType,
} from "../../types/domain";

interface FormState {
  title: string;
  description: string;
  type: SchedulingRequestType;
  requiredParticipantIds: string[];
  optionalParticipantIds: string[];
  durationMinutes: number;
  windowStart: string;
  windowEnd: string;
  preferredStartTime: string;
  preferredEndTime: string;
  weekly: boolean;
  occurrences: number;
  proposalCount: number;
  notes: string;
}

type Errors = Partial<Record<keyof FormState, string>>;

const initialForm: FormState = {
  title: "",
  description: "",
  type: "structural_meeting",
  requiredParticipantIds: [],
  optionalParticipantIds: [],
  durationMinutes: 60,
  windowStart: "2026-07-20",
  windowEnd: "2026-07-24",
  preferredStartTime: "08:00",
  preferredEndTime: "16:00",
  weekly: false,
  occurrences: 4,
  proposalCount: 3,
  notes: "",
};

function validate(form: FormState): Errors {
  const errors: Errors = {};
  if (!form.title.trim()) errors.title = "Judul rapat wajib diisi.";
  if (form.requiredParticipantIds.length === 0)
    errors.requiredParticipantIds = "Pilih minimal satu peserta wajib.";
  if (form.durationMinutes <= 0)
    errors.durationMinutes = "Durasi harus lebih besar dari nol.";
  if (!form.windowStart) errors.windowStart = "Tanggal mulai wajib diisi.";
  if (!form.windowEnd) errors.windowEnd = "Tanggal selesai wajib diisi.";
  if (form.windowStart && form.windowEnd && form.windowEnd < form.windowStart)
    errors.windowEnd = "Tanggal selesai tidak boleh sebelum tanggal mulai.";
  if (form.preferredEndTime <= form.preferredStartTime)
    errors.preferredEndTime = "Jam selesai harus setelah jam mulai.";
  if (form.weekly) {
    const start = new Date(`${form.windowStart}T00:00:00+07:00`);
    const end = new Date(`${form.windowEnd}T00:00:00+07:00`);
    const possibleWeeks = Math.max(1, Math.floor((end.getTime() - start.getTime()) / 604_800_000) + 1);
    if (form.occurrences < 2) errors.occurrences = "Rekurensi mingguan minimal dua occurrence.";
    if (form.occurrences > possibleWeeks)
      errors.occurrences = `Maksimal ${possibleWeeks} occurrence dalam date window ini.`;
  }
  return errors;
}

export function RequestFormPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState<FormState>(initialForm);
  const [errors, setErrors] = useState<Errors>({});
  const [reviewing, setReviewing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<SchedulingRequest | null>(null);

  const availableOptional = useMemo(
    () => mockParticipants.filter((participant) => !form.requiredParticipantIds.includes(participant.id)),
    [form.requiredParticipantIds],
  );

  const toggleParticipant = (
    id: string,
    field: "requiredParticipantIds" | "optionalParticipantIds",
  ) => {
    setForm((current) => {
      const exists = current[field].includes(id);
      const next = exists ? current[field].filter((item) => item !== id) : [...current[field], id];
      const other = field === "requiredParticipantIds" ? "optionalParticipantIds" : "requiredParticipantIds";
      return { ...current, [field]: next, [other]: current[other].filter((item) => item !== id) };
    });
  };

  const selectedParticipants = (ids: string[], required: boolean): Participant[] =>
    mockParticipants.filter((participant) => ids.includes(participant.id)).map((participant) => ({ ...participant, required }));

  const handleReview = (event: FormEvent) => {
    event.preventDefault();
    const nextErrors = validate(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length === 0) {
      setReviewing(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const submit = async () => {
    if (!user) return;
    setSubmitting(true);
    try {
      const request = await schedulingService.create({
        title: form.title.trim(),
        description: form.description.trim() || undefined,
        type: form.type,
        requestedBy: user,
        requiredParticipants: selectedParticipants(form.requiredParticipantIds, true),
        optionalParticipants: selectedParticipants(form.optionalParticipantIds, false),
        durationMinutes: form.durationMinutes,
        windowStart: form.windowStart,
        windowEnd: form.windowEnd,
        preferredStartTime: form.preferredStartTime,
        preferredEndTime: form.preferredEndTime,
        timezone: DEFAULT_TIMEZONE,
        recurrence: form.weekly
          ? { frequency: "weekly", occurrences: form.occurrences }
          : { frequency: "none" },
        proposalCount: form.proposalCount,
        notes: form.notes.trim() || undefined,
      });
      setCreated(request);
      setReviewing(false);
    } finally {
      setSubmitting(false);
    }
  };

  if (created) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <Toast>
          <strong>Permintaan dibuat dengan status pending.</strong> Tidak ada booking yang dibuat dan mock solver belum dipanggil.
        </Toast>
        <Card className="text-center">
          <CheckCircle2 className="mx-auto text-emerald-700" size={42} aria-hidden="true" />
          <h1 className="mt-4 text-2xl font-black text-slate-950">{created.title}</h1>
          <p className="mt-2 text-sm text-slate-600">ID demo: {created.id}</p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <Button variant="secondary" onClick={() => { setCreated(null); setForm(initialForm); }}>Buat request lain</Button>
            <Button onClick={() => navigate(`/coordinator/requests/${created.id}`)}>Lihat detail <ArrowRight size={16} /></Button>
          </div>
        </Card>
      </div>
    );
  }

  if (reviewing) {
    return (
      <div className="space-y-7">
        <PageHeader eyebrow="Langkah 2 dari 2" title="Tinjau permintaan" description="Pastikan constraint benar. Konfirmasi ini hanya membuat scheduling request berstatus pending, bukan booking." actions={<Badge tone="warning">Belum dibooking</Badge>} />
        <Card>
          <dl className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
            <div className="sm:col-span-2"><dt className="text-xs font-bold uppercase text-slate-500">Judul</dt><dd className="mt-1 text-lg font-extrabold text-slate-950">{form.title}</dd></div>
            <div><dt className="text-xs font-bold uppercase text-slate-500">Jenis</dt><dd className="mt-1 text-sm font-semibold">{form.type === "structural_meeting" ? "Rapat struktural" : "Meeting spesifik"}</dd></div>
            <div><dt className="text-xs font-bold uppercase text-slate-500">Pemohon</dt><dd className="mt-1 text-sm font-semibold">{user?.name}</dd></div>
            <div><dt className="text-xs font-bold uppercase text-slate-500">Peserta wajib</dt><dd className="mt-1 text-sm font-semibold">{selectedParticipants(form.requiredParticipantIds, true).map((participant) => participant.name).join(", ")}</dd></div>
            <div><dt className="text-xs font-bold uppercase text-slate-500">Peserta opsional</dt><dd className="mt-1 text-sm font-semibold">{selectedParticipants(form.optionalParticipantIds, false).map((participant) => participant.name).join(", ") || "Tidak ada"}</dd></div>
            <div><dt className="text-xs font-bold uppercase text-slate-500">Date window</dt><dd className="mt-1 text-sm font-semibold">{form.windowStart} – {form.windowEnd}</dd></div>
            <div><dt className="text-xs font-bold uppercase text-slate-500">Durasi & jam preferensi</dt><dd className="mt-1 text-sm font-semibold">{form.durationMinutes} menit · {form.preferredStartTime}–{form.preferredEndTime} WIB</dd></div>
            <div><dt className="text-xs font-bold uppercase text-slate-500">Rekurensi</dt><dd className="mt-1 text-sm font-semibold">{form.weekly ? `Mingguan · ${form.occurrences} occurrence` : "Tidak berulang"}</dd></div>
            <div><dt className="text-xs font-bold uppercase text-slate-500">Jumlah proposal</dt><dd className="mt-1 text-sm font-semibold">{form.proposalCount}</dd></div>
          </dl>
          <div className="mt-7 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm leading-6 text-blue-900"><Info className="mr-2 inline" size={17} />Frontend tidak mencari slot. Setelah request pending, apps/api/n8n akan mengirim payload penuh ke solver ketika integrasi tersedia.</div>
          <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setReviewing(false)}><ArrowLeft size={16} /> Kembali ubah</Button>
            <Button disabled={submitting} onClick={() => void submit()}><CalendarPlus size={17} /> {submitting ? "Membuat…" : "Buat request pending"}</Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <form className="space-y-7" onSubmit={handleReview} noValidate>
      <PageHeader eyebrow="Langkah 1 dari 2" title="Buat jadwal baru" description="Isi kebutuhan rapat struktural. Semua waktu memakai Asia/Jakarta (WIB)." actions={<Link to="/coordinator/requests"><Button variant="secondary">Batal</Button></Link>} />
      <Card>
        <h2 className="text-lg font-extrabold text-slate-950">Informasi rapat</h2>
        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <div className="sm:col-span-2"><FormField label="Judul rapat" required error={errors.title}><TextInput aria-label="Judul rapat" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="Contoh: Rapat Evaluasi Kurikulum" /></FormField></div>
          <div className="sm:col-span-2"><FormField label="Deskripsi" hint="Opsional"><textarea className="input min-h-24 resize-y" aria-label="Deskripsi" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></FormField></div>
          <FormField label="Jenis rapat" required><select className="select" aria-label="Jenis rapat" value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value as SchedulingRequestType })}><option value="structural_meeting">Rapat struktural</option><option value="specific_meeting">Meeting spesifik</option></select></FormField>
          <FormField label="Pemohon"><TextInput value={user?.name ?? ""} disabled aria-label="Pemohon atau koordinator" /></FormField>
        </div>
      </Card>

      <Card>
        <h2 className="text-lg font-extrabold text-slate-950">Peserta</h2>
        <p className="mt-2 text-sm text-slate-600">Pilih minimal satu peserta wajib. Peserta yang sama tidak dapat menjadi wajib dan opsional sekaligus.</p>
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <fieldset><legend className="text-sm font-bold text-slate-800">Peserta wajib <span className="text-primary">*</span></legend><div className="mt-3 max-h-64 space-y-2 overflow-y-auto rounded-xl border border-slate-200 p-3">{mockParticipants.map((participant) => <label key={participant.id} className="flex cursor-pointer items-center gap-3 rounded-lg p-2 hover:bg-slate-50"><input type="checkbox" aria-label={`Peserta wajib ${participant.name}`} checked={form.requiredParticipantIds.includes(participant.id)} onChange={() => toggleParticipant(participant.id, "requiredParticipantIds")} /><span><strong className="block text-sm text-slate-800">{participant.name}</strong><span className="text-xs text-slate-500">{participant.lecturerCode}</span></span></label>)}</div>{errors.requiredParticipantIds && <p className="mt-2 text-xs font-semibold text-red-700" role="alert">{errors.requiredParticipantIds}</p>}</fieldset>
          <fieldset><legend className="text-sm font-bold text-slate-800">Peserta opsional</legend><div className="mt-3 max-h-64 space-y-2 overflow-y-auto rounded-xl border border-slate-200 p-3">{availableOptional.map((participant) => <label key={participant.id} className="flex cursor-pointer items-center gap-3 rounded-lg p-2 hover:bg-slate-50"><input type="checkbox" aria-label={`Peserta opsional ${participant.name}`} checked={form.optionalParticipantIds.includes(participant.id)} onChange={() => toggleParticipant(participant.id, "optionalParticipantIds")} /><span><strong className="block text-sm text-slate-800">{participant.name}</strong><span className="text-xs text-slate-500">{participant.lecturerCode}</span></span></label>)}</div></fieldset>
        </div>
      </Card>

      <Card>
        <h2 className="text-lg font-extrabold text-slate-950">Waktu dan constraint</h2>
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <FormField label="Durasi (menit)" required error={errors.durationMinutes}><TextInput type="number" min={30} step={30} aria-label="Durasi dalam menit" value={form.durationMinutes} onChange={(event) => setForm({ ...form, durationMinutes: Number(event.target.value) })} /></FormField>
          <FormField label="Tanggal mulai" required error={errors.windowStart}><TextInput type="date" aria-label="Tanggal mulai window" value={form.windowStart} onChange={(event) => setForm({ ...form, windowStart: event.target.value })} /></FormField>
          <FormField label="Tanggal selesai" required error={errors.windowEnd}><TextInput type="date" aria-label="Tanggal selesai window" value={form.windowEnd} onChange={(event) => setForm({ ...form, windowEnd: event.target.value })} /></FormField>
          <FormField label="Jam preferensi mulai"><TextInput type="time" aria-label="Preferred working hours mulai" value={form.preferredStartTime} onChange={(event) => setForm({ ...form, preferredStartTime: event.target.value })} /></FormField>
          <FormField label="Jam preferensi selesai" error={errors.preferredEndTime}><TextInput type="time" aria-label="Preferred working hours selesai" value={form.preferredEndTime} onChange={(event) => setForm({ ...form, preferredEndTime: event.target.value })} /></FormField>
          <FormField label="Timezone"><TextInput value={DEFAULT_TIMEZONE} disabled aria-label="Timezone" /></FormField>
          <FormField label="Jumlah proposal" hint="Default 3"><TextInput type="number" min={1} max={5} aria-label="Jumlah opsi hasil" value={form.proposalCount} onChange={(event) => setForm({ ...form, proposalCount: Number(event.target.value) })} /></FormField>
        </div>
        <div className="mt-6 rounded-xl border border-slate-200 p-4"><label className="flex cursor-pointer items-center gap-3 text-sm font-bold text-slate-800"><input type="checkbox" checked={form.weekly} onChange={(event) => setForm({ ...form, weekly: event.target.checked })} /> Rapat berulang setiap minggu</label>{form.weekly && <div className="mt-4 max-w-xs"><FormField label="Jumlah occurrence" error={errors.occurrences}><TextInput type="number" min={2} aria-label="Jumlah occurrence" value={form.occurrences} onChange={(event) => setForm({ ...form, occurrences: Number(event.target.value) })} /></FormField></div>}</div>
        <div className="mt-6"><FormField label="Catatan tambahan" hint="Opsional"><textarea className="input min-h-24 resize-y" aria-label="Catatan tambahan" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></FormField></div>
        <div className="mt-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Bound negosiasi default {PROVISIONAL_NEGOTIATION_ROUND_LIMIT} masih proposal dan menunggu ratifikasi. Form ini tidak menetapkannya sebagai keputusan final.</div>
      </Card>

      <div className="flex justify-end"><Button type="submit">Tinjau permintaan <ArrowRight size={17} /></Button></div>
    </form>
  );
}
