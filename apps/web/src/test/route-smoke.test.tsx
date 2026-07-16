import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { UserRole } from "../types/domain";
import { renderApp } from "./renderApp";

interface RouteCase {
  role: UserRole;
  path: string;
  marker: RegExp;
}

const routeCases: RouteCase[] = [
  { role: "lecturer", path: "/lecturer/dashboard", marker: /Selamat datang, Dosen/i },
  { role: "lecturer", path: "/lecturer/availability", marker: /Kalender ketersediaan/i },
  { role: "lecturer", path: "/lecturer/invitations", marker: /^Undangan$/i },
  { role: "lecturer", path: "/lecturer/invitations/inv-001", marker: /Pertemuan Bu Ani dan Pak Budi/i },
  { role: "lecturer", path: "/lecturer/schedule", marker: /Jadwal saya/i },
  { role: "lecturer", path: "/lecturer/profile", marker: /^Profil$/i },
  { role: "coordinator", path: "/coordinator/dashboard", marker: /Selamat datang, Koordinator/i },
  { role: "coordinator", path: "/coordinator/requests", marker: /^Permintaan jadwal$/i },
  { role: "coordinator", path: "/coordinator/requests/new", marker: /Buat jadwal baru/i },
  { role: "coordinator", path: "/coordinator/requests/req-001", marker: /Rapat Evaluasi Kurikulum/i },
  { role: "coordinator", path: "/coordinator/requests/req-001/results", marker: /Top-3 proposal jadwal/i },
  { role: "coordinator", path: "/coordinator/requests/req-004/relaxation", marker: /Tinjau opsi relaksasi/i },
  { role: "coordinator", path: "/coordinator/requests/req-003/approval", marker: /Review sebelum booking/i },
  { role: "coordinator", path: "/coordinator/calendar", marker: /Kalender koordinator/i },
  { role: "coordinator", path: "/coordinator/audit", marker: /Audit scheduling/i },
  { role: "admin", path: "/admin/dashboard", marker: /Selamat datang, Admin/i },
  { role: "admin", path: "/admin/users", marker: /^Pengguna$/i },
  { role: "admin", path: "/admin/users/user-l1", marker: /Dr. Ani Widya/i },
  { role: "admin", path: "/admin/roles", marker: /Role & akses/i },
  { role: "admin", path: "/admin/settings", marker: /Pengaturan sistem/i },
  { role: "admin", path: "/admin/academic-periods", marker: /Periode akademik/i },
  { role: "admin", path: "/admin/integrations", marker: /^Integrasi$/i },
  { role: "admin", path: "/admin/audit-logs", marker: /Audit log/i },
  { role: "admin", path: "/admin/system-status", marker: /Status sistem/i },
];

describe("route smoke", () => {
  it.each(routeCases)("membuka $path untuk $role tanpa blank page", async ({ role, path, marker }) => {
    renderApp(path, role);
    expect(
      await screen.findByRole("heading", { name: marker, level: 1 }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/403 · Akses ditolak/i)).not.toBeInTheDocument();
  });
});
