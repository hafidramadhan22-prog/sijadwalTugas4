import {
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  LayoutDashboard,
  Link2,
  UserCircle,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { UserRole } from "../types/domain";

export interface NavigationItem {
  label: string;
  to: string;
  icon: LucideIcon;
  end?: boolean;
}

/**
 * Satu sumber navigasi untuk desktop dan mobile.
 * Hak akses tetap ditentukan oleh route guard dan wajib divalidasi ulang backend.
 */
export const roleNavigation: Record<UserRole, readonly NavigationItem[]> = {
  lecturer: [
    { label: "Beranda", to: "/lecturer/dashboard", icon: LayoutDashboard },
    { label: "Buat Event", to: "/lecturer/events/new", icon: CalendarPlus },
    { label: "Availability", to: "/lecturer/availability", icon: CalendarClock },
    { label: "Event Saya", to: "/lecturer/events", icon: CalendarDays, end: true },
    { label: "Undangan", to: "/lecturer/invitations", icon: Link2 },
    { label: "Profil", to: "/lecturer/profile", icon: UserCircle },
  ],
  admin: [
    { label: "Dashboard", to: "/admin/dashboard", icon: LayoutDashboard },
    { label: "Semua Event", to: "/admin/events", icon: CalendarDays },
    { label: "Availability", to: "/admin/availability", icon: CalendarClock },
    { label: "Data Dosen", to: "/admin/users", icon: Users },
    { label: "Integrasi", to: "/admin/integrations", icon: Link2 },
  ],
};
