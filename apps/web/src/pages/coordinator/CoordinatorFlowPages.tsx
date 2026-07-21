import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock3,
  MailCheck,
  MessageSquarePlus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ErrorState, LoadingSkeleton, Toast } from "../../components/feedback";
import {
  RelaxationStep,
  SlotProposalCard,
  StatusBadge,
} from "../../components/scheduling";
import { Badge, Button, Card, ConfirmDialog, PageHeader } from "../../components/ui";
import { RELAXATION_ORDER_IS_LOCKED } from "../../config/product";
import { mockSlotProposals } from "../../mocks/fixtures";
import { schedulingService } from "../../services/scheduling";
import type {
  RelaxationRung,
  SchedulingRequest,
  SlotProposal,
  SolveFeasibleResponse,
  SolveInfeasibleResponse,
} from "../../types/domain";
import { formatDateTimeRange } from "../../utils/date";

export function ResultsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [request, setRequest] = useState<SchedulingRequest | null>(null);
  const [result, setResult] = useState<SolveFeasibleResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<SlotProposal | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      schedulingService.get(id ?? ""),
      schedulingService.getSolveResult(id ?? ""),
    ])
      .then(([requestData, resultData]) => {
        if (mounted) {
          setRequest(requestData);
          setResult(resultData);
        }
      })
      .catch((caught: unknown) =>
        mounted && setError(caught instanceof Error ? caught.message : "Data belum dapat dimuat."),
      )
      .finally(() => mounted && setLoading(false));
    return () => {
      mounted = false;
    };
  }, [id]);

  const confirmSelection = async () => {
    if (!selected || !request) return;
    await schedulingService.selectProposal(request.id, selected.id);
    navigate(`/coordinator/requests/${request.id}/approval`);
  };

  if (loading) return <LoadingSkeleton rows={5} />;
  if (error || !request || !result) return <ErrorState message={error ?? "Hasil solver belum tersedia."} />;

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Respons solver"
        title="Top-3 proposal jadwal"
        description={request.title}
        actions={<><Badge tone="warning">Sumber: mock solver</Badge><StatusBadge status={request.status} /></>}
      />
      <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm leading-6 text-blue-900">
        <strong>Masih berupa proposal.</strong> Urutan, score, dan explanation di bawah dirender persis dari adapter; frontend tidak mengurutkan ulang atau menghitung score. Belum ada booking.
      </div>
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" onClick={() => setNotice("Command re-solve disiapkan untuk endpoint backend; tidak dijalankan oleh frontend mock.")}><RefreshCw size={16} /> Re-solve</Button>
        <Button variant="secondary" onClick={() => setNotice("Permintaan preferensi akan diteruskan melalui API ketika kontrak backend tersedia.")}><MessageSquarePlus size={16} /> Minta preferensi tambahan</Button>
        <Link to="/coordinator/calendar"><Button variant="secondary"><CalendarDays size={16} /> Lihat kalender</Button></Link>
      </div>
      {notice && <Toast tone="info">{notice}</Toast>}
      <div className="space-y-5" data-testid="proposal-list">
        {result.proposals.map((proposal) => (
          <SlotProposalCard key={proposal.id} proposal={proposal} onSelect={setSelected} />
        ))}
      </div>
      <ConfirmDialog
        open={selected !== null}
        title="Pilih proposal ini?"
        description={selected ? `${formatDateTimeRange(selected.start, selected.end)} akan diteruskan ke confirmation/approval gate. Tindakan ini belum membuat booking.` : ""}
        confirmLabel="Pilih dan lanjutkan"
        onClose={() => setSelected(null)}
        onConfirm={() => void confirmSelection()}
      />
    </div>
  );
}

