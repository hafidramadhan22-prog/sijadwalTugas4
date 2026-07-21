import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  Circle,
  Clock3,
  Info,
  LoaderCircle,
  ShieldCheck,
  TrendingUp,
  Users,
  XCircle,
} from "lucide-react";
import { Link } from "react-router-dom";
import { requestStatusLabels, requestTypeLabels } from "../config/product";
import type {
  AuditEntry,
  RelaxationRung,
  SchedulingRequest,
  SchedulingRequestStatus,
  ScoreBreakdown as ScoreBreakdownType,
  SlotProposal,
} from "../types/domain";
import { formatDateTimeRange, formatShortDate } from "../utils/date";
import { Badge, Button, Card } from "./ui";

const statusConfig: Record<
  SchedulingRequestStatus,
  { tone: "neutral" | "success" | "warning" | "error" | "info" | "primary"; icon: typeof Circle }
> = {
  pending: { tone: "neutral", icon: Clock3 },
  solving: { tone: "info", icon: LoaderCircle },
  proposed: { tone: "primary", icon: CalendarClock },
  negotiating: { tone: "warning", icon: Info },
  awaiting_approval: { tone: "warning", icon: ShieldCheck },
  approved: { tone: "success", icon: CheckCircle2 },
  booked: { tone: "success", icon: CheckCircle2 },
  infeasible: { tone: "error", icon: AlertCircle },
  cancelled: { tone: "neutral", icon: XCircle },
  error: { tone: "error", icon: AlertCircle },
};

export function StatusBadge({ status }: { status: SchedulingRequestStatus }) {
  const { tone, icon: Icon } = statusConfig[status];
  return (
    <Badge tone={tone}>
      <Icon size={13} aria-hidden="true" className={status === "solving" ? "animate-spin" : ""} />
      {requestStatusLabels[status]}
    </Badge>
  );
}

export function StatCard({
  label,
  value,
  detail,
  tone = "slate",
}: {
  label: string;
  value: number | string;
  detail?: string;
  tone?: "red" | "amber" | "green" | "blue" | "slate";
}) {
  const tones = {
    red: { bar: "bg-red-500", icon: "bg-red-50 text-red-700" },
    amber: { bar: "bg-amber-500", icon: "bg-amber-50 text-amber-700" },
    green: { bar: "bg-emerald-500", icon: "bg-emerald-50 text-emerald-700" },
    blue: { bar: "bg-blue-500", icon: "bg-blue-50 text-blue-700" },
    slate: { bar: "bg-slate-700", icon: "bg-slate-100 text-slate-700" },
  };
  return (
    <Card className="interactive-lift relative overflow-hidden p-4 sm:p-5">
      <span className={`absolute inset-x-0 top-0 h-1 ${tones[tone].bar}`} aria-hidden="true" />
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-slate-500">{label}</p>
          <p className="mt-2 text-3xl font-black tracking-[-0.04em] text-slate-950 sm:text-4xl">{value}</p>
          {detail && <p className="mt-1.5 text-xs font-medium text-slate-500">{detail}</p>}
        </div>
        <span className={`grid h-10 w-10 place-items-center rounded-xl ${tones[tone].icon}`} aria-hidden="true">
          <TrendingUp size={17} />
        </span>
      </div>
    </Card>
  );
}

