import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { renderApp } from "./renderApp";

describe("hasil solver, relaksasi, dan approval", () => {
  it("menampilkan proposal sesuai urutan response tanpa sorting frontend", async () => {
    renderApp("/coordinator/requests/req-001/results", "coordinator");
    const list = await screen.findByTestId("proposal-list");
    expect(list.textContent?.indexOf("86")).toBeLessThan(list.textContent?.indexOf("93") ?? 0);
    expect(screen.getByText(/frontend tidak mengurutkan ulang/i)).toBeInTheDocument();
  });

  it("R5 membutuhkan alasan dan menjaga warning zero double booking", async () => {
    const user = userEvent.setup();
    renderApp("/coordinator/requests/req-004/relaxation", "coordinator");
    for (let rung = 0; rung < 4; rung += 1) {
      await user.click(
        await screen.findByRole("button", {
          name: /Tolak — lihat saran berikutnya/i,
        }),
      );
    }
    const applyButton = await screen.findByRole("button", {
      name: /Ajukan override dan solve ulang/i,
    });
    expect(applyButton).toBeDisabled();
    expect(screen.getByText(/Zero double booking selalu aktif/i)).toBeInTheDocument();
    expect(screen.getByText(/Confirmed booking tidak dapat dipilih untuk override/i)).toBeInTheDocument();
    await user.type(screen.getByLabelText("Alasan override *"), "Kebutuhan rapat pimpinan mendesak.");
    expect(applyButton).toBeEnabled();
    await user.click(applyButton);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("approval membutuhkan checklist dan konfirmasi; email belum terkirim", async () => {
    const user = userEvent.setup();
    renderApp("/coordinator/requests/req-003/approval", "coordinator");
    const approve = await screen.findByRole("button", { name: "Setujui jadwal" });
    expect(approve).toBeDisabled();
    expect(screen.getByText(/Email dan ICS belum diproses/i)).toBeInTheDocument();
    const checks = screen.getAllByRole("checkbox");
    for (const check of checks) await user.click(check);
    expect(approve).toBeEnabled();
    await user.click(approve);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Ya, setujui" }));
    expect(await screen.findByText(/hanya disimulasikan; tidak ada email sungguhan/i)).toBeInTheDocument();
  });
});
