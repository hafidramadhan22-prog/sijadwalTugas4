import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Link2,
  LoaderCircle,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { BrandLogo } from "../../../shared/components/BrandLogo";
import { ErrorState } from "../../../shared/components/feedback";
import { Badge, Button, Card } from "../../../shared/components/ui";
import { isMockApi, telegramBotUrl } from "../../../shared/config/product";
import type { TelegramLinkPreview } from "../../../shared/types/domain";
import { useAuth } from "../../auth/AuthContext";
import { telegramService } from "./telegram.service";

function tokenMessage(preview: TelegramLinkPreview): string {
  if (preview.message) return preview.message;
  if (preview.tokenStatus === "expired") return "Tautan sudah kedaluwarsa.";
  if (preview.tokenStatus === "used") return "Tautan sudah pernah digunakan.";
  if (preview.tokenStatus === "conflict") {
    return "Akun Telegram ini sudah tertaut ke akun dosen lain.";
  }
  return "Tautan tidak valid atau tidak lengkap.";
}

export function TelegramLinkPage() {
  const { user } = useAuth();
  const location = useLocation();
  const token = new URLSearchParams(location.search).get("token") ?? "";
  const [preview, setPreview] = useState<TelegramLinkPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [linkedUsername, setLinkedUsername] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    void telegramService
      .inspect(token)
      .then((result) => {
        if (active) setPreview(result);
      })
      .catch((caught: unknown) => {
        if (active) {
          setError(
            caught instanceof Error
              ? caught.message
              : "Tautan belum dapat diperiksa.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const confirm = async () => {
    if (!preview || preview.tokenStatus !== "valid") return;
    if (!user || user.role !== "lecturer") {
      setError("Penautan Telegram hanya tersedia untuk akun dosen.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const status = await telegramService.confirm(token);
      setLinkedUsername(status.telegramUsername ?? preview.telegramUsername ?? null);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Akun belum dapat ditautkan.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const verifyWithGoogle = async () => {
    if (!preview || preview.tokenStatus !== "valid") return;
    setSubmitting(true);
    setError(null);
    try {
      if (isMockApi) {
        const status = await telegramService.confirm(token);
        setLinkedUsername(status.telegramUsername ?? preview.telegramUsername ?? null);
        return;
      }
      window.location.assign(await telegramService.googleAuthorizationUrl(token));
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Verifikasi Google belum dapat dimulai.",
      );
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-t-[3px] border-primary bg-white shadow-sm">
        <div className="mx-auto flex h-20 max-w-5xl items-center justify-between px-5 sm:px-8">
          <Link to="/login" aria-label="Kembali ke SiTa">
            <BrandLogo />
          </Link>
          <Badge tone="primary"><Link2 size={13} /> Penautan Telegram</Badge>
        </div>
      </header>

      <div className="mx-auto grid min-h-[calc(100vh-5rem)] max-w-5xl place-items-center px-5 py-12 sm:px-8">
        <Card className="w-full max-w-2xl overflow-hidden p-0">
          <div className="app-hero rounded-b-none p-7 sm:p-9">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/10 text-red-200 ring-1 ring-white/15">
              <ShieldCheck size={23} aria-hidden="true" />
            </span>
            <p className="mt-6 text-xs font-extrabold uppercase tracking-[0.15em] text-red-200">FR-J8-02 · Sekali saja</p>
            <h1 className="mt-2 text-3xl font-black tracking-tight text-white">Tautkan akun Telegram</h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-slate-300">
              Kode dosen memilih kandidat akun. Google memverifikasi email dosen sebelum Telegram, website, dan kalender disatukan.
            </p>
          </div>

          <div className="p-7 sm:p-9" aria-live="polite">
            {loading && (
              <div className="flex items-center gap-3 text-sm font-semibold text-slate-600">
                <LoaderCircle className="animate-spin text-primary" size={20} aria-hidden="true" /> Memeriksa tautan…
              </div>
            )}

            {!loading && error && (
              <ErrorState message={error} onRetry={() => window.location.reload()} />
            )}

            {!loading && linkedUsername && (
              <div>
                <CheckCircle2 className="text-emerald-600" size={38} aria-hidden="true" />
                <h2 className="mt-4 text-xl font-black text-slate-950">Berhasil! Akun Telegram Anda kini tertaut.</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  @{linkedUsername} dapat digunakan untuk mengirim ketersediaan. Setiap perubahan tetap meminta konfirmasi sebelum disimpan.
                </p>
                <Link to="/lecturer/profile" className="button-primary mt-6 inline-flex">Kembali ke profil <ArrowRight size={16} /></Link>
              </div>
            )}

            {!loading && !error && !linkedUsername && preview?.tokenStatus !== "valid" && preview && (
              <div>
                <AlertTriangle className="text-amber-600" size={36} aria-hidden="true" />
                <h2 className="mt-4 text-xl font-black text-slate-950">Tautan tidak dapat digunakan</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">{tokenMessage(preview)}</p>
                <p className="mt-4 rounded-xl bg-slate-100 p-4 text-xs leading-5 text-slate-600">
                  Minta tautan baru melalui bot. Jika akun sudah tertaut ke identitas lain, hubungi admin program studi.
                </p>
                <a
                  href={telegramBotUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="button-primary mt-5 inline-flex"
                >
                  Buka Bot Telegram <ArrowRight size={16} />
                </a>
              </div>
            )}

            {!loading && !error && !linkedUsername && preview?.tokenStatus === "valid" && preview.requiresGoogleVerification && (
              <div>
                <h2 className="text-xl font-black text-slate-950">Verifikasi kode dosen dengan Google</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Telegram <strong>@{preview.telegramUsername}</strong> akan ditautkan ke kandidat akun berikut. Pilih akun Google dengan email yang sama seperti data dosen SiTa.
                </p>
                <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-primary">Kode dosen {preview.linkedLecturerCode}</p>
                  <p className="mt-2 text-sm font-extrabold text-slate-950">{preview.linkedLecturerName}</p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">Kode saja tidak cukup untuk mengambil akun. Penautan baru selesai setelah email Google cocok.</p>
                </div>
                <Button className="mt-6" onClick={() => void verifyWithGoogle()} disabled={submitting}>
                  {submitting ? "Membuka Google…" : "Verifikasi dengan Google"} <ArrowRight size={16} />
                </Button>
              </div>
            )}

            {!loading && !error && !linkedUsername && preview?.tokenStatus === "valid" && !preview.requiresGoogleVerification && !user && (
              <div>
                <h2 className="text-xl font-black text-slate-950">Verifikasi akun kampus terlebih dahulu</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Tautan untuk <strong>@{preview.telegramUsername}</strong> valid. Masuk untuk memastikan akun dosen yang akan ditautkan.
                </p>
                <Link
                  to="/login"
                  state={{ from: `${location.pathname}${location.search}` }}
                  className="button-primary mt-6 inline-flex"
                >
                  Masuk dan lanjutkan <ArrowRight size={16} />
                </Link>
                {isMockApi && <p className="mt-3 text-xs text-slate-500">Mode demo: pilih akun Dosen untuk melanjutkan.</p>}
              </div>
            )}

            {!loading && !error && !linkedUsername && preview?.tokenStatus === "valid" && !preview.requiresGoogleVerification && user?.role === "admin" && (
              <div>
                <AlertTriangle className="text-amber-600" size={36} aria-hidden="true" />
                <h2 className="mt-4 text-xl font-black text-slate-950">Gunakan akun dosen</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Bot Telegram dipakai dosen untuk menerima undangan, mengirim respons, dan memperbarui availability. Akun Admin tidak ditautkan ke identitas Telegram dosen.
                </p>
                <Link to="/admin/dashboard" className="button-secondary mt-6 inline-flex">Kembali ke dashboard</Link>
              </div>
            )}

            {!loading && !error && !linkedUsername && preview?.tokenStatus === "valid" && !preview.requiresGoogleVerification && user?.role === "lecturer" && (
              <div>
                <p className="text-sm leading-6 text-slate-600">
                  Tautkan Telegram <strong>@{preview.telegramUsername}</strong> dengan akun dosen <strong>{user.name}</strong>?
                </p>
                <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-sm font-extrabold text-slate-950">{user.name}</p>
                  <p className="mt-1 text-xs text-slate-500">{user.email}</p>
                </div>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Button onClick={() => void confirm()} disabled={submitting}>
                    {submitting ? "Menautkan…" : "Tautkan"}
                  </Button>
                  <Link to="/lecturer/profile" className="button-secondary">Batal</Link>
                </div>
              </div>
            )}
          </div>
        </Card>
      </div>
    </main>
  );
}
