import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { renderApp } from "./renderApp";

describe("interaksi workspace admin", () => {
  it("mencari pengguna dan menampilkan empty state yang benar", async () => {
    const user = userEvent.setup();
    renderApp("/admin/users", "admin");

    expect(await screen.findByText("Dr. Ani Widya")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Cari pengguna"), "pengguna yang tidak ada");
    expect(await screen.findByRole("heading", { name: "Pengguna tidak ditemukan" })).toBeInTheDocument();
  });

  it("perubahan role melewati confirmation gate dan memberi feedback", async () => {
    const user = userEvent.setup();
    renderApp("/admin/users/user-l1", "admin");

    expect(await screen.findByRole("heading", { name: "Dr. Ani Widya", level: 1 })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Koordinator.*permission UI/i }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Ubah role" }));
    expect(await screen.findByText(/Perubahan role dicatat pada mock lokal/i)).toBeInTheDocument();
  });
});
