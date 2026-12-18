import { describe, expect, it } from "vitest";
import {
  categoryIcon,
  cleanCategoryLayout,
  cleanTotemCategoryGroups,
  totemGroupId,
  totemDisplayCategories,
  totemGroupCategories,
  totemGroupDishLayout,
  dishPhotoFrameWidth,
  DISH_TILE,
} from "./category-layout";
describe("cleanCategoryLayout", () => {
  it("strisce accese, colonna spenta e grandezza normale se mai impostate", () => expect(cleanCategoryLayout({})).toEqual({ strips: true, sidebar: false, sidebarSize: 0, size: 3, fingerSpeed: 6, fingerSize: 1 }));
  it("riquadri fissi quando spente", () => expect(cleanCategoryLayout({ catStrips: false }).strips).toBe(false));
  it("colonna a sinistra quando accesa", () => expect(cleanCategoryLayout({ catSidebar: true }).sidebar).toBe(true));
  it("grandezza pulsanti a sinistra salvata (-1, 0, 1) e normale se fuori scala", () => {
    expect(cleanCategoryLayout({ sidebarSize: -1 }).sidebarSize).toBe(-1);
    expect(cleanCategoryLayout({ sidebarSize: 0 }).sidebarSize).toBe(0);
    expect(cleanCategoryLayout({ sidebarSize: 1 }).sidebarSize).toBe(1);
    expect(cleanCategoryLayout({ sidebarSize: 2 }).sidebarSize).toBe(0);
    expect(cleanCategoryLayout({ sidebarSize: -2 }).sidebarSize).toBe(0);
    expect(cleanCategoryLayout({ sidebarSize: "grande" }).sidebarSize).toBe(0);
  });
  it("grandezza fuori scala torna normale", () => expect(cleanCategoryLayout({ catSize: 9 }).size).toBe(3));
  it("velocità del dito salvata, spenta (0) o ripristinata se fuori scala", () => {
    expect(cleanCategoryLayout({ fingerSpeed: 4 }).fingerSpeed).toBe(4);
    expect(cleanCategoryLayout({ fingerSpeed: 12 }).fingerSpeed).toBe(12);
    expect(cleanCategoryLayout({ fingerSpeed: 0 }).fingerSpeed).toBe(0);
    expect(cleanCategoryLayout({ fingerSpeed: 99 }).fingerSpeed).toBe(6);
    expect(cleanCategoryLayout({ fingerSpeed: -3 }).fingerSpeed).toBe(6);
  });
  it("grandezza del dito salvata e normale se fuori scala", () => {
    expect(cleanCategoryLayout({ fingerSize: 1.35 }).fingerSize).toBe(1.35);
    expect(cleanCategoryLayout({ fingerSize: 2.2 }).fingerSize).toBe(2.2);
    expect(cleanCategoryLayout({ fingerSize: 9 }).fingerSize).toBe(1);
    expect(cleanCategoryLayout({ fingerSize: "grande" }).fingerSize).toBe(1);
  });
});
describe("categoryIcon", () => {
  it("sceglie un'icona coerente col nome quando manca la foto", () => {
    expect(categoryIcon("Schiacciate")).toBe("🍕");
    expect(categoryIcon("Caffetteria")).toBe("☕");
    expect(categoryIcon("Bibite fresche")).toBe("🥤");
    expect(categoryIcon("Specialità della casa")).toBe("🍽️");
  });
});

import { dishLayoutFor as dlf } from "./category-layout"
import { test as t2, expect as e2 } from "vitest"
t2("piatti: griglia normale di default, scelta per categoria", () => {
  e2(dlf({}, "a")).toEqual({ scroll: false, size: 2 })
  e2(dlf({ dishLayout: { a: { scroll: true, size: 3 } } }, "a")).toEqual({ scroll: true, size: 4 })
  e2(dlf({ dishLayout: { a: { scroll: true, size: 3 } } }, "b")).toEqual({ scroll: false, size: 2 })
})
t2("livello più piccolo salvato come -1", () => {
  e2(cleanCategoryLayout({ catSize: -1 }).size).toBe(0)
  e2(dlf({ dishLayout: { a: { size: -1 } } }, "a").size).toBe(0)
})