export function RequestCard({ request }: { request: SchedulingRequest }) {
  return (
    <article className="interactive-lift group rounded-[1.35rem] border border-slate-200 bg-white p-5 shadow-[0_10px_32px_rgba(15,23,42,0.045)] hover:border-red-200 hover:shadow-[0_18px_44px_rgba(15,23,42,0.085)]">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={request.status} />
            <Badge>{requestTypeLabels[request.type]}</Badge>
            {request.recurrence.frequency === "weekly" && <Badge tone="info">Berulang mingguan</Badge>}
          </div>
          <h3 className="mt-3 text-base font-extrabold text-slate-950">{request.title}</h3>
          <p className="mt-1 text-sm text-slate-500">{request.requiredParticipants.length} peserta wajib · {request.durationMinutes} menit · {formatShortDate(`${request.windowStart}T00:00:00+07:00`)}–{formatShortDate(`${request.windowEnd}T00:00:00+07:00`)}</p>
        </div>
        <Link to={`/coordinator/requests/${request.id}`} className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-primary-soft px-3 py-2 text-sm font-extrabold text-primary transition hover:bg-primary hover:text-white">
          Buka detail <ArrowRight size={16} className="transition group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

export function RequestStatusTimeline({ request }: { request: SchedulingRequest }) {
  return (
    <ol className="space-y-5">
      {request.history.map((item, index) => (
        <li key={`${item.status}-${item.at}`} className="relative flex gap-4">
          {index < request.history.length - 1 && <span className="absolute left-[9px] top-6 h-[calc(100%+4px)] w-px bg-slate-200" aria-hidden="true" />}
          <span className="relative mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-100 text-emerald-800">
            <Check size={12} strokeWidth={3} aria-hidden="true" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2"><StatusBadge status={item.status} /><time className="text-xs text-slate-500">{formatDateTimeRange(item.at, item.at).replace(/–.* WIB$/, " WIB")}</time></div>
            <p className="mt-2 text-sm leading-6 text-slate-600">{item.note}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function ScoreBreakdown({ breakdown }: { breakdown: ScoreBreakdownType }) {
  const parts = [
    ["Ketersediaan peserta", breakdown.participantAvailability],
    ["Kecocokan preferensi", breakdown.preferenceFit],
    ["Dampak beban", breakdown.loadImpact],
  ] as const;
  return (
    <div className="space-y-4">
      {parts.map(([label, part]) => (
        <div key={label}>
          <div className="mb-1.5 flex items-center justify-between gap-4 text-xs">
            <span className="font-bold text-slate-700">{label}</span>
            <span className="text-slate-500">{part.value}/100 × {part.weight} = <strong className="text-slate-900">{part.contribution}</strong></span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-primary" style={{ width: `${part.value}%` }} />
          </div>
          <p className="mt-1.5 text-xs leading-5 text-slate-500">{part.explanation}</p>
        </div>
      ))}
    </div>
  );
}

export function SlotProposalCard({
  proposal,
  onSelect,
  selectLabel = "Pilih opsi",
}: {
  proposal: SlotProposal;
  onSelect?: (proposal: SlotProposal) => void;
  selectLabel?: string;
}) {
  return (
    <Card className="relative overflow-hidden p-0">
      <div className="relative isolate flex flex-col overflow-hidden bg-[#0b1835] p-5 text-white sm:flex-row sm:items-center sm:justify-between">
        <span className="absolute inset-0 -z-10 opacity-15 [background-image:linear-gradient(rgba(255,255,255,.2)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.2)_1px,transparent_1px)] [background-size:42px_42px]" aria-hidden="true" />
        <div className="flex items-center gap-4">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-primary text-lg font-black text-white shadow-lg shadow-red-950/30" aria-label={`Peringkat ${proposal.rank}`}>{proposal.rank}</span>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.1em] text-red-200">Proposal {proposal.rank}</p>
            <h3 className="mt-1 text-base font-extrabold text-white">{formatDateTimeRange(proposal.start, proposal.end)}</h3>
          </div>
        </div>
        <div className="mt-4 sm:mt-0 sm:text-right">
          <p className="text-xs font-bold uppercase text-slate-400">Score dari solver</p>
          <p className="text-3xl font-black text-red-300">{proposal.totalScore}</p>
        </div>
      </div>
      <div className="grid gap-6 p-5 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <div className="flex items-start gap-3 rounded-xl bg-blue-50 p-3 text-sm text-blue-900">
            <ShieldCheck className="mt-0.5 shrink-0" size={18} aria-hidden="true" />
            <span><strong>Validasi solver diperlukan.</strong> Badge bebas bentrok production hanya boleh tampil dari bukti/status backend.</span>
          </div>
          <p className="mt-4 text-sm leading-6 text-slate-600">{proposal.explanation}</p>
          <div className="mt-4 flex items-center gap-2 text-sm text-slate-600"><Users size={17} aria-hidden="true" /><strong>{proposal.availableParticipants.length}</strong> peserta tersedia</div>
          {proposal.unavailableOptionalParticipants.length > 0 && (
            <p className="mt-2 text-xs text-amber-800">Peserta opsional tidak tersedia: {proposal.unavailableOptionalParticipants.map((participant) => participant.name).join(", ")}</p>
          )}
          {onSelect && <Button className="mt-5 w-full sm:w-auto" onClick={() => onSelect(proposal)}>{selectLabel}</Button>}
        </div>
        <ScoreBreakdown breakdown={proposal.scoreBreakdown} />
      </div>
    </Card>
  );
}

export function RelaxationStep({
  rung,
  reason,
  onReasonChange,
  onApply,
  submitting,
}: {
  rung: RelaxationRung;
  reason?: string;
  onReasonChange?: (value: string) => void;
  onApply: () => void;
  submitting: boolean;
}) {
  const disabled = submitting || (rung.requiresReason && !reason?.trim());
  return (
    <Card className={rung.id === "R5" ? "border-amber-300" : ""}>
      <div className="flex flex-col gap-5 md:flex-row md:items-start">
        <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-sm font-black ${rung.id === "R5" ? "bg-amber-100 text-amber-900" : "bg-slate-950 text-white"}`}>{rung.id}</span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-extrabold text-slate-950">{rung.title}</h3>
            {rung.candidateCount !== undefined && <Badge tone={rung.candidateCount > 0 ? "success" : "neutral"}>{rung.candidateCount} kandidat</Badge>}
            {rung.applied && <Badge tone="info">Sudah diterapkan</Badge>}
          </div>
          <p className="mt-2 text-sm leading-6 text-slate-600">{rung.description}</p>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs font-bold uppercase text-slate-500">Dampak</dt><dd className="mt-1 text-slate-700">{rung.impact}</dd></div>
            <div className="rounded-xl bg-slate-50 p-3"><dt className="text-xs font-bold uppercase text-slate-500">Constraint berubah</dt><dd className="mt-1 font-mono text-xs text-slate-700">{rung.changedConstraint}</dd></div>
          </dl>
          {rung.requiresReason && (
            <div className="mt-4">
              <label htmlFor="override-reason" className="mb-2 block text-sm font-bold text-slate-800">Alasan override <span className="text-primary">*</span></label>
              <textarea id="override-reason" className="input min-h-24 resize-y" value={reason ?? ""} onChange={(event) => onReasonChange?.(event.target.value)} placeholder="Jelaskan alasan operasional dan dampaknya…" />
              <p className="mt-2 text-xs text-amber-800">Tindakan akan diaudit. Backend wajib menolak slot confirmed booking atau bentrok lainnya.</p>
            </div>
          )}
          <Button variant={rung.id === "R5" ? "secondary" : "primary"} className="mt-5" disabled={disabled} onClick={onApply}>
            {rung.id === "R5" ? "Ajukan override dan solve ulang" : "Terapkan dan solve ulang"}
          </Button>
        </div>
      </div>
    </Card>
  );
}

export function AuditTimeline({ entries }: { entries: AuditEntry[] }) {
  return (
    <ol className="divide-y divide-slate-200">
      {entries.map((entry) => (
        <li key={entry.id} className="grid gap-3 py-4 sm:grid-cols-[150px_1fr_auto] sm:items-start">
          <time className="text-xs font-semibold text-slate-500">{formatDateTimeRange(entry.at, entry.at).replace(/–.* WIB$/, " WIB")}</time>
          <div>
            <p className="text-sm font-bold text-slate-900">{entry.action}</p>
            <p className="mt-1 text-xs text-slate-500">{entry.actor} · {entry.entity} / {entry.entityId}</p>
            <p className="mt-2 text-sm text-slate-600">{entry.detail}</p>
          </div>
          <Badge tone={entry.status === "success" ? "success" : entry.status === "warning" ? "warning" : "error"}>{entry.status}</Badge>
        </li>
      ))}
    </ol>
  );
}
