import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { renderApp } from "./renderApp";

describe("availability dosen", () => {
  it("Dosen dapat mengubah availability pada tanggal tertentu", async () => {
    const user = userEvent.setup();
    renderApp("/lecturer/availability", "lecturer");

    expect(await screen.findByText(/Cari dosen atau lihat gabungan/i)).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: /Dosen Demo.*DMD/i }));

    const slot = screen.getAllByRole("button", { name: /Dosen Demo, .*: (tidak )?tersedia/i })[0];
    const previousValue = slot.getAttribute("aria-pressed");
    await user.click(slot);

    await waitFor(() => expect(slot).toHaveAttribute("aria-pressed", previousValue === "true" ? "false" : "true"));
    expect(screen.getByText(/Availability tanggal tersebut tersimpan/i)).toBeInTheDocument();
  });

  it("Gabungan dapat memilih dosen melalui pencarian nama atau kode", async () => {
    const user = userEvent.setup();
    renderApp("/lecturer/availability", "lecturer");

    expect(await screen.findByText(/Dosen dalam gabungan/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Bersihkan" }));

    const search = screen.getByRole("textbox", { name: /Cari availability dosen/i });
    await user.type(search, "DSA");
    await user.click(screen.getByRole("checkbox", { name: /Gabungkan Dosen 02/i }));
    await user.clear(search);
    await user.type(search, "DSB");
    await user.click(screen.getByRole("checkbox", { name: /Gabungkan Dosen 03/i }));

    expect(screen.getByText("2 dosen dipilih")).toBeInTheDocument();
    expect(screen.getAllByLabelText(/dari 2 dosen tersedia/i).length).toBeGreaterThan(0);
  });

  it("Rentang tanggal, jam, dan durasi slot dapat dikustom", async () => {
    const user = userEvent.setup();
    renderApp("/lecturer/availability", "lecturer");
    await screen.findByText(/Cari dosen atau lihat gabungan/i);

    const firstDate = new Date();
    firstDate.setDate(firstDate.getDate() + 2);
    const secondDate = new Date(firstDate);
    secondDate.setDate(secondDate.getDate() + 2);
    const fullDate = (date: Date) => new Intl.DateTimeFormat("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(date);
    const longDate = (date: Date) => new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(date);

    const pickerButton = screen.getByRole("button", { name: /Pilih rentang tanggal/i });
    await user.click(pickerButton);
    expect(screen.getByRole("dialog", { name: /Pilih rentang tanggal availability/i })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: `Pilih ${fullDate(firstDate)}` }));
    await user.click(screen.getByRole("button", { name: `Pilih ${fullDate(secondDate)}` }));

    fireEvent.change(screen.getByLabelText(/Jam mulai availability/i), { target: { value: "09:00" } });
    fireEvent.change(screen.getByLabelText(/Jam selesai availability/i), { target: { value: "15:00" } });
    fireEvent.change(screen.getByLabelText(/Durasi slot availability/i), { target: { value: "360" } });

    expect(pickerButton).toHaveTextContent(longDate(firstDate));
    expect(pickerButton).toHaveTextContent(longDate(secondDate));
    expect(screen.getAllByText("09:00–15:00").length).toBeGreaterThan(0);
  });

  it("Koneksi kalender ditandai jelas sebagai simulasi frontend", async () => {
    const user = userEvent.setup();
    renderApp("/lecturer/availability", "lecturer");

    await user.click(await screen.findByRole("button", { name: /Simulasikan Google/i }));
    expect(await screen.findByText(/Simulasi Google Calendar diaktifkan/i)).toBeInTheDocument();
    expect(screen.getByText(/Google · simulasi/i)).toBeInTheDocument();
  });

  it("Admin dapat melihat availability tetapi tidak mengubahnya", async () => {
    const user = userEvent.setup();
    renderApp("/admin/availability", "admin");

    expect(await screen.findByRole("heading", { name: /Availability seluruh dosen/i })).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: /Dosen Demo.*DMD/i }));
    expect(screen.queryByRole("button", { name: /Dosen Demo, .*: (tidak )?tersedia/i })).not.toBeInTheDocument();
    expect(screen.getAllByLabelText(/Dosen Demo, .*: (tidak )?tersedia/i).length).toBeGreaterThan(0);
  });
});
