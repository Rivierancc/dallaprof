import { describe, expect, it } from "vitest";
import {
  announcementRichTextFromEditor,
  announcementRichTextToHtml,
} from "./announcement-rich-text";
import { emptySaverAnnouncementRichText, plainSaverAnnouncementRichText } from "./screensaver";

describe("testo formattato annuncio Vetrina", () => {
  it("converte l'editor in segmenti sicuri e scarta link, immagini, script ed eventi", () => {
    const root = document.createElement("div");
    root.innerHTML = `
      <p><strong style="color: rgb(255, 0, 0); position: fixed" onclick="alert(1)">Rosso</strong>
      <a href="javascript:alert(1)"><em> corsivo</em></a>
      <img src="x" onerror="alert(1)"><script>alert(1)</script></p>
      <ul><li><span style="background-color:#ffff00;font-family:Georgia,serif;font-size:1.55em;text-transform:uppercase">Punto</span></li></ul>
      <ol><li>Numero</li></ol>`;
    const rich = announcementRichTextFromEditor(root, emptySaverAnnouncementRichText(), 300, true);
    expect(rich.blocks).toEqual([
      {
        type: "paragraph",
        runs: [
          { text: "Rosso", bold: true, color: "#ff0000" },
          { text: " corsivo", italic: true },
        ],
      },
      {
        type: "bullet",
        runs: [{ text: "Punto", highlight: "#ffff00", font: "serif", size: "xlarge", uppercase: true }],
      },
      { type: "number", runs: [{ text: "Numero" }] },
    ]);
    expect(JSON.stringify(rich)).not.toContain("javascript:");
    expect(JSON.stringify(rich)).not.toContain("position");
    expect(JSON.stringify(rich)).not.toContain("onerror");
  });

  it("genera HTML editor solo dai dati strutturati, con testo escapato", () => {
    const rich = plainSaverAnnouncementRichText("<script>alert(1)</script>");
    const html = announcementRichTextToHtml(rich);
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>");
  });

  it("rispetta il limite sul testo semplice anche con molti tag", () => {
    const root = document.createElement("div");
    root.innerHTML = `<p>${"<strong>x</strong>".repeat(100)}</p>`;
    const rich = announcementRichTextFromEditor(root, emptySaverAnnouncementRichText(), 80, false);
    expect(rich.blocks[0]!.runs.map((r) => r.text).join("")).toHaveLength(80);
  });
});
