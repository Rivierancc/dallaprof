import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AnnouncementSlide } from "./announcement-slide";
import {
  DEFAULT_SAVER_ANNOUNCEMENT_BACKGROUND,
  type SaverAnnouncement,
} from "@/lib/screensaver";

afterEach(cleanup);

const announcement: SaverAnnouncement = {
  id: "a1",
  enabled: true,
  title: "Musica dal vivo",
  text: "Sabato sera",
  titleRich: {
    align: "center",
    lineHeight: "tight",
    letterSpacing: "wide",
    blocks: [
      {
        type: "paragraph",
        runs: [
          { text: "Musica ", color: "#ff0000", font: "serif", size: "xlarge", bold: true },
          { text: "dal vivo", highlight: "#ffff00", italic: true, underline: true, uppercase: true },
        ],
      },
    ],
  },
  textRich: {
    align: "right",
    lineHeight: "wide",
    letterSpacing: "normal",
    blocks: [{ type: "bullet", runs: [{ text: "Sabato sera" }] }],
  },
  layout: "fullscreen",
  background: {
    ...DEFAULT_SAVER_ANNOUNCEMENT_BACKGROUND,
    kind: "gradient",
    color: "#123456",
    color2: "#abcdef",
    direction: "horizontal",
    overlayOpacity: 35,
    panelEnabled: true,
    panelColor: "#000000",
    panelOpacity: 60,
    panelRadius: "large",
  },
  photo: "main.jpg",
};

describe("slide annuncio Vetrina formattata", () => {
  it("renderizza formattazione, sfumatura, velo e riquadro senza HTML arbitrario", () => {
    const { container } = render(
      <AnnouncementSlide
        announcement={announcement}
        photoUrl="https://example.invalid/main.jpg"
        backgroundPhotoUrl=""
        orientation="landscape"
        showQrPlaceholder
      />,
    );
    expect(screen.getByText("Musica")).toBeTruthy();
    expect(screen.getByText("dal vivo")).toBeTruthy();
    expect(screen.getByText("Sabato sera")).toBeTruthy();
    expect(screen.getByText("QR menu")).toBeTruthy();
    const root = container.firstElementChild as HTMLElement;
    expect(root.dataset['announcementLayout']).toBe("fullscreen");
    expect(root.dataset['announcementBackground']).toBe("gradient");
    expect(root.dataset['announcementGradient']).toBe("horizontal:#123456:#abcdef");
    expect(container.querySelector("script")).toBeNull();
  });

  it("solo testo: titolo e testo centrati al centro dello schermo", () => {
    const { container } = render(
      <AnnouncementSlide
        announcement={{ ...announcement, layout: "text-only", photo: "" }}
        photoUrl=""
        backgroundPhotoUrl=""
        orientation="landscape"
        showQrPlaceholder
      />,
    );
    const root = container.firstElementChild as HTMLElement;
    expect(root.dataset['announcementLayout']).toBe("text-only");
    const positioned = container.querySelector('[data-announcement-position="center"]') as HTMLElement;
    expect(positioned).toBeTruthy();
    expect(positioned.className).toContain("justify-center");
    expect(positioned.className).toContain("items-center");
    // Anche con allineamento salvato a destra, il solo testo resta centrato.
    expect(screen.getByText("Sabato sera").closest("div")?.style.textAlign).toBe("center");
    expect(screen.getByText("QR menu")).toBeTruthy();
  });

  it("tutto schermo con foto: copia resta in basso", () => {
    const { container } = render(
      <AnnouncementSlide
        announcement={announcement}
        photoUrl="https://example.invalid/main.jpg"
        backgroundPhotoUrl=""
        orientation="landscape"
      />,
    );
    const positioned = container.querySelector('[data-announcement-position="bottom"]') as HTMLElement;
    expect(positioned).toBeTruthy();
    expect(positioned.className).toContain("justify-end");
  });

  it("senza foto degrada a solo testo anche in verticale", () => {
    const { container } = render(
      <AnnouncementSlide
        announcement={{ ...announcement, layout: "photo-left", photo: "" }}
        photoUrl=""
        backgroundPhotoUrl=""
        orientation="portrait"
      />,
    );
    expect((container.firstElementChild as HTMLElement).dataset['announcementLayout']).toBe("text-only");
    expect(screen.getByText("Musica")).toBeTruthy();
  });
});
