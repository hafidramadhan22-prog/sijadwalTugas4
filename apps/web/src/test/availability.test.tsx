import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { renderApp } from "./renderApp";

describe("kalender ketersediaan", () => {
  it("memilih dan membatalkan slot kosong", async () => {
    const user = userEvent.setup();
    renderApp("/lecturer/availability", "lecturer");
    const cell = await screen.findByRole("button", {
      name: /Sen, 13 Jul, 07:00–07:30 WIB: belum dipilih/i,
    });
    await user.click(cell);
    expect(
      screen.getByRole("button", {
        name: /Sen, 13 Jul, 07:00–07:30 WIB: tersedia/i,
      }),
    ).toHaveAttribute("aria-pressed", "true");
    await user.click(
      screen.getByRole("button", {
        name: /Sen, 13 Jul, 07:00–07:30 WIB: tersedia/i,
      }),
    );
    expect(
      screen.getByRole("button", {
        name: /Sen, 13 Jul, 07:00–07:30 WIB: belum dipilih/i,
      }),
    ).toHaveAttribute("aria-pressed", "false");
  });

  it("busy calendar hanya menjadi override setelah konfirmasi eksplisit", async () => {
    const user = userEvent.setup();
    renderApp("/lecturer/availability", "lecturer");
    const busy = await screen.findByRole("button", {
      name: /Sel, 14 Jul, 09:00–09:30 WIB: sibuk dari kalender/i,
    });
    expect(busy).toHaveAttribute("aria-pressed", "false");
    await user.click(busy);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(busy).toHaveAttribute("aria-pressed", "false");
    await user.click(screen.getByRole("button", { name: "Ya, tetap tersedia" }));
    expect(
      screen.getByRole("button", {
        name: /Sel, 14 Jul, 09:00–09:30 WIB: override tersedia/i,
      }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("confirmed booking selalu terkunci", async () => {
    const user = userEvent.setup();
    renderApp("/lecturer/availability", "lecturer");
    const locked = await screen.findByRole("button", {
      name: /Rab, 15 Jul, 13:00–13:30 WIB: booking SIJADWAL terkonfirmasi/i,
    });
    await user.click(locked);
    expect(screen.getByText(/selalu terkunci dan tidak dapat dijadikan tersedia/i)).toBeInTheDocument();
    expect(locked).toHaveAttribute("aria-pressed", "false");
  });
});
