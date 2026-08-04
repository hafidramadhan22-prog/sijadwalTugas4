import {
  ArrowRight,
  CalendarCheck2,
  CalendarPlus,
  CheckCircle2,
  Clock3,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { mockAccounts } from "../../mocks/fixtures";
import { BrandLogo } from "../../shared/components/BrandLogo";
import { Badge } from "../../shared/components/ui";
import { roleHomeRoutes } from "../../shared/config/access";
import { roleLabels } from "../../shared/config/product";
import type { UserRole } from "../../shared/types/domain";
import { useAuth } from "../auth/AuthContext";
import { useState } from "react";

const roleDescriptions: Record<UserRole, string> = {
  lecturer: "Isi availability, buat event, tambahkan peserta, dan jawab undangan.",
  admin: "Pantau event, data dosen, dan status integrasi.",
};

function destinationForRole(returnTo: string, role: UserRole): string {
  const isLecturerRoute = returnTo.startsWith("/lecturer") || returnTo === "/availability";
  const isAdminRoute = returnTo.startsWith("/admin");
  const isLegacyRoute = returnTo.startsWith("/coordinator") || returnTo.startsWith("/requests");

  if (isLegacyRoute) return roleHomeRoutes[role];
  if (isLecturerRoute && role !== "lecturer") return roleHomeRoutes[role];
  if (isAdminRoute && role !== "admin") return roleHomeRoutes[role];
  return returnTo === "/" ? roleHomeRoutes[role] : returnTo;
}

export function LoginPage() {
  const { user, signInAs } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [loadingRole, setLoadingRole] = useState<UserRole | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const stateFrom = (location.state as { from?: unknown } | null)?.from;
  const returnTo = (() => {
    if (typeof stateFrom === "string" && stateFrom.startsWith("/") && !stateFrom.startsWith("//")) return stateFrom;
    if (stateFrom && typeof stateFrom === "object" && "pathname" in stateFrom) {
      const route = stateFrom as { pathname?: string; search?: string; hash?: string };
      if (route.pathname?.startsWith("/") && !route.pathname.startsWith("//")) {
        return `${route.pathname}${route.search ?? ""}${route.hash ?? ""}`;
      }
    }
    return "/";
  })();

  if (user) return <Navigate to={destinationForRole(returnTo, user.role)} replace />;

  const handleMockLogin = async (role: UserRole) => {
    setLoadingRole(role);
    setNotice(null);
    try {
      const signedIn = await signInAs(role);
      navigate(destinationForRole(returnTo, signedIn.role), { replace: true });
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : "Akun demo belum dapat dibuka.");
    } finally {
      setLoadingRole(null);
    }
  };

  return (
    <main className="min-h-screen bg-white">
      <header className="sticky top-0 z-30 bg-white shadow-[0_8px_30px_rgba(15,23,42,0.07)]">
        <div className="bg-primary text-white">
          <div className="mx-auto flex h-8 max-w-[1440px] items-center justify-between px-5 text-[10px] font-bold uppercase tracking-[0.13em] sm:px-8 lg:px-10">
            <span>Fakultas Informatika</span>
            <span className="inline-flex items-center gap-1.5 text-white/85"><Clock3 size={12} /> Asia/Jakarta · WIB</span>
          </div>
        </div>
        <div className="mx-auto flex h-[82px] max-w-[1440px] items-center justify-between gap-5 px-5 sm:px-8 lg:px-10">
          <a href="#beranda" aria-label="SiTa, kembali ke beranda"><BrandLogo /></a>
          <nav className="hidden items-center gap-7 md:flex" aria-label="Navigasi halaman login">
            <a href="#fitur" className="text-sm font-bold text-slate-600 transition hover:text-primary">Cara Kerja</a>
            <a href="#role-pengguna" className="text-sm font-bold text-slate-600 transition hover:text-primary">Role Pengguna</a>
          </nav>
          <a href="#akses-demo" className="button-primary">Mulai Demo <ArrowRight size={16} /></a>
        </div>
      </header>

      <section id="beranda" className="login-hero scroll-mt-28">
        <div className="mx-auto grid min-h-[calc(100vh-7.125rem)] max-w-[1440px] items-center gap-12 px-5 py-14 sm:px-8 lg:grid-cols-[minmax(0,1.08fr)_minmax(420px,0.78fr)] lg:px-10 lg:py-16 xl:gap-20">
          <div className="page-enter relative z-10">
            <Badge tone="primary"><CalendarPlus size={13} /> Penjadwalan event akademik</Badge>
            <h1 className="mt-6 max-w-3xl text-4xl font-black leading-[1.03] tracking-[-0.05em] text-slate-950 sm:text-5xl lg:text-6xl xl:text-[4.6rem]">
              Buat event.
              <span className="hero-word-accent block">Undang. Selesai.</span>
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
              Isi availability, tentukan agenda, tambahkan peserta, lalu temukan waktu yang paling cocok bersama.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#akses-demo" className="button-primary px-6">Coba Sekarang <ArrowRight size={17} /></a>
              <a href="#fitur" className="button-secondary px-6">Lihat Cara Kerja</a>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-5 gap-y-3 text-xs font-bold text-slate-600">
              {["Dua role yang jelas", "Satu bot Telegram", "Kalender dalam tahap demo"].map((item) => (
                <span key={item} className="inline-flex items-center gap-2"><CheckCircle2 size={16} className="text-emerald-600" /> {item}</span>
              ))}
            </div>
          </div>

          <section id="akses-demo" className="login-panel page-enter scroll-mt-36" aria-labelledby="login-panel-title">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-primary">Demo frontend</p>
                <h2 id="login-panel-title" className="mt-2 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">Pilih ruang kerja</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">Tidak memerlukan akun atau backend untuk mencoba.</p>
              </div>
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary"><Users size={20} /></span>
            </div>
            <div className="mt-6 space-y-3">
              {mockAccounts.map((account) => (
                <button
                  key={account.id}
                  type="button"
                  className="group flex w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:-translate-y-0.5 hover:border-red-200 hover:bg-red-50/40 hover:shadow-lg disabled:opacity-60"
                  onClick={() => void handleMockLogin(account.role)}
                  disabled={loadingRole !== null}
                >
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-700 transition group-hover:bg-primary group-hover:text-white">
                    {account.role === "lecturer" ? <CalendarCheck2 size={19} /> : <ShieldCheck size={19} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-extrabold text-slate-950">{loadingRole === account.role ? "Menyiapkan…" : `Masuk sebagai ${roleLabels[account.role]}`}</span>
                    <span className="mt-0.5 block text-xs leading-5 text-slate-500">{roleDescriptions[account.role]}</span>
                  </span>
                  <ArrowRight size={17} className="text-slate-400 transition group-hover:translate-x-1 group-hover:text-primary" />
                </button>
              ))}
            </div>
            {notice && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800" role="alert">{notice}</p>}
            <p className="mt-5 flex items-start gap-2 text-[11px] leading-5 text-slate-500"><ShieldCheck className="mt-0.5 shrink-0 text-emerald-600" size={14} /> Semua data demo hanya tersimpan pada browser Anda.</p>
          </section>
        </div>
      </section>

      <section id="fitur" className="scroll-mt-28 bg-slate-50 py-16 sm:py-20">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8 lg:px-10">
          <div className="text-center"><p className="text-xs font-extrabold uppercase tracking-[0.15em] text-primary">Cara kerja</p><h2 className="mt-3 text-3xl font-black text-slate-950 sm:text-4xl">Empat langkah yang mudah dipahami</h2></div>
          <div className="mt-10 grid gap-5 md:grid-cols-4">
            {[
              [CalendarPlus, "Buat event", "Isi nama, agenda, tanggal, waktu, dan lokasi."],
              [Users, "Tambah peserta", "Cari peserta berdasarkan nama atau kode dosen."],
              [Clock3, "Isi availability", "Setiap dosen menandai slot waktu yang tersedia."],
              [CalendarCheck2, "Pilih waktu terbaik", "Heatmap menyorot waktu yang cocok untuk paling banyak dosen."],
            ].map(([Icon, title, description], index) => {
              const Visual = Icon as typeof CalendarPlus;
              return <article key={String(title)} className="rounded-[1.35rem] border border-slate-200 bg-white p-6 shadow-[0_12px_36px_rgba(15,23,42,.05)]"><span className="text-xs font-black text-primary">0{index + 1}</span><span className="mt-4 grid h-11 w-11 place-items-center rounded-xl bg-primary-soft text-primary"><Visual size={20} /></span><h3 className="mt-5 font-black text-slate-950">{String(title)}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{String(description)}</p></article>;
            })}
          </div>
        </div>
      </section>

      <section id="role-pengguna" className="scroll-mt-28 bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-[1000px] px-5 sm:px-8 lg:px-10">
          <div className="grid gap-5 md:grid-cols-2">
            <article className="rounded-[1.5rem] border border-slate-200 p-7"><CalendarCheck2 className="text-primary" /><p className="mt-5 text-xs font-extrabold uppercase tracking-[0.14em] text-primary">Dosen</p><h2 className="mt-2 text-2xl font-black text-slate-950">Buat dan respons event</h2><p className="mt-3 text-sm leading-6 text-slate-600">Dosen membuat agenda, mengundang peserta, serta menerima undangan dari dosen lain.</p></article>
            <article className="rounded-[1.5rem] border border-slate-200 p-7"><ShieldCheck className="text-primary" /><p className="mt-5 text-xs font-extrabold uppercase tracking-[0.14em] text-primary">Admin</p><h2 className="mt-2 text-2xl font-black text-slate-950">Pantau sistem</h2><p className="mt-3 text-sm leading-6 text-slate-600">Admin melihat seluruh event, data dosen, respons peserta, dan status integrasi.</p></article>
          </div>
        </div>
      </section>
    </main>
  );
}
