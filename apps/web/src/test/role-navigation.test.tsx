import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { UserRole } from "../shared/types/domain";
import { renderApp } from "./renderApp";

interface NavigationCase {
  role: UserRole;
  home: string;
  link: string;
  heading: RegExp;
}

const navigationCases: NavigationCase[] = [
  { role: "lecturer", home: "/lecturer/dashboard", link: "Beranda", heading: /Selamat datang, Dosen Demo/i },
  { role: "lecturer", home: "/lecturer/dashboard", link: "Buat Event", heading: /Satu form, langsung bagikan/i },
  { role: "lecturer", home: "/lecturer/dashboard", link: "Availability", heading: /Temukan waktu yang cocok bersama/i },
  { role: "lecturer", home: "/lecturer/dashboard", link: "Event Saya", heading: /Event yang Anda buat/i },
  { role: "lecturer", home: "/lecturer/dashboard", link: "Undangan", heading: /Event yang mengundang Anda/i },
  { role: "lecturer", home: "/lecturer/dashboard", link: "Profil", heading: /^Dosen Demo$/i },
  { role: "admin", home: "/admin/dashboard", link: "Dashboard", heading: /Pantau aktivitas SiTa/i },
  { role: "admin", home: "/admin/dashboard", link: "Semua Event", heading: /^Semua event$/i },
  { role: "admin", home: "/admin/dashboard", link: "Availability", heading: /Availability seluruh dosen/i },
  { role: "admin", home: "/admin/dashboard", link: "Data Dosen", heading: /Dosen SiTa/i },
  { role: "admin", home: "/admin/dashboard", link: "Integrasi", heading: /Dua kanal, satu alur penjadwalan/i },
];

describe("navigasi dua role", () => {
  it("hanya menandai Buat Event sebagai menu aktif pada form event baru", async () => {
    renderApp("/lecturer/events/new", "lecturer");
    const navigation = await screen.findByRole("navigation", { name: "Navigasi utama" });
    const createLink = within(navigation).getByRole("link", { name: "Buat Event" });
    const eventsLink = within(navigation).getByRole("link", { name: "Event Saya" });

    expect(createLink).toHaveAttribute("aria-current", "page");
    expect(eventsLink).not.toHaveAttribute("aria-current");
  });

  it.each(navigationCases)("$role dapat membuka menu $link", async ({ role, home, link, heading }) => {
    const user = userEvent.setup();
    renderApp(home, role);
    const navigation = await screen.findByRole("navigation", { name: "Navigasi utama" });
    await user.click(within(navigation).getByRole("link", { name: link }));
    expect(await screen.findByRole("heading", { name: heading, level: 1 })).toBeInTheDocument();
    expect(screen.queryByText(/Akses ditolak/i)).not.toBeInTheDocument();
  });
});
