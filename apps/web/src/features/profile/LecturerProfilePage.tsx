import { CalendarDays, Link2, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Toast } from "../../shared/components/feedback";
import { Badge, Button, Card, PageHeader } from "../../shared/components/ui";
import type {
  CalendarConnection,
  CalendarProvider,
  TelegramAccountStatus,
} from "../../shared/types/domain";
import { useAuth } from "../auth/AuthContext";
import { calendarService } from "../integrations/calendar/calendar.service";
import { telegramService } from "../integrations/telegram/telegram.service";

export function LecturerProfilePage() {
  const { user } = useAuth();
  const [telegram, setTelegram] = useState<TelegramAccountStatus>({ status: "not_linked" });
  const [calendar, setCalendar] = useState<CalendarConnection | null>(null);
  const [calendarNotice, setCalendarNotice] = useState<string | null>(null);

  useEffect(() => {
    void telegramService.getStatus().then(setTelegram);
    if (user) void calendarService.getStatus(user.id).then(setCalendar);
  }, [user]);

  const connectCalendar = async (provider: CalendarProvider) => {
    if (!user) return;
    setCalendar(await calendarService.connect(user.id, provider));
    setCalendarNotice(
      `${provider === "google" ? "Google" : "Microsoft"} Calendar ditandai terhubung pada simulasi frontend. Belum ada kalender asli yang dibaca.`,
    );
  };

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Profil"
        title={user?.name ?? "Dosen"}
        description="Identitas demo serta koneksi Telegram dan kalender SiTa."
      />
      {calendarNotice && <Toast tone="info">{calendarNotice}</Toast>}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <h2 className="font-black text-slate-950">Identitas</h2>
          <dl className="mt-5 space-y-4 text-sm">
            <div>
              <dt className="text-xs font-bold uppercase text-slate-400">Email</dt>
              <dd className="mt-1 font-semibold text-slate-800">{user?.email}</dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase text-slate-400">Fakultas</dt>
              <dd className="mt-1 font-semibold text-slate-800">{user?.faculty}</dd>
            </div>
          </dl>
        </Card>

        <Card>
          <div className="flex items-start gap-4">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-blue-50 text-blue-700">
              <Send size={19} />
            </span>
            <div>
              <h2 className="font-black text-slate-950">Bot Telegram SiTa</h2>
              <p className="mt-1 text-sm text-slate-600">
                Satu bot untuk undangan, respons, dan pengingat event.
              </p>
            </div>
          </div>
          <div className="mt-5 flex items-center justify-between rounded-xl border border-slate-200 p-4">
            <div>
              <p className="text-sm font-bold text-slate-900">Status koneksi</p>
              <p className="mt-1 text-xs text-slate-500">
                {telegram.telegramUsername ? `@${telegram.telegramUsername}` : "Belum ditautkan"}
              </p>
            </div>
            <Badge tone={telegram.status === "linked" ? "success" : "warning"}>
              {telegram.status === "linked" ? "Terhubung" : "Demo"}
            </Badge>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link to="/link/telegram?token=demo-link-valid">
              <Button>
                <Link2 size={16} aria-hidden="true" />
                {telegram.status === "linked" ? "Kelola Tautan" : "Tautkan Telegram"}
              </Button>
            </Link>
            <span className="text-xs leading-5 text-slate-500">
              Alur penautan dapat dicoba pada mode demo.
            </span>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex items-start gap-4">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
                <CalendarDays size={19} aria-hidden="true" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-black text-slate-950">Kalender Microsoft / Google</h2>
                  <Badge tone={calendar?.status === "connected" ? "success" : "warning"}>
                    {calendar?.status === "connected"
                      ? `${calendar.provider === "google" ? "Google" : "Microsoft"} · simulasi`
                      : "Belum terhubung"}
                  </Badge>
                </div>
                <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
                  Setelah seluruh peserta menerima, judul, waktu, lokasi, peserta, dan
                  deskripsi agenda akan disiapkan untuk kalender.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3">
              <Button onClick={() => void connectCalendar("google")}>
                <CalendarDays size={16} aria-hidden="true" /> Hubungkan Google Calendar
              </Button>
              <Button variant="secondary" onClick={() => void connectCalendar("microsoft")}>
                Hubungkan Microsoft Calendar
              </Button>
            </div>
          </div>
          <p className="mt-5 border-t border-slate-200 pt-4 text-xs leading-5 text-slate-500">
            Tombol tetap ditampilkan untuk mendemonstrasikan alur. Tidak ada data kalender
            yang dibaca atau dikirim dari frontend ini.
          </p>
        </Card>
      </div>
    </div>
  );
}