describe("pulsanti unici categorie totem", () => {
  const cats = [
    { id: "a", name: "Prima", image_url: "foto-a", strip: 1 },
    { id: "b", name: "Seconda", image_url: null, strip: 2 },
    { id: "c", name: "Terza", image_url: null, strip: 1 },
    { id: "d", name: "Quarta", image_url: null, strip: 2 },
    { id: "e", name: "Quinta", image_url: null, strip: 2 },
  ]
  it("ripulisce etichette e id: spazi, doppioni e valori non validi", () => {
    expect(
      cleanTotemCategoryGroups({
        totemCategoryGroups: [
          { label: "  Da bere  ", categoryIds: [" b ", "a", "b", "", 3, null] },
          { label: "Altro", categoryIds: ["c", "d"] },
        ],
      }),
    ).toEqual([
      { label: "Da bere", categoryIds: ["b", "a"] },
      { label: "Altro", categoryIds: ["c", "d"] },
    ])
  })
  it("gruppi senza etichetta o con meno di 2 categorie non compaiono", () => {
    expect(cleanTotemCategoryGroups(null)).toEqual([])
    expect(cleanTotemCategoryGroups({})).toEqual([])
    expect(cleanTotemCategoryGroups({ totemCategoryGroups: "bevande" })).toEqual([])
    expect(
      cleanTotemCategoryGroups({
        totemCategoryGroups: [
          { label: "  ", categoryIds: ["a", "b"] },
          { label: "Una sola", categoryIds: ["a", "a"] },
          { label: "Buono", categoryIds: ["c", "d"] },
        ],
      }),
    ).toEqual([{ label: "Buono", categoryIds: ["c", "d"] }])
  })
  it("una categoria sta in un solo gruppo: vince il primo", () => {
    expect(
      cleanTotemCategoryGroups({
        totemCategoryGroups: [
          { label: "Uno", categoryIds: ["a", "b"] },
          { label: "Due", categoryIds: ["b", "c", "d"] },
          { label: "Tre", categoryIds: ["a", "e"] },
        ],
      }),
    ).toEqual([
      { label: "Uno", categoryIds: ["a", "b"] },
      { label: "Due", categoryIds: ["c", "d"] },
    ])
  })
  it("più pulsanti unici, ciascuno al posto della sua prima categoria", () => {
    const groups = [
      { label: "Da bere", categoryIds: ["c", "a"] },
      { label: "Altro", categoryIds: ["e", "d"] },
    ]
    expect(totemDisplayCategories(cats, groups).map((c) => c.id)).toEqual([totemGroupId(0), "b", totemGroupId(1)])
    const button = totemDisplayCategories(cats, groups)[0]!
    expect(button.name).toBe("Da bere")
    expect(button.image_url).toBe("foto-a")
    expect(button.strip).toBe(1)
  })
  it("sezioni nell'ordine delle categorie, id inesistenti ignorati", () => {
    expect(totemGroupCategories(cats, { label: "X", categoryIds: ["c", "a", "sparita"] }).map((c) => c.id)).toEqual(["a", "c"])
  })
  it("nessun raggruppamento se nel menu resta meno di 2 categorie del gruppo", () => {
    expect(totemDisplayCategories(cats, [{ label: "X", categoryIds: ["a", "sparita"] }])).toBe(cats)
    expect(totemDisplayCategories(cats, [])).toBe(cats)
  })
it("sezioni in ordine salvato, pulsante fermo alla categoria più in alto", () => {
  const group = {
    label: "Panporchetta e Piadine",
    categoryIds: ["c", "a", "c", "sparita"],
    sectionOrder: true as const,
  }
  expect(totemGroupCategories(cats, group).map((c) => c.id)).toEqual(["c", "a"])
  const display = totemDisplayCategories(cats, [group])
  expect(display.map((c) => c.id)).toEqual([totemGroupId(0), "b", "d", "e"])
  expect(display[0]).toMatchObject({ name: "Panporchetta e Piadine", image_url: "foto-a", strip: 1 })
})
it("senza ordine esplicito le sezioni seguono ordine generale", () => {
  const group = { label: "Da bere", categoryIds: ["c", "a"] }
  expect(totemGroupCategories(cats, group).map((c) => c.id)).toEqual(["a", "c"])
})
it("conserva ordine sezioni e grandezza validi, scarta valori non validi", () => {
  expect(
    cleanTotemCategoryGroups({
      totemCategoryGroups: [
        { label: "X", categoryIds: ["c", "a", "c"], sectionOrder: true, dishSize: "Compatte" },
        { label: "Y", categoryIds: ["b", "d"], sectionOrder: "si", dishSize: "Enormi" },
        { label: "Z", categoryIds: ["a", "e"] },
      ],
    }),
  ).toEqual([
    { label: "X", categoryIds: ["c", "a"], sectionOrder: true, dishSize: "Compatte" },
    { label: "Y", categoryIds: ["b", "d"] },
  ])
})
it("grandezza tessere del gruppo, altrimenti quella della categoria più in alto", () => {
  const banner = { dishLayout: { a: { size: 1, scroll: true }, c: { size: -1 } } }
  const group = { label: "X", categoryIds: ["c", "a"], sectionOrder: true as const }
  expect(totemGroupDishLayout(banner, cats, group)).toEqual({ scroll: true, size: 2 })
  expect(totemGroupDishLayout(banner, cats, { ...group, dishSize: "Compatte" as const })).toEqual({
    scroll: true,
    size: 1,
  })
})
})
describe("descrizione piatto nella tessera chiusa", () => {
  it("massimo due righe su Mini/Compatte e tre sulle altre, testo leggibile", () => {
    expect(DISH_TILE.map((t) => t.lines)).toEqual([2, 2, 3, 3, 3])
    expect(DISH_TILE.map((t) => t.desc)).toEqual([1.05, 1.18, 1.4, 1.55, 1.75])
  })
})

describe("dishPhotoFrameWidth", () => {
  it("lato quadrato pari alla altezza foto, mai oltre la scheda", () => {
    expect(DISH_TILE.map((t) => dishPhotoFrameWidth(t.img))).toEqual([
      "min(100%, 6rem)",
      "min(100%, 8rem)",
      "min(100%, 11rem)",
      "min(100%, 16rem)",
      "min(100%, 24rem)",
    ])
  })
})
