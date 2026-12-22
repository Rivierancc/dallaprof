import { describe, expect, it } from "vitest";
import {
  collectSaverPhotoPaths,
  DEFAULT_SAVER_ANNOUNCEMENT_BACKGROUND,
  emptySaverAnnouncementRichText,
  isShowcaseMode,
  mixVetrinaAnnouncements,
  readSaver,
  resolveActiveSlots,
  slotMatchesNow,
  weekdayOf,
  type SaverAnnouncement,
  type SaverSlot,
} from "./screensaver";

const slot = (p: Partial<SaverSlot>): SaverSlot => ({
  id: "s1", name: "Pranzo", enabled: true, days: [], allDay: false, start: "11:30", end: "15:00", dishIds: ["d1"], photos: [], ...p,
});

// 2026-11-26 è giovedì (4), 2026-11-29 è domenica (7).
const thu = (h: number, m = 0) => new Date(2026, 10, 26, h, m, 0);
const sun = (h: number, m = 0) => new Date(2026, 10, 29, h, m, 0);

describe("calendario settimanale e forzature fuori orario", () => {
  it("riconosce i giorni della settimana in formato Lun=1..Dom=7", () => {
    expect(weekdayOf(thu(12))).toBe(4);
    expect(weekdayOf(sun(12))).toBe(7);
  });

  it("attiva la modalità solo vetrina nei giorni segnati chiusi e rispetta le forzature manuali", () => {
    const base = readSaver({ saverClosedDays: [7], saverOverride: "auto" });
    expect(isShowcaseMode(base, sun(12))).toBe(true);
    expect(isShowcaseMode(base, thu(12))).toBe(false);

    const forcedShowcase = readSaver({ saverClosedDays: [], saverOverride: "showcase" });
    expect(isShowcaseMode(forcedShowcase, thu(12))).toBe(true);

    const forcedOpen = readSaver({ saverClosedDays: [7], saverOverride: "open" });
    expect(isShowcaseMode(forcedOpen, sun(12))).toBe(false);
  });
});

