import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { UserRole } from "../types/domain";
import { renderApp } from "./renderApp";

interface NavigationCase {
  role: UserRole;
  home: string;
  link: string;
  heading: RegExp;
}

const navigationCases: NavigationCase[] = [
  { role: "lecturer", home: "/lecturer/dashboard", link: "Beranda", heading: /Selamat datang, Dosen/i },
  { role: "lecturer", home: "/lecturer/dashboard", link: "Ketersediaan", heading: /Kalender ketersediaan/i },
  { role: "lecturer", home: "/lecturer/dashboard", link: "Undangan", heading: /^Undangan$/i },
  { role: "lecturer", home: "/lecturer/dashboard", link: "Jadwal Saya", heading: /Jadwal saya/i },
  { role: "lecturer", home: "/lecturer/dashboard", link: "Profil", heading: /^Profil$/i },
  { role: "coordinator", home: "/coordinator/dashboard", link: "Dashboard", heading: /Selamat datang, Koordinator/i },
  { role: "coordinator", home: "/coordinator/dashboard", link: "Permintaan Jadwal", heading: /^Permintaan jadwal$/i },
  { role: "coordinator", home: "/coordinator/dashboard", link: "Buat Jadwal", heading: /Buat jadwal baru/i },
  { role: "coordinator", home: "/coordinator/dashboard", link: "Kalender", heading: /Kalender koordinator/i },
  { role: "coordinator", home: "/coordinator/dashboard", link: "Approval", heading: /Review sebelum booking/i },
  { role: "coordinator", home: "/coordinator/dashboard", link: "Audit", heading: /Audit scheduling/i },
  { role: "admin", home: "/admin/dashboard", link: "Dashboard", heading: /Selamat datang, Admin/i },
  { role: "admin", home: "/admin/dashboard", link: "Pengguna", heading: /^Pengguna$/i },
  { role: "admin", home: "/admin/dashboard", link: "Role & Akses", heading: /Role & akses/i },
  { role: "admin", home: "/admin/dashboard", link: "Periode Akademik", heading: /Periode akademik/i },
  { role: "admin", home: "/admin/dashboard", link: "Integrasi", heading: /^Integrasi$/i },
  { role: "admin", home: "/admin/dashboard", link: "Pengaturan", heading: /Pengaturan sistem/i },
  { role: "admin", home: "/admin/dashboard", link: "Audit Log", heading: /Audit log/i },
  { role: "admin", home: "/admin/dashboard", link: "Status Sistem", heading: /Status sistem/i },
];

describe("navigasi setiap role", () => {
  it.each(navigationCases)("$role dapat membuka menu $link", async ({ role, home, link, heading }) => {
    const user = userEvent.setup();
    renderApp(home, role);
    await user.click(await screen.findByRole("link", { name: link }));
    expect(await screen.findByRole("heading", { name: heading, level: 1 })).toBeInTheDocument();
    expect(screen.queryByText(/403 · Akses ditolak/i)).not.toBeInTheDocument();
  });
});
