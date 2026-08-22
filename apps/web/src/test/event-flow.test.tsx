import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { renderApp } from "./renderApp";

describe("alur event frontend", () => {
  it("Profil menampilkan penautan Telegram dan kalender", async () => {
    const user = userEvent.setup();
    renderApp("/lecturer/profile", "lecturer");

    const telegramLink = await screen.findByRole("link", { name: /Mulai dari Bot Telegram/i });
    expect(telegramLink).toHaveAttribute(
      "href",
      "https://t.me/sita_chatbot",
    );
    expect(screen.getByRole("button", { name: /Hubungkan Google Calendar/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Hubungkan Microsoft Teams Calendar/i })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Hubungkan Google Calendar/i }));
    expect(await screen.findByText(/Google Calendar ditandai terhubung pada simulasi frontend/i)).toBeInTheDocument();
    expect(screen.getByText(/Google · simulasi/i)).toBeInTheDocument();
  });

  it("Dosen membuat event dan menambahkan peserta", async () => {
    const user = userEvent.setup();
    renderApp("/lecturer/events/new", "lecturer");

    await user.type(await screen.findByPlaceholderText(/Review progres SiTa/i), "Koordinasi Demo Baru");
    await user.type(screen.getByPlaceholderText(/Tuliskan tujuan/i), "Membahas agenda demo, progres tim, dan pekerjaan berikutnya.");
    await user.type(screen.getByPlaceholderText(/Ruang rapat/i), "Ruang Rapat Demo");
    fireEvent.change(screen.getByRole("textbox", { name: /Cari nama atau kode dosen/i }), { target: { value: "Dosen 02" } });
    await user.click(screen.getByRole("button", { name: /Dosen 02/i }));
    await user.click(screen.getByRole("button", { name: /Buat & Undang 1 Peserta/i }));

    expect(await screen.findByRole("heading", { name: "Koordinasi Demo Baru", level: 1 })).toBeInTheDocument();
    expect(screen.getAllByText("Membahas agenda demo, progres tim, dan pekerjaan berikutnya.")).toHaveLength(2);
    expect(screen.getByText("Dosen 02")).toBeInTheDocument();
    expect(screen.getByText("Belum merespons")).toBeInTheDocument();
  });

  it("memfilter peserta hanya berdasarkan nama atau kode dosen", async () => {
    renderApp("/lecturer/events/new", "lecturer");

    const search = await screen.findByRole("textbox", { name: /Cari nama atau kode dosen/i });
    expect(screen.queryByRole("button", { name: /Dosen 02/i })).not.toBeInTheDocument();

    fireEvent.change(search, { target: { value: "DSB" } });
    expect(screen.getByRole("button", { name: /Dosen 03.*DSB/i })).toBeInTheDocument();
    expect(await screen.findByText(/DSB.*pola jam tersedia/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Dosen 02/i })).not.toBeInTheDocument();

    fireEvent.change(search, { target: { value: "DSB9" } });
    expect(screen.getByText(/Dosen tidak ditemukan/i)).toBeInTheDocument();

    fireEvent.change(search, { target: { value: "dosen 04" } });
    expect(screen.getByRole("button", { name: /Dosen 04.*DSC/i })).toBeInTheDocument();
    expect(screen.queryByLabelText(/Nama peserta tambahan/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Email peserta tambahan/i)).not.toBeInTheDocument();
  });

  it("peserta menerima undangan lalu melihat agenda pada preview kalender", async () => {
    const user = userEvent.setup();
    renderApp("/lecturer/invitations", "lecturer");

    const title = await screen.findByRole("heading", { name: "Review Kesiapan Sidang" });
    const invitation = title.closest("section");
    expect(invitation).not.toBeNull();
    if (!invitation) return;

    expect(within(invitation).queryByText("Preview kalender")).not.toBeInTheDocument();
    await user.click(within(invitation).getByRole("button", { name: "Terima" }));

    const updatedTitles = await screen.findAllByRole("heading", { name: "Review Kesiapan Sidang" });
    const updatedTitle = updatedTitles[0];
    const updatedInvitation = updatedTitle.closest("section");
    expect(updatedInvitation).not.toBeNull();
    if (!updatedInvitation) return;

    expect(await within(updatedInvitation).findByText("Preview kalender")).toBeInTheDocument();
    expect(within(updatedInvitation).getAllByText(/Memeriksa daftar mahasiswa/i)).toHaveLength(2);
    expect(within(updatedInvitation).getByRole("button", { name: "Google Calendar" })).toBeDisabled();
    expect(within(updatedInvitation).getByRole("button", { name: "Microsoft Calendar" })).toBeDisabled();
  });

  it("pembuat event dapat menyimulasikan semua peserta menerima", async () => {
    const user = userEvent.setup();
    renderApp("/lecturer/events/event-001", "lecturer");

    await user.click(await screen.findByRole("button", { name: /Simulasikan peserta menerima/i }));

    expect(await screen.findByText("Preview kalender")).toBeInTheDocument();
    expect(screen.getAllByText(/Menyepakati progres frontend/i)).toHaveLength(3);
    expect(screen.getByRole("button", { name: "Google Calendar" })).toBeDisabled();
  });
});