export function RelaxationPage() {
  const { id } = useParams();
  const [result, setResult] = useState<SolveInfeasibleResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [pendingRung, setPendingRung] = useState<RelaxationRung | null>(null);
  const [rungIndex, setRungIndex] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    void schedulingService
      .getInfeasibleResult(id ?? "")
      .then((data) => mounted && setResult(data))
      .catch((caught: unknown) =>
        mounted && setError(caught instanceof Error ? caught.message : "Laporan relaksasi belum tersedia."),
      )
      .finally(() => mounted && setLoading(false));
    return () => {
      mounted = false;
    };
  }, [id]);

  const apply = async () => {
    if (!pendingRung || !id) return;
    setSubmitting(true);
    try {
      const response = await schedulingService.applyRelaxation(
        id,
        pendingRung.id,
        pendingRung.id === "R5" ? reason : undefined,
      );
      setMessage(
        `${pendingRung.id} diterima adapter mock dan status berubah menjadi ${response.status}. Solver production belum dijalankan.`,
      );
      setPendingRung(null);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSkeleton rows={6} />;
  if (error || !result) return <ErrorState message={error ?? "Laporan relaksasi belum tersedia."} />;
  const currentRung = result.relaxations[rungIndex] ?? result.relaxations[result.relaxations.length - 1];

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Respons INFEASIBLE"
        title="Tinjau opsi relaksasi"
        description="Belum ditemukan slot yang memenuhi seluruh constraint. Tinjau opsi relaksasi tanpa menghapus aturan bebas bentrok."
        actions={RELAXATION_ORDER_IS_LOCKED ? <Badge tone="success">Urutan R1–R5 locked</Badge> : undefined}
      />
      <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-red-950" role="alert">
        <div className="flex gap-3"><ShieldAlert className="mt-0.5 shrink-0 text-red-700" aria-hidden="true" /><div><h2 className="font-extrabold">Zero double booking selalu aktif</h2><p className="mt-1 text-sm leading-6 text-red-900">Tidak ada rung—termasuk R5—yang boleh menghapus hard constraint ini. Confirmed booking tidak dapat dipilih untuk override.</p></div></div>
      </div>
      <Card>
        <p className="text-xs font-bold uppercase tracking-[0.1em] text-slate-500">Alasan dari solver</p>
        <p className="mt-2 text-sm leading-6 text-slate-700">{result.reason}</p>
        <div className="mt-4 flex flex-wrap gap-2"><Badge tone="error">INFEASIBLE</Badge><Badge tone="warning">Sumber mock</Badge></div>
      </Card>
      <div className="space-y-4">
        {currentRung && (
          <RelaxationStep
            key={currentRung.id}
            rung={currentRung}
            reason={currentRung.id === "R5" ? reason : undefined}
            onReasonChange={currentRung.id === "R5" ? setReason : undefined}
            onApply={() => setPendingRung(currentRung)}
            submitting={submitting}
          />
        )}
        {currentRung && currentRung.id !== "R5" && (
          <Button variant="secondary" onClick={() => setRungIndex((current) => Math.min(current + 1, result.relaxations.length - 1))}>
            Tolak — lihat saran berikutnya
          </Button>
        )}
      </div>
      {message && <Toast tone="info">{message}</Toast>}
      <ConfirmDialog
        open={pendingRung !== null}
        title={pendingRung?.id === "R5" ? "Konfirmasi manual override" : "Terapkan relaksasi?"}
        description={
          pendingRung?.id === "R5"
            ? "Alasan wajib akan dicatat dalam audit. Slot manual tetap harus diverifikasi backend/solver dan tidak boleh overlap dengan confirmed booking."
            : `${pendingRung?.id ?? ""} akan dikirim sebagai command re-solve. Frontend tidak menjalankan relaksasi sendiri.`
        }
        confirmLabel={pendingRung?.id === "R5" ? "Ajukan override" : "Terapkan dan solve ulang"}
        tone="warning"
        onClose={() => setPendingRung(null)}
        onConfirm={() => void apply()}
      />
    </div>
  );
}

type ApprovalDecision = "approve" | "reject" | "return";

