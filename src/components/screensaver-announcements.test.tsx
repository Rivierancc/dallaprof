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
    const title = screen.getByLabelText("Titolo");
    title.innerHTML = "<p>Musica <strong>dal vivo</strong></p>";
    fireEvent.input(title);
    const text = screen.getByLabelText("Testo");
    text.innerHTML = "<p>Sabato dalle 20:30</p>";
    fireEvent.input(text);
    fireEvent.click(screen.getByRole("button", { name: "Ogni 3 slide" }));
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByText("Modifiche non ancora salvate.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "💾 Salva pubblicità" }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls[0]?.[1]).toBe(3);
    expect(onSave.mock.calls[0]?.[0]).toEqual([
      expect.objectContaining({
        enabled: true,
        title: "Musica dal vivo",
        text: "Sabato dalle 20:30",
        photo: "",
        layout: "photo-left",
        titleRich: expect.objectContaining({
          blocks: [
            {
              type: "paragraph",
              runs: [{ text: "Musica " }, { text: "dal vivo", bold: true }],
            },
          ],
        }),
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

  it("mostra anteprima, layout, sfondi e controlli di formattazione", () => {
    render(
      <ScreensaverAnnouncements announcements={[]} every={2} photoUrls={{}} onSave={vi.fn()} onMsg={vi.fn()} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "+ Nuovo annuncio" }));
    expect(screen.getByText("Anteprima dal vivo")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Verticale" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Grassetto" })).toBeTruthy();
    expect(screen.getByLabelText("Carattere selezione")).toBeTruthy();
    expect(screen.getByLabelText("Dimensione selezione")).toBeTruthy();
    expect(screen.getByText("Colore testo selezione")).toBeTruthy();
    expect(screen.getByText("Evidenziatore selezione")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Foto destra" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sfumatura" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Foto principale a tutto schermo" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Sfumatura" }));
    expect(screen.getByText("Primo colore sfumatura")).toBeTruthy();
    expect(screen.getByText("Secondo colore sfumatura")).toBeTruthy();
    expect(screen.getByText(/Intensità velo/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Riquadro testo: spento" })).toBeTruthy();
  });
});
