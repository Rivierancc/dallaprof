import { describe, expect, it } from "vitest";
import {
  collectSaverPhotoPaths,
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
    id: "a1", enabled: true, title: "Novità", text: "Testo", photo: "", ...p,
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
    expect(cfg.announcementEvery).toBe(2);
    expect(cfg.announcements).toHaveLength(2);
    expect(cfg.announcements[0]!.id).toBe("a1");
    expect(cfg.announcements[0]!.title).toHaveLength(80);
    expect(cfg.announcements[0]!.text).toHaveLength(240);
    expect(cfg.announcements[0]!.photo).toBe("saver-a.jpg");
    expect(cfg.announcements[1]).toEqual({ id: "a2", enabled: false, title: "", text: "", photo: "" });
    expect(collectSaverPhotoPaths(cfg)).toContain("saver-a.jpg");
    expect(readSaver({ saverAnnouncementEvery: 5 }).announcementEvery).toBe(5);
    expect(readSaver({ saverAnnouncementEvery: "3" }).announcementEvery).toBe(3);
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
  });

  it("senza annunci non cambia le slide; senza slide ruota solo gli annunci attivi", () => {
    expect(mixVetrinaAnnouncements(["m1", "m2"], [], 2)).toEqual(["m1", "m2"]);
    expect(mixVetrinaAnnouncements(["m1"], [annuncio({ enabled: false })], 1)).toEqual(["m1"]);
    expect(
      mixVetrinaAnnouncements([], [annuncio({ id: "a1" }), annuncio({ id: "a2", title: "", text: "Solo testo" })], 2)
        .map((x) => (typeof x === "string" ? x : x.announcement.id)),
    ).toEqual(["a1", "a2"]);
  });
});
