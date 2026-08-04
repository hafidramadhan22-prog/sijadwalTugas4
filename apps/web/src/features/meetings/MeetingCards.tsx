import {
  CalendarCheck2,
  CalendarDays,
  Clock3,
  MapPin,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  eventStatusLabels,
  participantResponseLabels,
} from "../../shared/config/product";
import type {
  AcademicEvent,
  CalendarPreview,
  ParticipantResponse,
} from "../../shared/types/domain";
import { Badge, Button, Card } from "../../shared/components/ui";

export function formatEventDate(date: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date(`${date}T12:00:00+07:00`));
}

export function EventStatusBadge({ status }: { status: AcademicEvent["status"] }) {
  const tone =
    status === "confirmed"
      ? "success"
      : status === "needs_attention"
        ? "error"
        : "warning";
  return <Badge tone={tone}>{eventStatusLabels[status]}</Badge>;
}

export function ResponseBadge({ response }: { response: ParticipantResponse }) {
  const tone =
    response === "accepted"
      ? "success"
      : response === "declined"
        ? "error"
        : "neutral";
  return <Badge tone={tone}>{participantResponseLabels[response]}</Badge>;
}

export function EventCard({
  event,
  to,
}: {
  event: AcademicEvent;
  to: string;
}) {
  const accepted = event.participants.filter(
    (participant) => participant.response === "accepted",
  ).length;

  return (
    <Link
      to={to}
      className="interactive-lift block rounded-[1.35rem] border border-slate-200 bg-white p-5 shadow-[0_12px_35px_rgba(15,23,42,.05)] transition hover:border-red-200"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-extrabold uppercase tracking-[0.12em] text-primary">
            {formatEventDate(event.date)}
          </p>
          <h2 className="mt-2 text-lg font-black text-slate-950">{event.title}</h2>
        </div>
        <EventStatusBadge status={event.status} />
      </div>
      <p className="mt-3 line-clamp-2 text-sm leading-6 text-slate-600">
        {event.agenda}
      </p>
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <Clock3 size={14} aria-hidden="true" /> {event.startTime}–{event.endTime} WIB
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Users size={14} aria-hidden="true" /> {accepted}/{event.participants.length} menerima
        </span>
        <span className="inline-flex items-center gap-1.5">
          <MapPin size={14} aria-hidden="true" /> {event.location}
        </span>
      </div>
    </Link>
  );
}

export function CalendarPreviewCard({ preview }: { preview: CalendarPreview }) {
  return (
    <Card className="overflow-hidden p-0">
      <div className="border-b border-slate-200 bg-gradient-to-r from-red-50 to-white p-5 sm:p-6">
        <div className="flex items-start gap-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-primary text-white shadow-lg shadow-red-200">
            <CalendarCheck2 size={22} aria-hidden="true" />
          </span>
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-primary">
              Preview kalender
            </p>
            <h2 className="mt-1 text-xl font-black text-slate-950">{preview.title}</h2>
          </div>
        </div>
      </div>
      <dl className="grid gap-5 p-5 text-sm sm:grid-cols-2 sm:p-6">
        <div>
          <dt className="text-xs font-bold uppercase text-slate-400">Waktu</dt>
          <dd className="mt-1 font-bold text-slate-800">
            {formatEventDate(preview.date)}, {preview.startTime}–{preview.endTime} WIB
          </dd>
        </div>
        <div>
          <dt className="text-xs font-bold uppercase text-slate-400">Lokasi</dt>
          <dd className="mt-1 font-bold text-slate-800">{preview.location}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-xs font-bold uppercase text-slate-400">Deskripsi agenda</dt>
          <dd className="mt-1 leading-6 text-slate-700">{preview.description}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-xs font-bold uppercase text-slate-400">Peserta</dt>
          <dd className="mt-1 text-slate-700">{preview.participantNames.join(", ")}</dd>
        </div>
      </dl>
      <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 bg-slate-50 p-5 sm:p-6">
        <Button disabled title="Integrasi kalender menunggu backend">
          <CalendarDays size={17} aria-hidden="true" /> Google Calendar
        </Button>
        <Button variant="secondary" disabled title="Integrasi kalender menunggu backend">
          Microsoft Calendar
        </Button>
        <span className="text-xs font-semibold text-slate-500">
          Demo frontend, belum mengirim data ke kalender.
        </span>
      </div>
    </Card>
  );
}
