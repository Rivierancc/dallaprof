import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ScreensaverAnnouncements } from "./screensaver-announcements";

vi.mock("@/lib/menu.functions", () => ({
  uploadSaverPhoto: vi.fn(),
}));

afterEach(cleanup);

function setEditorText(editor: HTMLElement, html: string) {
  editor.innerHTML = html;
  fireEvent.input(editor);
}

function selectEditorText(editor: HTMLElement, text: string) {
  const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node && !(node.textContent ?? "").includes(text)) node = walker.nextNode();
  if (!node) throw new Error(`Testo non trovato nell'editor: ${text}`);
  const start = (node.textContent ?? "").indexOf(text);
  const range = document.createRange();
  range.setStart(node, start);
  range.setEnd(node, start + text.length);
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
  fireEvent.mouseUp(editor);
  return range;
}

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
    fireEvent.change(screen.getByLabelText("Mostra un annuncio ogni quante slide del menu"), {
      target: { value: "3" },
    });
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
    expect(screen.getByLabelText("Carattere")).toBeTruthy();
    expect(screen.getByLabelText("Dimensione")).toBeTruthy();
    expect(screen.getByText("Colore del testo")).toBeTruthy();
    expect(screen.getByText("Evidenziatore")).toBeTruthy();
    expect(screen.getByText(/1\. Scrivi il testo/)).toBeTruthy();
    expect(screen.getByText(/2\. Seleziona le parole da colorare/)).toBeTruthy();
    expect(screen.getByText(/3\. Tocca un colore/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Foto destra" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sfumatura" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Foto principale a tutto schermo" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Sfumatura" }));
    expect(screen.getByText("Primo colore sfumatura")).toBeTruthy();
    expect(screen.getByText("Secondo colore sfumatura")).toBeTruthy();
    expect(screen.getByText(/Intensità velo/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Riquadro testo: spento" })).toBeTruthy();
  });

  it("colora subito le parole selezionate con preset, colore personalizzato ed evidenziatore", async () => {
    const onSave = vi.fn().mockResolvedValue(true);
    render(
      <ScreensaverAnnouncements announcements={[]} every={2} photoUrls={{}} onSave={onSave} onMsg={vi.fn()} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "+ Nuovo annuncio" }));

    const title = screen.getByLabelText("Titolo");
    setEditorText(title, "<p>Musica dal vivo</p>");
    selectEditorText(title, "dal vivo");
    fireEvent.click(screen.getByRole("button", { name: "Colore del testo: Rosso (#ef4444)" }));

    expect(title.innerHTML).toMatch(/color:\s*(#ef4444|rgb\(239, 68, 68\))/);
    expect(
      screen.getAllByText("dal vivo").some((el) => (el as HTMLElement).style.color === "rgb(239, 68, 68)"),
    ).toBe(true);
    expect(screen.getByText(/Colore applicato alle parole selezionate/)).toBeTruthy();

    const text = screen.getByLabelText("Testo");
    setEditorText(text, "<p>Sabato sera aperitivo</p>");
    selectEditorText(text, "aperitivo");
    fireEvent.input(screen.getByLabelText("Colore del testo personalizzato"), {
      target: { value: "#123456" },
    });
    expect(text.innerHTML).toMatch(/color:\s*(#123456|rgb\(18, 52, 86\))/);

    selectEditorText(text, "Sabato");
    fireEvent.click(screen.getByRole("button", { name: "Evidenziatore: Giallo (#facc15)" }));
    expect(text.innerHTML).toMatch(/background-color:\s*(#facc15|rgb\(250, 204, 21\))/);

    fireEvent.click(screen.getByRole("button", { name: "💾 Salva pubblicità" }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    const saved = onSave.mock.calls[0]?.[0]?.[0];
    expect(saved.titleRich.blocks[0].runs).toContainEqual(
      expect.objectContaining({ text: "dal vivo", color: "#ef4444" }),
    );
    expect(saved.textRich.blocks[0].runs).toContainEqual(
      expect.objectContaining({ text: "aperitivo", color: "#123456" }),
    );
    expect(saved.textRich.blocks[0].runs).toContainEqual(
      expect.objectContaining({ text: "Sabato", highlight: "#facc15" }),
    );

    cleanup();
    render(
      <ScreensaverAnnouncements
        announcements={onSave.mock.calls[0]?.[0]}
        every={onSave.mock.calls[0]?.[1]}
        photoUrls={{}}
        onSave={vi.fn()}
        onMsg={vi.fn()}
      />,
    );
    expect(
      screen.getAllByText("dal vivo").some((el) => (el as HTMLElement).style.color === "rgb(239, 68, 68)"),
    ).toBe(true);
  });

  it("senza selezione applica colore e formattazione a tutto il campo attivo", () => {
    render(
      <ScreensaverAnnouncements announcements={[]} every={2} photoUrls={{}} onSave={vi.fn()} onMsg={vi.fn()} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "+ Nuovo annuncio" }));
    const title = screen.getByLabelText("Titolo");
    setEditorText(title, "<p>Titolo intero</p>");
    window.getSelection()?.removeAllRanges();

    fireEvent.click(screen.getByRole("button", { name: "Colore del testo: Blu (#3b82f6)" }));

    expect(title.innerHTML).toMatch(/color:\s*(#3b82f6|rgb\(59, 130, 246\))/);
    expect(screen.getByText(/Colore applicato a tutto il Titolo/)).toBeTruthy();
    expect(
      screen.getAllByText("Titolo intero").some((el) => (el as HTMLElement).style.color === "rgb(59, 130, 246)"),
    ).toBe(true);
  });

  it("lascia scrivere la frequenza come numero libero e blocca valori fuori intervallo", async () => {
    const onSave = vi.fn().mockResolvedValue(true);
    const onMsg = vi.fn();
    render(
      <ScreensaverAnnouncements announcements={[]} every={2} photoUrls={{}} onSave={onSave} onMsg={onMsg} />,
    );
    const input = screen.getByLabelText("Mostra un annuncio ogni quante slide del menu") as HTMLInputElement;
    expect(input.value).toBe("2");

    fireEvent.change(input, { target: { value: "31" } });
    expect(screen.getByText(/Scrivi un numero intero da 1 a 30/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "💾 Salva pubblicità" }));
    expect(onSave).not.toHaveBeenCalled();
    expect(onMsg.mock.calls.at(-1)?.[0]).toContain("da 1 a 30");

    fireEvent.change(input, { target: { value: "7" } });
    expect(screen.getByText(/dopo 7 slide del menu entra un annuncio/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "💾 Salva pubblicità" }));
    await waitFor(() => expect(onSave).toHaveBeenCalledWith([], 7));
    expect(input.value).toBe("7");
  });
});
