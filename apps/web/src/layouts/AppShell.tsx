import {
  CalendarDays,
  CalendarPlus,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  UserCircle,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { BrandLogo } from "../components/BrandLogo";
import { Badge } from "../components/ui";
import { isMockApi, roleLabels } from "../config/product";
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
    { label: "Buat Event", to: "/lecturer/events/new", icon: CalendarPlus },
    { label: "Event Saya", to: "/lecturer/events", icon: CalendarDays },
    { label: "Undangan", to: "/lecturer/invitations", icon: Link2 },
    { label: "Profil", to: "/lecturer/profile", icon: UserCircle },
  ],
  admin: [
    { label: "Dashboard", to: "/admin/dashboard", icon: LayoutDashboard },
    { label: "Semua Event", to: "/admin/events", icon: CalendarDays },
    { label: "Data Dosen", to: "/admin/users", icon: Users },
    { label: "Integrasi", to: "/admin/integrations", icon: Link2 },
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
  const navItems = navigation[user.role];

  const handleSignOut = async () => {
    await signOut();
    navigate("/login", { replace: true });
  };

  const links = navItems.map(({ label, to, icon: Icon }) => (
    <NavLink
      key={to}
      to={to}
      onClick={() => setMenuOpen(false)}
      className={({ isActive }) =>
        `group inline-flex min-h-10 items-center gap-2 rounded-xl px-3 text-[13px] font-bold transition ${
          isActive
            ? "bg-slate-950 text-white shadow-lg shadow-slate-950/10"
            : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"
        }`
      }
    >
      <Icon size={16} aria-hidden="true" />
      {label}
    </NavLink>
  ));

  return (
    <div className="app-canvas min-h-screen">
      <a className="skip-link" href="#main-content">Lewati ke konten utama</a>
      <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-xl">
        <span className="absolute inset-x-0 top-0 h-[3px] bg-primary" aria-hidden="true" />
        <div className="mx-auto flex h-[76px] max-w-[1580px] items-center gap-4 px-4 sm:px-6 lg:px-8">
          <BrandLogo />
          <nav className="hidden min-w-0 flex-1 items-center justify-center gap-1 lg:flex" aria-label="Navigasi utama">
            {links}
          </nav>
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            {isMockApi && <Badge tone="warning">Demo frontend</Badge>}
            <div className="hidden border-l border-slate-200 pl-4 text-right sm:block">
              <p className="max-w-44 truncate text-sm font-extrabold text-slate-950">{user.name}</p>
              <p className="text-[11px] font-semibold text-slate-500">{roleLabels[user.role]}</p>
            </div>
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary-soft text-xs font-black text-primary ring-1 ring-red-100">
              {initials(user.name)}
            </span>
            <button type="button" className="icon-button hidden lg:inline-grid" onClick={() => void handleSignOut()} aria-label="Keluar">
              <LogOut size={18} aria-hidden="true" />
            </button>
            <button type="button" className="icon-button lg:hidden" onClick={() => setMenuOpen(true)} aria-label="Buka menu">
              <Menu size={21} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {menuOpen && (
        <button type="button" aria-label="Tutup navigasi" className="fixed inset-0 z-40 bg-slate-950/55" onClick={() => setMenuOpen(false)} />
      )}
      {menuOpen && (
        <aside className="fixed inset-y-0 right-0 z-50 flex w-[min(88vw,23rem)] flex-col bg-white p-4 shadow-2xl" aria-label="Navigasi seluler">
          <div className="flex items-center justify-between border-b border-slate-200 pb-4">
            <BrandLogo />
            <button type="button" className="icon-button" onClick={() => setMenuOpen(false)} aria-label="Tutup menu">
              <X size={20} aria-hidden="true" />
            </button>
          </div>
          <nav className="mt-4 flex flex-1 flex-col gap-1">{links}</nav>
          <button type="button" onClick={() => void handleSignOut()} className="button-secondary w-full">
            <LogOut size={17} aria-hidden="true" /> Keluar
          </button>
        </aside>
      )}

      <main id="main-content" className="mx-auto w-full max-w-[1580px] px-4 py-5 sm:px-6 sm:py-7 lg:px-8 lg:py-8">
        <Outlet />
      </main>
    </div>
  );
}
