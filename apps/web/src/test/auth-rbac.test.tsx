import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MOCK_SESSION_KEY } from "../features/auth/auth.service";
import { renderApp } from "./renderApp";

describe("autentikasi demo dan RBAC dua role", () => {
  it("menampilkan alur sederhana dan hanya dua pilihan role", async () => {
    renderApp("/login");

    expect(await screen.findByRole("heading", { name: /Buat event.*Undang.*Selesai/i, level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Cara Kerja" })).toHaveAttribute("href", "#fitur");
    expect(screen.getByRole("link", { name: "Role Pengguna" })).toHaveAttribute("href", "#role-pengguna");
    expect(screen.getByRole("button", { name: /Masuk sebagai Dosen/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Masuk sebagai Admin/i })).toBeInTheDocument();
    expect(screen.queryByText(/Koordinator/i)).not.toBeInTheDocument();
  });

  it.each([
    ["Dosen", /Selamat datang, Dosen Demo/i],
    ["Admin", /Pantau aktivitas SiTa/i],
  ])("mengarahkan akun %s ke dashboard yang benar", async (roleLabel, heading) => {
    const user = userEvent.setup();
    renderApp("/login");

    await user.click(await screen.findByRole("button", { name: new RegExp(`Masuk sebagai ${roleLabel}`, "i") }));
    expect(await screen.findByRole("heading", { name: heading, level: 1 })).toBeInTheDocument();
  });

  it("mengabaikan tujuan Koordinator lama setelah Admin masuk", async () => {
    const user = userEvent.setup();
    renderApp("/login", undefined, { from: { pathname: "/coordinator/requests" } });

    await user.click(await screen.findByRole("button", { name: /Masuk sebagai Admin/i }));
    expect(await screen.findByRole("heading", { name: /Pantau aktivitas SiTa/i })).toBeInTheDocument();
    expect(screen.queryByText(/Akses ditolak/i)).not.toBeInTheDocument();
  });

  it("membersihkan sesi Koordinator lama tanpa membuat halaman error", async () => {
    window.localStorage.setItem(
      MOCK_SESSION_KEY,
      JSON.stringify({
        id: "legacy-coordinator",
        name: "Akun Lama",
        email: "legacy@telkomuniversity.ac.id",
        role: "coordinator",
      }),
    );

    renderApp("/");

    expect(await screen.findByRole("heading", { name: /Buat event.*Undang.*Selesai/i, level: 1 })).toBeInTheDocument();
    expect(window.localStorage.getItem(MOCK_SESSION_KEY)).toBeNull();
  });

  it("mencegah Dosen membuka ruang Admin", async () => {
    renderApp("/admin/dashboard", "lecturer");
    expect(await screen.findByText(/403.*Akses ditolak/i)).toBeInTheDocument();
  });

  it("mencegah Admin membuka ruang Dosen", async () => {
    renderApp("/lecturer/events", "admin");
    expect(await screen.findByText(/403.*Akses ditolak/i)).toBeInTheDocument();
  });

  it.each([
    ["lecturer", /Temukan waktu yang cocok bersama/i],
    ["admin", /Availability seluruh dosen/i],
  ] as const)("mengarahkan route availability lama sesuai role %s", async (role, heading) => {
    renderApp("/availability", role);
    expect(await screen.findByRole("heading", { name: heading, level: 1 })).toBeInTheDocument();
  });

  it("dapat masuk dengan email akun demo yang sudah diprovisikan", async () => {
    const user = userEvent.setup();
    renderApp("/login");

    const email = screen.getByLabelText(/Email akun SiTa/i);
    await user.clear(email);
    await user.type(email, "dosen02@telkomuniversity.ac.id");
    await user.click(screen.getByRole("button", { name: /Masuk dengan akun terdaftar/i }));

    expect(await screen.findByRole("heading", { name: /Selamat datang, Dosen 02/i })).toBeInTheDocument();
  });

  it("membuat challenge OTP ketika login Telegram dimulai", async () => {
    const user = userEvent.setup();
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    renderApp("/login");

    await user.click(await screen.findByRole("button", { name: /Masuk otomatis melalui Telegram/i }));

    expect(await screen.findByText("123456")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Buka Bot Telegram/i })).toHaveAttribute(
      "href",
      expect.stringContaining("start=login_demo"),
    );
    expect(open).toHaveBeenCalled();
    open.mockRestore();
  });

  it("menampilkan navigasi sesuai role", async () => {
    renderApp("/lecturer/dashboard", "lecturer");
    const navigation = await screen.findByRole("navigation", { name: "Navigasi utama" });
    expect(within(navigation).getByRole("link", { name: "Buat Event" })).toBeInTheDocument();
    expect(within(navigation).getByRole("link", { name: "Undangan" })).toBeInTheDocument();
    expect(within(navigation).queryByRole("link", { name: "Data Dosen" })).not.toBeInTheDocument();
  });

  it("logout menghapus sesi demo", async () => {
    const user = userEvent.setup();
    renderApp("/lecturer/dashboard", "lecturer");
    await user.click(await screen.findByRole("button", { name: "Keluar" }));

    await waitFor(() => expect(window.localStorage.getItem(MOCK_SESSION_KEY)).toBeNull());
    expect(await screen.findByRole("heading", { name: /Buat event.*Undang.*Selesai/i, level: 1 })).toBeInTheDocument();
  });
});
