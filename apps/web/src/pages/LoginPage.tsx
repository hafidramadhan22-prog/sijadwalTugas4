import {
  ArrowRight,
  BookOpenCheck,
  Building2,
  CalendarCheck2,
  CalendarRange,
  CheckCircle2,
  Clock3,
  GraduationCap,
  History,
  LockKeyhole,
  Mail,
  Menu,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { BrandLogo } from "../components/BrandLogo";
import { Toast } from "../components/feedback";
import { Badge, Button, TextInput } from "../components/ui";
import { roleHomeRoutes } from "../config/access";
import { isMockApi } from "../config/product";
import { useAuth } from "../features/auth/AuthContext";
import { mockAccounts } from "../mocks/fixtures";
import { authService } from "../services/auth";
import type { UserRole } from "../types/domain";

const roleDescriptions: Record<UserRole, string> = {
  lecturer: "Atur ketersediaan dan respons proposal jadwal.",
  coordinator: "Kelola request, hasil solver, dan approval.",
  admin: "Kelola akun, integrasi, konfigurasi, dan audit.",
};

const roleLabels: Record<UserRole, string> = {
  lecturer: "Dosen",
  coordinator: "Koordinator",
  admin: "Admin",
};

const rolePresentation: Record<
  UserRole,
  { title: string; icon: typeof GraduationCap }
> = {
  lecturer: { title: "Ruang Kerja Dosen", icon: GraduationCap },
  coordinator: { title: "Ruang Kerja Koordinator", icon: CalendarRange },
  admin: { title: "Ruang Kerja Admin", icon: ShieldCheck },
};

const loginNavItems = [
  { id: "beranda", label: "Beranda" },
  { id: "fitur", label: "Fitur" },
  { id: "keamanan", label: "Keamanan" },
  { id: "role-pengguna", label: "Role Pengguna" },
] as const;

type LoginSection = (typeof loginNavItems)[number]["id"];

export function LoginPage() {
  const { user, signInAs, loadError, refreshSession } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [loadingRole, setLoadingRole] = useState<UserRole | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [magicEmail, setMagicEmail] = useState("");
  const [magicSending, setMagicSending] = useState(false);
  const [magicSent, setMagicSent] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<LoginSection>("beranda");

  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((left, right) => right.intersectionRatio - left.intersectionRatio)[0];
        if (visible && loginNavItems.some((item) => item.id === visible.target.id)) {
          setActiveSection(visible.target.id as LoginSection);
        }
      },
      { rootMargin: "-30% 0px -55%", threshold: [0.05, 0.25, 0.5] },
    );
    loginNavItems.forEach((item) => {
      const section = document.getElementById(item.id);
      if (section) observer.observe(section);
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [menuOpen]);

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

  if (user) {
    return <Navigate to={returnTo === "/" ? roleHomeRoutes[user.role] : returnTo} replace />;
  }

  const handleMockLogin = async (role: UserRole) => {
    setLoadingRole(role);
    try {
      const signedIn = await signInAs(role);
      navigate(returnTo === "/" ? roleHomeRoutes[signedIn.role] : returnTo, { replace: true });
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : "Akun demo belum dapat dibuka.");
    } finally {
      setLoadingRole(null);
    }
  };

  const startOAuth = (provider: "google" | "microsoft") => {
    setNotice(null);
    try {
      authService.startOAuth(provider, returnTo);
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : "OAuth belum dapat dimulai.");
    }
  };

  const requestMagicLink = async () => {
    setMagicSending(true);
    setNotice(null);
    try {
      await authService.requestMagicLink(magicEmail, returnTo);
      setMagicSent(true);
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : "Tautan belum dapat dikirim.");
    } finally {
      setMagicSending(false);
    }
  };

  const navigateTo = (section: LoginSection) => {
    setActiveSection(section);
    setMenuOpen(false);
  };

  const navLinkClass = (section: LoginSection) =>
    `relative inline-flex min-h-11 items-center px-1 text-sm font-bold transition after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:origin-left after:bg-primary after:transition-transform ${
      activeSection === section
        ? "text-slate-950 after:scale-x-100"
        : "text-slate-600 after:scale-x-0 hover:text-primary hover:after:scale-x-100"
    }`;

  return (
    <main className="min-h-screen bg-white">
      <header className="sticky top-0 z-30 bg-white shadow-[0_8px_30px_rgba(15,23,42,0.07)]">
        <div className="bg-primary text-white">
          <div className="mx-auto flex h-8 max-w-[1440px] items-center justify-between px-5 text-[10px] font-bold uppercase tracking-[0.13em] sm:px-8 lg:px-10">
            <span>Fakultas Informatika</span>
            <span className="inline-flex items-center gap-1.5 text-white/85"><Clock3 size={12} aria-hidden="true" /> Asia/Jakarta · WIB</span>
          </div>
        </div>
        <div className="mx-auto flex h-[82px] max-w-[1440px] items-center justify-between gap-5 px-5 sm:px-8 lg:px-10">
          <a href="#beranda" onClick={() => navigateTo("beranda")} aria-label="SIJADWAL-AI, kembali ke beranda">
            <BrandLogo />
          </a>

          <nav className="hidden items-center gap-7 lg:flex" aria-label="Navigasi halaman login">
            {loginNavItems.map((item) => (
              <a key={item.id} href={`#${item.id}`} className={navLinkClass(item.id)} onClick={() => navigateTo(item.id)}>
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <a href="#akses-demo" className="button-primary hidden shrink-0 sm:inline-flex">
              {isMockApi ? "Akses Demo" : "Masuk"} <ArrowRight size={16} aria-hidden="true" />
            </a>
            <button
              type="button"
              className="icon-button lg:hidden"
              aria-label={menuOpen ? "Tutup menu" : "Buka menu"}
              aria-expanded={menuOpen}
              aria-controls="login-mobile-navigation"
              onClick={() => setMenuOpen((current) => !current)}
            >
              {menuOpen ? <X size={21} aria-hidden="true" /> : <Menu size={21} aria-hidden="true" />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav id="login-mobile-navigation" className="border-t border-slate-200 bg-white px-5 py-4 shadow-xl lg:hidden" aria-label="Navigasi seluler halaman login">
            <div className="mx-auto grid max-w-[1440px] gap-1">
              {loginNavItems.map((item) => (
                <a key={item.id} href={`#${item.id}`} onClick={() => navigateTo(item.id)} className={`rounded-xl px-4 py-3 text-sm font-bold transition ${activeSection === item.id ? "bg-primary-soft text-primary" : "text-slate-700 hover:bg-slate-100"}`}>
                  {item.label}
                </a>
              ))}
              <a href="#akses-demo" onClick={() => setMenuOpen(false)} className="button-primary mt-2 w-full">{isMockApi ? "Akses Demo" : "Masuk"}</a>
            </div>
          </nav>
        )}
      </header>

      <section id="beranda" className="login-hero scroll-mt-28">
        <div className="mx-auto grid min-h-[calc(100vh-7.125rem)] max-w-[1440px] items-center gap-12 px-5 py-14 sm:px-8 lg:grid-cols-[minmax(0,1.08fr)_minmax(430px,0.78fr)] lg:px-10 lg:py-16 xl:gap-20">
          <div className="page-enter relative z-10">
            <Badge tone="primary"><Sparkles size={13} aria-hidden="true" /> Penjadwalan akademik terpadu</Badge>
            <h1 className="mt-6 max-w-3xl text-4xl font-black leading-[1.03] tracking-[-0.05em] text-slate-950 sm:text-5xl lg:text-6xl xl:text-[4.6rem]">
              Satu ruang untuk
              <span className="hero-word-accent block">jadwal tanpa bentrok.</span>
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
              SIJADWAL-AI menyatukan ketersediaan dosen, proses koordinasi, dan kontrol administrasi Fakultas Informatika dalam alur yang transparan.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#akses-demo" className="button-primary px-6">{isMockApi ? "Mulai Demo" : "Masuk ke Sistem"} <ArrowRight size={17} aria-hidden="true" /></a>
              <a href="#fitur" onClick={() => navigateTo("fitur")} className="button-secondary px-6">Jelajahi Fitur</a>
            </div>

            <div className="mt-8 flex flex-wrap gap-x-5 gap-y-3 text-xs font-bold text-slate-600">
              {["Constraint bebas bentrok", "Approval eksplisit", "Audit dapat ditelusuri"].map((item) => (
                <span key={item} className="inline-flex items-center gap-2">
                  <CheckCircle2 size={16} className="text-emerald-600" aria-hidden="true" /> {item}
                </span>
              ))}
            </div>

            <dl className="mt-10 grid max-w-2xl grid-cols-3 border-t border-slate-300/80 pt-7">
              {[
                ["M1", "Fase aktif"],
                ["WIB", "Zona waktu"],
                ["3", "Role terpisah"],
              ].map(([value, label]) => (
                <div key={label}>
                  <dt className="text-2xl font-black text-slate-950 sm:text-3xl">{value}</dt>
                  <dd className="mt-1 text-[11px] font-medium text-slate-500 sm:text-xs">{label}</dd>
                </div>
              ))}
            </dl>
          </div>

          <section id="akses-demo" className="login-panel page-enter scroll-mt-36" aria-labelledby="login-panel-title">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-primary">Akses sistem</p>
                <h2 id="login-panel-title" className="mt-2 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">Selamat datang</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">{isMockApi ? "Pilih akun demo atau gunakan jalur identitas kampus." : "Masuk dengan identitas kampus untuk membuka ruang kerja sesuai role."}</p>
              </div>
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary">
                <Users size={20} aria-hidden="true" />
              </span>
            </div>

            {isMockApi && <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-5 text-amber-900">
              <div className="flex gap-2.5">
                <Building2 className="mt-0.5 shrink-0" size={16} aria-hidden="true" />
                <p><strong>Mode demo aktif.</strong> Data tersimpan lokal pada perangkat ini. Role production tetap ditentukan backend.</p>
              </div>
            </div>}

            {isMockApi && <div className="mt-5 space-y-2.5">
              {mockAccounts.map((account) => {
                const RoleIcon = rolePresentation[account.role].icon;
                return (
                  <button
                    key={account.id}
                    type="button"
                    className="group flex w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 text-left transition duration-200 hover:-translate-y-0.5 hover:border-red-200 hover:bg-red-50/40 hover:shadow-lg disabled:cursor-wait disabled:opacity-60"
                    onClick={() => void handleMockLogin(account.role)}
                    disabled={loadingRole !== null}
                  >
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-700 ring-1 ring-slate-200 transition group-hover:bg-primary group-hover:text-white group-hover:ring-red-200">
                      <RoleIcon size={19} aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-extrabold text-slate-950">
                        {loadingRole === account.role ? "Menyiapkan workspace…" : `Masuk sebagai ${roleLabels[account.role]}`}
                      </span>
                      <span className="mt-0.5 block text-xs leading-5 text-slate-500">{roleDescriptions[account.role]}</span>
                    </span>
                    <ArrowRight size={17} className="text-slate-400 transition group-hover:translate-x-1 group-hover:text-primary" aria-hidden="true" />
                  </button>
                );
              })}
            </div>}

            <div className="my-5 flex items-center gap-3 text-[10px] font-extrabold uppercase tracking-[0.13em] text-slate-400">
              <span className="h-px flex-1 bg-slate-200" /> Identitas kampus <span className="h-px flex-1 bg-slate-200" />
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <Button variant="secondary" onClick={() => startOAuth("microsoft")}>Microsoft</Button>
              <Button variant="secondary" onClick={() => startOAuth("google")}>Google</Button>
            </div>
            <form
              className="mt-2.5 flex gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                void requestMagicLink();
              }}
            >
              <label className="sr-only" htmlFor="campus-email">Email kampus</label>
              <TextInput id="campus-email" type="email" required value={magicEmail} onChange={(event) => setMagicEmail(event.target.value)} placeholder="nama@telkomuniversity.ac.id" autoComplete="email" />
              <Button variant="secondary" type="submit" disabled={magicSending} aria-label="Kirim tautan ke email kampus"><Mail size={18} aria-hidden="true" /></Button>
            </form>
            {magicSent && <div className="mt-3"><Toast>Jika email terdaftar, tautan masuk akan segera dikirim. Periksa inbox dan folder spam.</Toast></div>}
            {loadError && <div className="mt-3"><Toast tone="error">{loadError} <button type="button" className="ml-1 underline" onClick={() => void refreshSession()}>Coba lagi</button></Toast></div>}
            {notice && <div className="mt-3"><Toast tone="info">{notice}</Toast></div>}

            <p className="mt-4 flex items-start gap-2 text-[11px] leading-5 text-slate-500">
              <ShieldCheck className="mt-0.5 shrink-0 text-emerald-600" size={14} aria-hidden="true" />
              Login M1 hanya meminta identitas dasar. Izin kalender diminta terpisah pada fase integrasi kalender.
            </p>
          </section>
        </div>
      </section>

      <section id="fitur" className="scroll-mt-28 bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10">
          <div className="max-w-2xl">
            <p className="text-xs font-extrabold uppercase tracking-[0.15em] text-primary">Fitur utama</p>
            <h2 className="mt-3 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">Mulai dari input yang jelas, berkembang sesuai milestone.</h2>
            <p className="mt-4 text-sm leading-7 text-slate-600">M1 mengaktifkan identitas, penautan Telegram, dan form ketersediaan. Solver, sidang, serta kalender hadir bertahap setelah kontraknya siap.</p>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {[
              [CalendarCheck2, "Ketersediaan mingguan", "Dosen memilih slot kosong, melihat busy calendar, dan melakukan override hanya melalui konfirmasi."],
              [BookOpenCheck, "Solver deterministik · M3", "Top-3 dan penjelasan akan berasal dari CP-SAT; frontend tidak menghitung atau mengurutkan ulang hasil."],
              [History, "Approval & audit · M4", "Proposal sidang tetap menunggu persetujuan sebelum booking dan notifikasi dijalankan."],
            ].map(([Icon, title, text], index) => {
              const Visual = Icon as typeof CalendarCheck2;
              return (
                <article key={String(title)} className="interactive-lift rounded-[1.35rem] border border-slate-200 bg-white p-6 shadow-[0_12px_36px_rgba(15,23,42,.06)] hover:border-red-200 hover:shadow-[0_20px_48px_rgba(15,23,42,.1)]">
                  <div className="flex items-center justify-between">
                    <span className="grid h-12 w-12 place-items-center rounded-2xl bg-primary-soft text-primary"><Visual size={21} aria-hidden="true" /></span>
                    <span className="text-4xl font-black text-slate-100">0{index + 1}</span>
                  </div>
                  <h3 className="mt-6 text-lg font-extrabold text-slate-950">{String(title)}</h3>
                  <p className="mt-3 text-sm leading-6 text-slate-600">{String(text)}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section id="keamanan" className="scroll-mt-28 bg-slate-50 py-16 sm:py-20">
        <div className="mx-auto grid max-w-[1280px] gap-10 px-5 sm:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:px-10">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.15em] text-primary">Keamanan proses</p>
            <h2 className="mt-3 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">Otomasi membantu. Keputusan penting tetap pada manusia.</h2>
            <p className="mt-4 text-sm leading-7 text-slate-600">Frontend tidak menentukan skor, mem-bypass constraint, atau melakukan booking sendiri. Authorization production tetap menjadi tanggung jawab backend.</p>
            <a href="#role-pengguna" onClick={() => navigateTo("role-pengguna")} className="mt-6 inline-flex items-center gap-2 text-sm font-extrabold text-primary hover:text-primary-hover">Lihat pembagian role <ArrowRight size={16} aria-hidden="true" /></a>
          </div>
          <div className="app-hero p-6 sm:p-8">
            <div className="relative grid gap-4 sm:grid-cols-2">
              {[
                [LockKeyhole, "Zero double booking", "Confirmed booking tidak dapat dipilih untuk override."],
                [ShieldCheck, "RBAC terpusat", "Menu dan route dilindungi sesuai role dan permission."],
                [Users, "Approval eksplisit", "Jadwal belum dianggap booked sebelum konfirmasi."],
                [History, "Audit read-only", "Peristiwa penting tidak dapat diedit dari frontend."],
              ].map(([Icon, title, text]) => {
                const Visual = Icon as typeof ShieldCheck;
                return (
                  <div key={String(title)} className="security-card">
                    <span className="security-icon"><Visual size={19} aria-hidden="true" /></span>
                    <h3 className="mt-3 text-sm font-extrabold text-white">{String(title)}</h3>
                    <p className="mt-1.5 text-xs leading-5 text-slate-300">{String(text)}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section id="role-pengguna" className="scroll-mt-28 bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-extrabold uppercase tracking-[0.15em] text-primary">Role pengguna</p>
              <h2 className="mt-3 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">Satu sistem, tiga ruang kerja yang jelas.</h2>
            </div>
            <a href="#akses-demo" className="button-primary shrink-0">Buka panel login <ArrowRight size={16} aria-hidden="true" /></a>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {(["lecturer", "coordinator", "admin"] as const).map((role) => {
              const RoleIcon = rolePresentation[role].icon;
              return (
                <article key={role} className="interactive-lift group relative overflow-hidden rounded-[1.35rem] border border-slate-200 bg-slate-50 p-6 hover:border-red-200 hover:bg-white hover:shadow-[0_18px_48px_rgba(15,23,42,.09)]">
                  <span className="absolute inset-x-0 top-0 h-1 bg-primary" aria-hidden="true" />
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-primary-soft text-primary transition group-hover:bg-primary group-hover:text-white"><RoleIcon size={21} aria-hidden="true" /></span>
                  <p className="mt-5 text-xs font-extrabold uppercase tracking-[0.12em] text-primary">{roleLabels[role]}</p>
                  <h3 className="mt-2 text-lg font-extrabold text-slate-950">{rolePresentation[role].title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{roleDescriptions[role]}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-800 bg-[#09152f] py-8 text-white">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-5 px-5 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-10">
          <BrandLogo inverse />
          <p className="max-w-xl text-xs leading-5 text-slate-400">Prototype penjadwalan Fakultas Informatika. Palet dan lockup masih provisional hingga aset brand resmi disediakan.</p>
        </div>
      </footer>
    </main>
  );
}