export function ApprovalPage() {
  const { id } = useParams();
  const [request, setRequest] = useState<SchedulingRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [checks, setChecks] = useState([false, false, false]);
  const [decision, setDecision] = useState<ApprovalDecision | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    void schedulingService
      .get(id ?? "")
      .then((data) => mounted && setRequest(data))
      .catch((caught: unknown) =>
        mounted && setError(caught instanceof Error ? caught.message : "Data approval belum tersedia."),
      )
      .finally(() => mounted && setLoading(false));
    return () => {
      mounted = false;
    };
  }, [id]);

  const proposal = useMemo(
    () =>
      mockSlotProposals.find(
        (item) => item.id === request?.selectedProposalId,
      ) ?? mockSlotProposals[0],
    [request],
  );

  const allChecked = checks.every(Boolean);

  const submitDecision = async () => {
    if (!request || !decision) return;
    setSubmitting(true);
    try {
      const response = await schedulingService.decideApproval(request.id, decision);
      setRequest(response.request);
      setMessage(
        decision === "approve"
          ? "Approval demo dicatat. Proses email/ICS hanya disimulasikan; tidak ada email sungguhan yang dikirim."
          : decision === "reject"
            ? "Proposal dikembalikan ke status pending pada mock. Tidak ada notifikasi production yang dikirim."
            : "Request dikembalikan untuk diperbaiki pada mock.",
      );
      setDecision(null);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSkeleton rows={5} />;
  if (error || !request) return <ErrorState message={error ?? "Data approval belum tersedia."} />;

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Human-in-the-loop gate"
        title="Review sebelum booking"
        description={request.title}
        actions={<StatusBadge status={request.status} />}
      />
      {message && <Toast tone="info">{message}</Toast>}
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
        <MailCheck className="mr-2 inline" size={18} aria-hidden="true" />
        <strong>Email dan ICS belum diproses.</strong> Notifikasi hanya boleh dimulai setelah approval/gate yang sesuai, dan pada prototype ini tetap berupa simulasi.
      </div>
      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-6">
          <Card>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div><p className="text-xs font-bold uppercase text-slate-500">Slot terpilih</p><h2 className="mt-2 text-xl font-black text-slate-950">{formatDateTimeRange(proposal.start, proposal.end)}</h2></div>
              <Badge tone="success"><ShieldCheck size={13} /> Bebas bentrok</Badge>
            </div>
            <dl className="mt-6 grid gap-5 sm:grid-cols-2">
              <div><dt className="text-xs font-bold uppercase text-slate-500">Durasi</dt><dd className="mt-1 text-sm font-semibold">{request.durationMinutes} menit</dd></div>
              <div><dt className="text-xs font-bold uppercase text-slate-500">Rekurensi</dt><dd className="mt-1 text-sm font-semibold">{request.recurrence.frequency === "weekly" ? `${request.recurrence.occurrences} occurrence mingguan` : "Tidak berulang"}</dd></div>
              <div><dt className="text-xs font-bold uppercase text-slate-500">Relaksasi</dt><dd className="mt-1 text-sm font-semibold">{request.appliedRelaxations?.join(", ") || "Tidak ada"}</dd></div>
              <div><dt className="text-xs font-bold uppercase text-slate-500">Alasan override</dt><dd className="mt-1 text-sm font-semibold">{request.overrideReason || "Tidak ada override"}</dd></div>
            </dl>
          </Card>
          <Card>
            <h2 className="font-extrabold text-slate-950">Peserta ({request.requiredParticipants.length})</h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">{request.requiredParticipants.map((participant) => <li key={participant.id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3"><span className="grid h-9 w-9 place-items-center rounded-full bg-slate-100 text-xs font-black">{participant.lecturerCode}</span><span className="text-sm font-semibold text-slate-800">{participant.name}</span></li>)}</ul>
          </Card>
        </div>
        <Card>
          <h2 className="text-lg font-extrabold text-slate-950">Checklist approval</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">Tiga konfirmasi harus ditandai sebelum tombol approve aktif.</p>
          <fieldset className="mt-5 space-y-3">
            <legend className="sr-only">Confirmation checklist</legend>
            {[
              "Saya sudah meninjau peserta, durasi, dan recurrence.",
              "Saya memahami proposal berasal dari solver dan bebas bentrok.",
              "Saya menyetujui pemrosesan notifikasi setelah gate ini.",
            ].map((label, index) => (
              <label key={label} className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4 text-sm leading-6 text-slate-700 hover:bg-slate-50">
                <input type="checkbox" className="mt-1" checked={checks[index]} onChange={(event) => setChecks(checks.map((value, itemIndex) => itemIndex === index ? event.target.checked : value))} />
                {label}
              </label>
            ))}
          </fieldset>
          <div className="mt-6 grid gap-3">
            <Button disabled={!allChecked || submitting} onClick={() => setDecision("approve")}><CheckCircle2 size={17} /> Setujui jadwal</Button>
            <Button variant="secondary" onClick={() => setDecision("return")}><Clock3 size={17} /> Kembalikan untuk diperbaiki</Button>
            <Button variant="danger" onClick={() => setDecision("reject")}><XCircle size={17} /> Tolak proposal</Button>
          </div>
        </Card>
      </div>
      <Link to={`/coordinator/requests/${request.id}`} className="inline-flex"><Button variant="ghost"><ArrowLeft size={16} /> Kembali ke detail</Button></Link>
      <ConfirmDialog
        open={decision !== null}
        title={decision === "approve" ? "Konfirmasi approval" : decision === "reject" ? "Tolak proposal?" : "Kembalikan request?"}
        description={decision === "approve" ? "Approval akan membuka gate booking. Pada mode mock, email/ICS hanya disimulasikan dan tidak sungguh-sungguh dikirim." : "Request akan kembali untuk ditinjau. Tidak ada booking atau notifikasi production yang diproses."}
        confirmLabel={decision === "approve" ? "Ya, setujui" : decision === "reject" ? "Tolak" : "Kembalikan"}
        tone={decision === "approve" ? "default" : "warning"}
        onClose={() => setDecision(null)}
        onConfirm={() => void submitDecision()}
      />
    </div>
  );
}
