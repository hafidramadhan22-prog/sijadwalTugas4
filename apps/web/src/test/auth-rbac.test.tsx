import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { MOCK_SESSION_KEY } from "../services/auth";
import { renderApp } from "./renderApp";

describe("mock authentication dan RBAC", () => {
  it("navbar login menuju setiap bagian dan menu seluler dapat dibuka", async () => {
    const user = userEvent.setup();
    renderApp("/login");

    await user.click(await screen.findByRole("link", { name: "Fitur" }));
    expect(window.location.hash).toBe("#fitur");
    await user.click(screen.getByRole("link", { name: "Keamanan" }));
    expect(window.location.hash).toBe("#keamanan");
    await user.click(screen.getByRole("link", { name: "Role Pengguna" }));
    expect(window.location.hash).toBe("#role-pengguna");

    await user.click(screen.getByRole("button", { name: "Buka menu" }));
    expect(screen.getByRole("navigation", { name: "Navigasi seluler halaman login" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Tutup menu" }));
    expect(screen.queryByRole("navigation", { name: "Navigasi seluler halaman login" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Ruang Kerja Dosen" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Ruang Kerja Koordinator" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Ruang Kerja Admin" })).toBeInTheDocument();
    expect(screen.queryByText("Dr. Ani Widya")).not.toBeInTheDocument();
  });

  it.each([
    ["Dosen", /Selamat datang, Dosen/i, "/lecturer/dashboard"],
    ["Koordinator", /Selamat datang, Koordinator/i, "/coordinator/dashboard"],
    ["Admin", /Selamat datang, Admin/i, "/admin/dashboard"],
  ])("mengarahkan akun %s ke dashboard role", async (roleLabel, heading) => {
    const user = userEvent.setup();
    renderApp("/login");
    await user.click(
      await screen.findByRole("button", {
        name: new RegExp(`Masuk sebagai ${roleLabel}`, "i"),
      }),
    );
    expect(await screen.findByRole("heading", { name: heading })).toBeInTheDocument();
  });

  it("mencegah dosen membuka route koordinator", async () => {
    renderApp("/coordinator/dashboard", "lecturer");
    expect(await screen.findByRole("heading", { name: /tidak tersedia untuk role/i })).toBeInTheDocument();
  });

  it("mencegah dosen membuka route admin", async () => {
    renderApp("/admin/dashboard", "lecturer");
    expect(await screen.findByText(/403 · Akses ditolak/i)).toBeInTheDocument();
  });

  it("mencegah koordinator membuka manajemen pengguna", async () => {
    renderApp("/admin/users", "coordinator");
    expect(await screen.findByText(/403 · Akses ditolak/i)).toBeInTheDocument();
  });

  it("admin tidak otomatis dapat memberikan approval jadwal", async () => {
    renderApp("/coordinator/requests/req-003/approval", "admin");
    expect(await screen.findByText(/403 · Akses ditolak/i)).toBeInTheDocument();
    expect(screen.getByText(/Permission production tetap harus divalidasi/i)).toBeInTheDocument();
  });

  it("navigation berubah sesuai role", async () => {
    renderApp("/lecturer/dashboard", "lecturer");
    expect(await screen.findByRole("link", { name: "Ketersediaan" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Pengguna" })).not.toBeInTheDocument();
  });

  it("logout menghapus sesi mock", async () => {
    const user = userEvent.setup();
    renderApp("/lecturer/dashboard", "lecturer");
    await user.click(await screen.findByRole("button", { name: "Keluar" }));
    await waitFor(() => expect(window.localStorage.getItem(MOCK_SESSION_KEY)).toBeNull());
    expect(await screen.findByRole("heading", { name: "Selamat datang" })).toBeInTheDocument();
  });
});