describe("fasce orarie, giorni speciali e vetrina", () => {
  it("abbina le fasce per giorno e fascia oraria, inclusa la mezzanotte", () => {
    const pranzo = slot({ id: "p", start: "12:00", end: "15:00" });
    expect(slotMatchesNow(pranzo, thu(12, 0))).toBe(true);
    expect(slotMatchesNow(pranzo, thu(14, 59))).toBe(true);
    expect(slotMatchesNow(pranzo, thu(15, 0))).toBe(false);

    const notte = slot({ id: "n", start: "22:00", end: "02:00" });
    expect(slotMatchesNow(notte, thu(23, 30))).toBe(true);
    expect(slotMatchesNow(notte, thu(1, 0))).toBe(true);
    expect(slotMatchesNow(notte, thu(12, 0))).toBe(false);

    const trippa = slot({ id: "t", name: "Giovedì Trippa", days: [4], allDay: true });
    expect(slotMatchesNow(trippa, thu(19, 0))).toBe(true);
    expect(slotMatchesNow(trippa, sun(19, 0))).toBe(false);
  });

  it("dà priorità al giorno speciale e permette di forzare una fascia fuori orario", () => {
    const pranzo = slot({ id: "p", name: "Pranzo", days: [], start: "12:00", end: "15:00", dishIds: ["d1"] });
    const trippa = slot({ id: "t", name: "Giovedì Trippa", days: [4], allDay: true, photos: ["saver-a.jpg"] });
    const cena = slot({ id: "c", name: "Cena", days: [], start: "19:00", end: "23:00", enabled: false, dishIds: ["d2"] });

    const cfg = readSaver({ saverSlots: [pranzo, trippa, cena] });
    expect(resolveActiveSlots(cfg, thu(13, 0)).map((x) => x.id)).toEqual(["t", "p"]);

    const forced = readSaver({ saverSlots: [pranzo, trippa, cena], saverForcedSlot: "c" });
    expect(resolveActiveSlots(forced, thu(13, 0)).map((x) => x.id)).toEqual(["c"]);
  });

  it("in modalità solo vetrina ruota tutte le fasce abilitate con contenuto", () => {
    const pranzo = slot({ id: "p", start: "12:00", end: "15:00", dishIds: ["d1"] });
    const cena = slot({ id: "c", start: "19:00", end: "23:00", photos: ["saver-c.jpg"] });
    const spenta = slot({ id: "x", enabled: false, dishIds: ["d3"] });
    const cfg = readSaver({ saverClosedDays: [7], saverShowcaseAll: true, saverSlots: [pranzo, cena, spenta] });
    expect(resolveActiveSlots(cfg, sun(10, 0)).map((x) => x.id)).toEqual(["p", "c"]);
  });
});
describe("pubblicità foto e testo in Vetrina", () => {
  const annuncio = (p: Partial<SaverAnnouncement>): SaverAnnouncement => ({
    id: "a1",
    enabled: true,
    title: "Novità",
    text: "Testo",
    titleRich: { align: "left", lineHeight: "normal", letterSpacing: "normal", blocks: [{ type: "paragraph", runs: [{ text: "Novità" }] }] },
    textRich: { align: "left", lineHeight: "normal", letterSpacing: "normal", blocks: [{ type: "paragraph", runs: [{ text: "Testo" }] }] },
    layout: "photo-left",
    background: { ...DEFAULT_SAVER_ANNOUNCEMENT_BACKGROUND },
    photo: "",
    ...p,
  });

  it("legge le impostazioni vecchie senza annunci e usa frequenza 2", () => {
    const cfg = readSaver({ saverPhotos: ["saver-base.jpg"], saverSlots: [slot({ photos: ["saver-slot.jpg"] })] });
    expect(cfg.announcements).toEqual([]);
    expect(cfg.announcementEvery).toBe(2);
    expect(collectSaverPhotoPaths(cfg)).toEqual(["saver-base.jpg", "saver-slot.jpg"]);
  });

  it("sanitizza annunci, limiti, duplicati e frequenza", () => {
    const cfg = readSaver({
      saverAnnouncementEvery: 4,
      saverAnnouncements: [
        { id: " a1 ", enabled: true, title: ` ${"T".repeat(90)} `, text: ` ${"x".repeat(260)} `, photo: " saver-a.jpg " },
        { id: "a1", title: "Duplicato" },
        { id: "", title: "Senza id" },
        "non valido",
        { id: "a2", enabled: false, title: 12, text: null, photo: 34 },
      ],
    });
    expect(cfg.announcementEvery).toBe(4);
    expect(cfg.announcements).toHaveLength(2);
    expect(cfg.announcements[0]!.id).toBe("a1");
    expect(cfg.announcements[0]!.title).toHaveLength(80);
    expect(cfg.announcements[0]!.text).toHaveLength(260);
    expect(cfg.announcements[0]!.photo).toBe("saver-a.jpg");
    expect(cfg.announcements[1]).toEqual({
      id: "a2",
      enabled: false,
      title: "",
      text: "",
      titleRich: emptySaverAnnouncementRichText(),
      textRich: emptySaverAnnouncementRichText(),
      layout: "photo-left",
      background: DEFAULT_SAVER_ANNOUNCEMENT_BACKGROUND,
      photo: "",
    });
    expect(collectSaverPhotoPaths(cfg)).toContain("saver-a.jpg");
    expect(readSaver({ saverAnnouncementEvery: 5 }).announcementEvery).toBe(5);
    expect(readSaver({ saverAnnouncementEvery: "7" }).announcementEvery).toBe(7);
    expect(readSaver({ saverAnnouncementEvery: 0 }).announcementEvery).toBe(1);
    expect(readSaver({ saverAnnouncementEvery: 31 }).announcementEvery).toBe(30);
    expect(readSaver({ saverAnnouncementEvery: "non valido" }).announcementEvery).toBe(2);
  });

  it("mescola a rotazione ogni N slide e salta spenti o vuoti", () => {
    const mixed = mixVetrinaAnnouncements(
      ["m1", "m2", "m3", "m4", "m5"],
      [
        annuncio({ id: "a1", title: "Uno" }),
        annuncio({ id: "spento", enabled: false, title: "Spento" }),
        annuncio({ id: "vuoto", title: "", text: "" }),
        annuncio({ id: "a2", title: "Due" }),
      ],
      2,
    );
    expect(mixed.map((x) => (typeof x === "string" ? x : x.announcement.id))).toEqual([
      "m1", "m2", "a1", "m3", "m4", "a2", "m5",
    ]);
  });

  it("rispetta frequenza 1 e mostra un annuncio anche con poche slide", () => {
    expect(
      mixVetrinaAnnouncements(["m1", "m2"], [annuncio({ id: "a1" }), annuncio({ id: "a2" })], 1)
        .map((x) => (typeof x === "string" ? x : x.announcement.id)),
    ).toEqual(["m1", "a1", "m2", "a2"]);
    expect(
      mixVetrinaAnnouncements(["m1"], [annuncio({ id: "a1" })], 5)
        .map((x) => (typeof x === "string" ? x : x.announcement.id)),
    ).toEqual(["m1", "a1"]);
    expect(
      mixVetrinaAnnouncements(
        ["m1", "m2", "m3", "m4", "m5", "m6", "m7", "m8"],
        [annuncio({ id: "a1" })],
        7,
      ).map((x) => (typeof x === "string" ? x : x.announcement.id)),
    ).toEqual(["m1", "m2", "m3", "m4", "m5", "m6", "m7", "a1", "m8"]);
  });

  it("senza annunci non cambia le slide; senza slide ruota solo gli annunci attivi", () => {
    expect(mixVetrinaAnnouncements(["m1", "m2"], [], 2)).toEqual(["m1", "m2"]);
    expect(mixVetrinaAnnouncements(["m1"], [annuncio({ enabled: false })], 1)).toEqual(["m1"]);
    expect(
      mixVetrinaAnnouncements([], [annuncio({ id: "a1" }), annuncio({ id: "a2", title: "", text: "Solo testo" })], 2)
        .map((x) => (typeof x === "string" ? x : x.announcement.id)),
    ).toEqual(["a1", "a2"]);
  });

  it("annunci vecchi solo titolo/testo ricevono stile e sfondo predefiniti", () => {
    const cfg = readSaver({
      saverAnnouncements: [{ id: "vecchio", enabled: true, title: "Titolo vecchio", text: "Testo vecchio", photo: "a.jpg" }],
    });
    expect(cfg.announcements[0]!.titleRich.blocks[0]!.runs[0]!.text).toBe("Titolo vecchio");
    expect(cfg.announcements[0]!.textRich.blocks[0]!.runs[0]!.text).toBe("Testo vecchio");
    expect(cfg.announcements[0]!.layout).toBe("photo-left");
    expect(cfg.announcements[0]!.background).toEqual(DEFAULT_SAVER_ANNOUNCEMENT_BACKGROUND);
  });

  it("sanitizza formattazione, colori, sfondo e layout scartando campi pericolosi", () => {
    const cfg = readSaver({
      saverAnnouncements: [
        {
          id: "ricco",
          enabled: true,
          title: "ignorato se c'è il ricco",
          text: "ignorato",
          photo: "main.jpg",
          layout: "fullscreen",
          titleRich: {
            align: "center",
            lineHeight: "wide",
            letterSpacing: "wide",
            onclick: "alert(1)",
            blocks: [
              {
                type: "paragraph",
                runs: [
                  {
                    text: "Grande ",
                    bold: true,
                    color: "rgb(255, 0, 0)",
                    highlight: "#ff0",
                    font: "serif",
                    size: "xlarge",
                    href: "javascript:alert(1)",
                    style: "position:fixed;inset:0",
                  },
                  { text: "<script>alert(1)</script>", color: "url(javascript:alert(1))", font: "evil", size: "999px" },
                ],
              },
            ],
          },
          textRich: {
            align: "right",
            blocks: [{ type: "bullet", runs: [{ text: "Punto", italic: true, underline: true, uppercase: true }] }],
          },
          background: {
            kind: "gradient",
            color: "#123456",
            color2: "red; background:url(evil)",
            direction: "diagonal",
            photo: "bg.jpg",
            overlayTone: "light",
            overlayOpacity: 999,
            panelEnabled: true,
            panelColor: "#000",
            panelOpacity: -20,
            panelRadius: "large",
            backgroundImage: "url(javascript:alert(1))",
          },
        },
        {
          id: "corrotto",
          layout: "fixed;inset:0",
          background: { kind: "url(evil)", color: "expression(alert(1))", overlayOpacity: "x" },
          titleRich: "<img src=x onerror=alert(1)>",
          title: "Fallback sicuro",
        },
      ],
    });
    const rich = cfg.announcements[0]!;
    expect(rich.title).toContain("Grande");
    expect(rich.titleRich.align).toBe("center");
    expect(rich.titleRich.blocks[0]!.runs[0]).toEqual({
      text: "Grande ",
      bold: true,
      color: "#ff0000",
      highlight: "#ffff00",
      font: "serif",
      size: "xlarge",
    });
    expect(rich.titleRich.blocks[0]!.runs[1]).toEqual({ text: "<script>alert(1)</script>" });
    expect(JSON.stringify(rich)).not.toContain("javascript:");
    expect(JSON.stringify(rich)).not.toContain("position:fixed");
    expect(rich.background).toMatchObject({
      kind: "gradient",
      color: "#123456",
      color2: DEFAULT_SAVER_ANNOUNCEMENT_BACKGROUND.color2,
      direction: "diagonal",
      photo: "bg.jpg",
      overlayTone: "light",
      overlayOpacity: 80,
      panelEnabled: true,
      panelColor: "#000000",
      panelOpacity: 0,
      panelRadius: "large",
    });
    expect(collectSaverPhotoPaths(cfg)).toEqual(expect.arrayContaining(["main.jpg", "bg.jpg"]));
    expect(cfg.announcements[1]!.layout).toBe("photo-left");
    expect(cfg.announcements[1]!.background.kind).toBe("theme");
    expect(cfg.announcements[1]!.title).toBe("Fallback sicuro");
  });
});
