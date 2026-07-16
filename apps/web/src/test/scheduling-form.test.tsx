import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { renderApp } from "./renderApp";

describe("form scheduling request", () => {
  it("memvalidasi field wajib dan minimal satu peserta", async () => {
    const user = userEvent.setup();
    renderApp("/coordinator/requests/new", "coordinator");
    await user.click(await screen.findByRole("button", { name: /Tinjau permintaan/i }));
    expect(screen.getByText("Judul rapat wajib diisi.")).toBeInTheDocument();
    expect(screen.getByText("Pilih minimal satu peserta wajib.")).toBeInTheDocument();
  });

  it("memvalidasi date window", async () => {
    const user = userEvent.setup();
    renderApp("/coordinator/requests/new", "coordinator");
    await user.type(await screen.findByLabelText("Judul rapat"), "Rapat Uji");
    await user.click(screen.getByLabelText("Peserta wajib Dr. Ani Widya"));
    await user.clear(screen.getByLabelText("Tanggal mulai window"));
    await user.type(screen.getByLabelText("Tanggal mulai window"), "2026-07-25");
    await user.clear(screen.getByLabelText("Tanggal selesai window"));
    await user.type(screen.getByLabelText("Tanggal selesai window"), "2026-07-20");
    await user.click(screen.getByRole("button", { name: /Tinjau permintaan/i }));
    expect(screen.getByText("Tanggal selesai tidak boleh sebelum tanggal mulai.")).toBeInTheDocument();
  });

  it("submit hanya menghasilkan request pending", async () => {
    const user = userEvent.setup();
    renderApp("/coordinator/requests/new", "coordinator");
    await user.type(await screen.findByLabelText("Judul rapat"), "Rapat Uji Integrasi");
    await user.click(screen.getByLabelText("Peserta wajib Dr. Ani Widya"));
    await user.click(screen.getByRole("button", { name: /Tinjau permintaan/i }));
    expect(await screen.findByRole("heading", { name: "Tinjau permintaan" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Buat request pending/i }));
    expect(await screen.findByText(/Permintaan dibuat dengan status pending/i)).toBeInTheDocument();
    expect(screen.getByText(/Tidak ada booking yang dibuat/i)).toBeInTheDocument();
  });
});
