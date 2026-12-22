import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ScreensaverAnnouncements } from "./screensaver-announcements";

vi.mock("@/lib/menu.functions", () => ({
  uploadSaverPhoto: vi.fn(),
}));

afterEach(cleanup);

describe("editor Pubblicità in Vetrina", () => {
  it("tiene le modifiche in bozza finché non si salva esplicitamente", async () => {
    const onSave = vi.fn().mockResolvedValue(true);
    const onMsg = vi.fn();
    render(
      <ScreensaverAnnouncements announcements={[]} every={2} photoUrls={{}} onSave={onSave} onMsg={onMsg} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "+ Nuovo annuncio" }));
    fireEvent.change(screen.getByLabelText(/Titolo/), { target: { value: "Musica dal vivo" } });
    fireEvent.change(screen.getByLabelText(/Testo/), { target: { value: "Sabato dalle 20:30" } });
    fireEvent.click(screen.getByRole("button", { name: "Ogni 3 slide" }));
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByText("Modifiche non ancora salvate.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "💾 Salva pubblicità" }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls[0][1]).toBe(3);
    expect(onSave.mock.calls[0][0]).toEqual([
      expect.objectContaining({
        enabled: true,
        title: "Musica dal vivo",
        text: "Sabato dalle 20:30",
        photo: "",
      }),
    ]);
  });

  it("non salva un annuncio attivo senza titolo e testo", async () => {
    const onSave = vi.fn().mockResolvedValue(true);
    const onMsg = vi.fn();
    render(
      <ScreensaverAnnouncements announcements={[]} every={2} photoUrls={{}} onSave={onSave} onMsg={onMsg} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "+ Nuovo annuncio" }));
    fireEvent.click(screen.getByRole("button", { name: "💾 Salva pubblicità" }));
    await waitFor(() => expect(onMsg).toHaveBeenCalled());
    expect(onSave).not.toHaveBeenCalled();
    expect(onMsg.mock.calls.at(-1)?.[0]).toContain("almeno il titolo o il testo");
  });
});
