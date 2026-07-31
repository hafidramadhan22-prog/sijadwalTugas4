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
  { role: "lecturer", path: "/lecturer/dashboard", marker: /Selamat datang, Dosen Demo/i },
  { role: "lecturer", path: "/lecturer/events", marker: /Event yang Anda buat/i },
  { role: "lecturer", path: "/lecturer/events/new", marker: /Satu form, langsung bagikan/i },
  { role: "lecturer", path: "/lecturer/events/event-001", marker: /Sinkronisasi Proyek SiTa/i },
  { role: "lecturer", path: "/lecturer/invitations", marker: /Event yang mengundang Anda/i },
  { role: "lecturer", path: "/lecturer/profile", marker: /^Dosen Demo$/i },
  { role: "admin", path: "/admin/dashboard", marker: /Pantau aktivitas SiTa/i },
  { role: "admin", path: "/admin/events", marker: /^Semua event$/i },
  { role: "admin", path: "/admin/events/event-001", marker: /Sinkronisasi Proyek SiTa/i },
  { role: "admin", path: "/admin/users", marker: /Dosen SiTa/i },
  { role: "admin", path: "/admin/integrations", marker: /Satu bot, satu alur/i },
];

describe("route aktif tidak menghasilkan halaman kosong", () => {
  it.each(routeCases)("membuka $path untuk $role", async ({ role, path, marker }) => {
    renderApp(path, role);
    expect(await screen.findByRole("heading", { name: marker, level: 1 })).toBeInTheDocument();
    expect(screen.queryByText(/Akses ditolak/i)).not.toBeInTheDocument();
  });
});
