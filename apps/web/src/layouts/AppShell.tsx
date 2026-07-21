import {
  Activity,
  CalendarCheck,
  CalendarDays,
  CalendarPlus,
  ClipboardCheck,
  FileClock,
  Gauge,
  History,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  SlidersHorizontal,
  UserCircle,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { BrandLogo } from "../components/BrandLogo";
import { Badge } from "../components/ui";
import { isMockApi, roleLabels, showFutureWorkspaces } from "../config/product";
import { useAuth } from "../features/auth/AuthContext";
import type { UserRole } from "../types/domain";

interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
}

const navigation: Record<UserRole, readonly NavItem[]> = {
  lecturer: [
    { label: "Beranda", to: "/lecturer/dashboard", icon: LayoutDashboard },
    { label: "Ketersediaan", to: "/lecturer/availability", icon: CalendarCheck },
    { label: "Undangan", to: "/lecturer/invitations", icon: Inbox },
    { label: "Jadwal Saya", to: "/lecturer/schedule", icon: CalendarDays },
    { label: "Profil", to: "/lecturer/profile", icon: UserCircle },
  ],
  coordinator: [
    { label: "Dashboard", to: "/coordinator/dashboard", icon: LayoutDashboard },
    { label: "Permintaan Jadwal", to: "/coordinator/requests", icon: FileClock },
    { label: "Buat Jadwal", to: "/coordinator/requests/new", icon: CalendarPlus },
    { label: "Kalender", to: "/coordinator/calendar", icon: CalendarDays },
    { label: "Approval", to: "/coordinator/requests/req-003/approval", icon: ClipboardCheck },
    { label: "Audit", to: "/coordinator/audit", icon: History },
  ],
  admin: [
    { label: "Dashboard", to: "/admin/dashboard", icon: LayoutDashboard },
    { label: "Pengguna", to: "/admin/users", icon: Users },
    { label: "Role & Akses", to: "/admin/roles", icon: ShieldCheck },
    { label: "Periode Akademik", to: "/admin/academic-periods", icon: CalendarDays },
    { label: "Integrasi", to: "/admin/integrations", icon: Activity },
    { label: "Pengaturan", to: "/admin/settings", icon: SlidersHorizontal },
    { label: "Audit Log", to: "/admin/audit-logs", icon: History },
    { label: "Status Sistem", to: "/admin/system-status", icon: Gauge },
  ],
};

const m1Navigation: Record<UserRole, readonly NavItem[]> = {
  lecturer: [
    { label: "Beranda", to: "/lecturer/dashboard", icon: LayoutDashboard },
    { label: "Ketersediaan", to: "/lecturer/availability", icon: CalendarCheck },
    { label: "Profil & Telegram", to: "/lecturer/profile", icon: UserCircle },
  ],
  coordinator: [
    { label: "Dashboard", to: "/coordinator/dashboard", icon: LayoutDashboard },
  ],
  admin: [
    { label: "Dashboard", to: "/admin/dashboard", icon: LayoutDashboard },
  ],
};

function initials(name: string) {
  return name
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0])
    .join("");
}

export function AppShell() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate("/login", { replace: true });
  };

  const navItems = showFutureWorkspaces
    ? navigation[user.role]
    : m1Navigation[user.role];

  return (
    <div className="app-canvas min-h-screen">
      <a className="skip-link" href="#main-content">Lewati ke konten utama</a>

      <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-xl">
        <span className="absolute inset-x-0 top-0 h-[3px] bg-primary" aria-hidden="true" />
        <div className="mx-auto flex h-[76px] max-w-[1680px] items-center gap-4 px-4 sm:px-6 lg:px-8">
          <div className="shrink-0 pr-1 xl:pr-4">
            <BrandLogo />
          </div>

          <nav className="nav-scrollbar hidden min-w-0 flex-1 items-center justify-center gap-1 overflow-x-auto xl:flex" aria-label="Navigasi utama">
            {navItems.map(({ label, to, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `group relative inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl px-3 text-[13px] font-bold transition ${
                    isActive
                      ? "bg-slate-950 text-white shadow-lg shadow-slate-950/10"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"
                  }`
                }
              >
                <Icon size={15} className="hidden 2xl:block" aria-hidden="true" />
                {label}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
            {isMockApi && <span className="hidden 2xl:inline-flex"><Badge tone="warning">Mode demo</Badge></span>}
            <div className="hidden border-l border-slate-200 pl-4 text-right 2xl:block">
              <p className="max-w-44 truncate text-sm font-extrabold text-slate-950">{user.name}</p>
              <p className="text-[11px] font-semibold text-slate-500">{roleLabels[user.role]}</p>
            </div>
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary-soft text-xs font-black text-primary ring-1 ring-red-100" aria-hidden="true">
              {initials(user.name)}
            </span>
            <button
              type="button"
              className="icon-button hidden xl:inline-grid"
              onClick={() => void handleSignOut()}
              aria-label="Keluar"
              title="Keluar"
            >
              <LogOut size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="icon-button xl:hidden"
              onClick={() => setMenuOpen(true)}
              aria-label="Buka menu navigasi"
              aria-expanded={menuOpen}
            >
              <Menu size={21} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {menuOpen && (
        <button
          type="button"
          aria-label="Tutup navigasi"
          className="fixed inset-0 z-40 bg-slate-950/55 backdrop-blur-sm xl:hidden"
          onClick={() => setMenuOpen(false)}
        />
      )}

      {menuOpen && <aside
        className="fixed inset-y-0 right-0 z-50 flex w-[min(88vw,23rem)] flex-col overflow-hidden bg-[#09152f] text-white shadow-2xl xl:hidden"
        aria-label="Navigasi seluler"
      >
        <div className="relative border-b border-white/10 p-5">
          <div className="absolute inset-0 opacity-20 [background-image:linear-gradient(rgba(255,255,255,.16)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.16)_1px,transparent_1px)] [background-size:42px_42px]" aria-hidden="true" />
          <div className="relative flex items-center justify-between gap-4">
            <BrandLogo inverse />
            <button type="button" className="icon-button text-white hover:bg-white/10 hover:text-white" onClick={() => setMenuOpen(false)} aria-label="Tutup menu">
              <X size={20} aria-hidden="true" />
            </button>
          </div>
          <div className="relative mt-5 rounded-2xl border border-white/10 bg-white/[0.06] p-4">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-red-300">Ruang kerja</p>
            <p className="mt-1 text-sm font-extrabold">{roleLabels[user.role]}</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {navItems.map(({ label, to, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={() => setMenuOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-bold transition ${
                  isActive ? "bg-primary text-white shadow-lg shadow-red-950/25" : "text-white/70 hover:bg-white/[0.08] hover:text-white"
                }`
              }
            >
              <Icon size={18} aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-white/10 p-4">
          <div className="mb-3 flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/10 text-xs font-black">{initials(user.name)}</span>
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold">{user.name}</p>
              <p className="text-xs text-white/50">{roleLabels[user.role]}</p>
            </div>
          </div>
          <button type="button" onClick={() => void handleSignOut()} className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 px-4 py-2.5 text-sm font-bold text-white/80 transition hover:bg-white/10 hover:text-white">
            <LogOut size={17} aria-hidden="true" /> Keluar
          </button>
        </div>
      </aside>}

      <main id="main-content" className="mx-auto w-full max-w-[1580px] px-4 py-5 sm:px-6 sm:py-7 lg:px-8 lg:py-8">
        <Outlet />
      </main>
    </div>
  );
}
