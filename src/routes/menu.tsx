import { DeliverooEditor } from "@/components/deliveroo-editor";
import { deliveryQueryOptions } from "@/lib/deliveroo.functions";
import { StaffFullscreenButton } from "@/components/staff-display";
import { venuePageTitle } from "@/lib/page-title";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { translateDescriptions } from "@/lib/translate.functions";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { ProductRules } from "@/components/product-rules";
import { EditOption } from "@/components/edit-option";
import { ColorSwatchPicker } from "@/components/color-swatch-picker";
import { defaultCategoryColor } from "@/lib/cash-bank";
import { FIXED_TAG } from "@/lib/food-filters";
import { removableOf } from "@/lib/options";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { PinPad } from "@/components/pin-pad";
import { kitchenStatus, lockKitchen } from "@/lib/kitchen.functions";
import { gateFlags } from "@/lib/gate";
import { menuQueryOptions } from "@/lib/menu";
import {
  deleteCategory,
  reorderCategories,
  deleteProduct,
  saveCategory,
  saveProduct,
  duplicateProduct,
  moveProductCategory,
  setSoldOut as soldOut,
  setFeatured,
  setBadge,
  setProductOptions,
  setCategoryRecipe,
  setDescription,
  setTranslation,
  uploadMenuPhoto,
  type MenuCategory,
  type MenuProduct,
} from "@/lib/menu.functions";
import { fileToSmallJpeg } from "@/lib/image";
import { PhotoCrop } from "@/components/photo-crop";
import { IngredientsPanel, CategoryCustom } from "@/components/ingredients-panel";
import { DividerView, useDivider } from "@/components/menu-divider";
import { Fold } from "@/components/fold";
import { ComboOffersPanel } from "@/components/combo-offers-panel";
import { MenuSettingsMenu } from "@/components/menu-settings-menu";
import { StaffChip, staffChipBase, staffChipClass } from "@/components/staff-nav";
import { CashReturnLinks } from "@/components/cash-return-links";
import { useTextScale } from "@/components/text-scale";
import { TEXT_SCALES, nextTextScaleIndex } from "@/lib/text-scale";

export const Route = createFileRoute("/menu")({
  loader: async ({ context }) => {
    const [status] = await Promise.all([
      kitchenStatus(),
      context.queryClient.ensureQueryData(menuQueryOptions),
    ]);
    if (status.unlocked) await context.queryClient.ensureQueryData(deliveryQueryOptions);
    return status;
  },
  head: ({ matches }) => ({
    meta: [
      { title: venuePageTitle("Gestione menu", matches) },
      { name: "description", content: "Pannello riservato al personale: aggiungi, modifica e rimuovi i piatti." },
      { property: "og:title", content: venuePageTitle("Gestione menu", matches) },
      { property: "og:description", content: "Pannello riservato al personale: aggiungi, modifica e rimuovi i piatti." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: MenuGate,
});

const fmt = (n: number) => n.toFixed(2).replace(".", ",");

// Una modifica alla volta per riga: due salvataggi ravvicinati non si calpestano a vicenda.
function useSerial() {
  const chain = useRef<Promise<unknown>>(Promise.resolve());
  return (fn: () => Promise<unknown>) => {
    const run = chain.current.then(fn, fn);
    chain.current = run.catch(() => undefined);
    return run;
  };
}

function MenuGate() {
  const { unlocked } = Route.useLoaderData();
  return unlocked ? <MenuEditor /> : <PinPad title="Gestione menu" />;
}

function MenuEditor() {
  const router = useRouter();
  const qc = useQueryClient();
  const { data: menu } = useSuspenseQuery(menuQueryOptions);
  const lock = useServerFn(lockKitchen);
  const moveCategoryFn = useServerFn(moveProductCategory);
  const moveCategoryMutation = useMutation({ mutationFn: moveCategoryFn });
  const [sel, setSel] = useState<string | null>(null);
  const [view, setView] = useState<View>("inline");
  const [jump, setJump] = useState(0);
  const [foldOpen, setFoldOpen] = useState(false);
  const [deliveryOpen, setDeliveryOpen] = useState(false);
  const [panel, setPanel] = useState<"offers" | "salato" | "dolce" | null>(null);
  const { index: textScale, change: changeTextScale } = useTextScale();

  // La scelta su dove mostrare i piatti resta in memoria sul dispositivo del locale.
  useEffect(() => {
    try {
      const saved = localStorage.getItem("menu_view");
      if (saved === "inline" || saved === "focus") setView(saved);
    } catch {
      /* memoria non disponibile: si resta sulla scelta di default */
    }
  }, []);

  const changeView = (next: View) => {
    setView(next);
    try {
      localStorage.setItem("menu_view", next);
    } catch {
      /* la scelta varrà solo per questa sessione */
    }
  };

  // Quando si apre una categoria si scorre subito fino ai suoi piatti.
  useEffect(() => {
    if (!jump) return;
    document.querySelector(`[data-dishes="${sel ?? ""}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [jump, sel]);

  const active = menu.categories.find((c) => c.id === sel) ?? null;
  const openCategory = (id: string) => {
    setFoldOpen(true);
    setSel(id);
    setJump((n) => n + 1);
  };

  // «Chiudi i piatti» fa uscire solo da quella categoria: la lista resta aperta e
  // la riga della categoria non si sposta dallo schermo.
  const closeCategory = (id: string) => {
    const row = document.querySelector(`[data-cat="${id}"]`);
    const before = row?.getBoundingClientRect().top ?? 0;
    setSel(null);
    requestAnimationFrame(() => {
      const after = document.querySelector(`[data-cat="${id}"]`)?.getBoundingClientRect().top ?? 0;
      const shift = after - before;
      if (Math.abs(shift) > 1) window.scrollTo({ top: window.scrollY + shift });
    });
  };
  const productsOf = (id: string) => menu.products.filter((p) => p.category_id === id).sort((a, b) => a.position - b.position);
  const refresh = () => qc.invalidateQueries({ queryKey: ["menu"] });

  const err = (e: unknown) => toast.error(e instanceof Error ? e.message : "Operazione non riuscita");

  const logout = async () => {
    await lock({ data: gateFlags() });
    router.invalidate();
  };

  const [newCatOpen, setNewCatOpen] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatColor, setNewCatColor] = useState("");
  const [newCatBusy, setNewCatBusy] = useState(false);

  const createCategory = async () => {
    const name = newCatName.trim();
    if (!name) {
      toast.error("Scrivi il nome della categoria");
      return;
    }
    setNewCatBusy(true);
    try {
      const r = await saveCategory({
        data: { name, position: menu.categories.length + 1, cashColor: newCatColor },
      });
      setSel(r.id);
      setNewCatName("");
      setNewCatColor("");
      setNewCatOpen(false);
      refresh();
      toast.success("Categoria aggiunta");
    } catch (e) {
      err(e);
    } finally {
      setNewCatBusy(false);
    }
  };

  const colorCategory = async (c: MenuCategory, cashColor: string) => {
    try {
      await saveCategory({ data: { id: c.id, name: c.name, imagePath: c.image_path, position: c.position, cashColor } });
      refresh();
      toast.success(cashColor ? "Colore categoria salvato" : "Colore categoria ripristinato");
    } catch (e) {
      err(e);
    }
  };

  const renameCategory = async (c: MenuCategory, name: string) => {
    try {
      await saveCategory({ data: { id: c.id, name, imagePath: c.image_path, position: c.position } });
      refresh();
      toast.success("Categoria rinominata");
    } catch (e) {
      err(e);
    }
  };

  const categoryPhoto = async (c: MenuCategory, file: File | null) => {
    try {
      const path = file ? (await uploadMenuPhoto({ data: { file: await fileToSmallJpeg(file) } })).path : "";
      await saveCategory({ data: { id: c.id, name: c.name, imagePath: path, position: c.position } });
      refresh();
      toast.success(file ? "Foto aggiornata" : "Foto rimossa");
    } catch (e) {
      err(e);
    }
  };

  const [order, setOrder] = useState<string[] | null>(null);
  const cats = order
    ? order.map((id) => menu.categories.find((c) => c.id === id)).filter((c): c is MenuCategory => !!c)
    : menu.categories;
  const [dragId, setDragId] = useState<string | null>(null);

  const saveOrder = async (ids: string[]) => {
    setOrder(ids);
    try {
      await reorderCategories({ data: { ids } });
      await qc.refetchQueries({ queryKey: ["menu"] });
      toast.success("Ordine salvato");
    } catch (e) {
      console.error("Errore salvataggio ordine categorie", e);
      err(e);
    } finally {
      setOrder(null);
    }
  };

  const moveCategory = (id: string, dir: -1 | 1) => {
    const ids = cats.map((c) => c.id);
    const i = ids.indexOf(id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= ids.length) return;
    const first = ids[i];
    const second = ids[j];
    if (!first || !second) return;
    [ids[i], ids[j]] = [second, first];
    void saveOrder(ids);
  };

  const dropCategory = (targetId: string) => {
    if (!dragId || dragId === targetId) return setDragId(null);
    const ids = cats.map((c) => c.id).filter((x) => x !== dragId);
    ids.splice(ids.indexOf(targetId), 0, dragId);
    setDragId(null);
    void saveOrder(ids);
  };

  const removeCategory = async (c: MenuCategory) => {
    try {
      await deleteCategory({ data: { id: c.id } });
      if (active?.id === c.id) setSel(null);
      refresh();
      toast.success("Categoria eliminata");
    } catch (e) {
      err(e);
    }
  };

  const addProduct = async (name: string, price: number, cashColor: string) => {
    if (!active) return;
    const list = menu.products.filter((p) => p.category_id === active.id);
    try {
      await saveProduct({
        data: {
          category_id: active.id,
          name,
          price,
          position: list.length ? Math.max(...list.map((p) => p.position)) + 1 : 1,
          cashColor,
        },
      });
      refresh();
      toast.success("Piatto aggiunto");
    } catch (e) {
      err(e);
      throw e;
    }
  };

  const colorProduct = async (p: MenuProduct, cashColor: string) => {
    try {
      await saveProduct({
        data: {
          id: p.id,
          category_id: p.category_id,
          name: p.name,
          price: p.price,
          imagePath: p.image_path,
          position: p.position,
          cashColor,
        },
      });
      refresh();
      toast.success(cashColor ? "Colore tessera salvato" : "Il piatto ora usa il colore della categoria");
    } catch (e) {
      err(e);
    }
  };

  const saveRow = async (p: MenuProduct, name: string, price: number) => {
    try {
      await saveProduct({
        data: {
          id: p.id,
          category_id: p.category_id,
          name,
          price,
          imagePath: p.image_path,
          position: p.position,
        },
      });
      refresh();
      toast.success("Salvato");
    } catch (e) {
      err(e);
    }
  };

  const productPhoto = async (p: MenuProduct, file: File | null) => {
    try {
      const path = file ? (await uploadMenuPhoto({ data: { file: await fileToSmallJpeg(file) } })).path : "";
      await saveProduct({
        data: {
          id: p.id,
          category_id: p.category_id,
          name: p.name,
          price: p.price,
          imagePath: path,
          position: p.position,
        },
      });
      refresh();
      toast.success(file ? "Foto aggiornata" : "Foto rimossa");
    } catch (e) {
      err(e);
    }
  };

  const removeProduct = async (p: MenuProduct) => {
    try {
      await deleteProduct({ data: { id: p.id } });
      refresh();
      toast.success("Piatto eliminato");
    } catch (e) {
      err(e);
    }
  };

  const move = async (p: MenuProduct, dir: -1 | 1) => {
    const list = menu.products
      .filter((x) => x.category_id === p.category_id)
      .sort((a, b) => a.position - b.position);
    const i = list.findIndex((x) => x.id === p.id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return;
    const a = list[i];
    const b = list[j];
    if (!a || !b) return;
    try {
      await saveProduct({
        data: { id: a.id, category_id: a.category_id, name: a.name, price: a.price, imagePath: a.image_path, position: b.position },
      });
      await saveProduct({
        data: { id: b.id, category_id: b.category_id, name: b.name, price: b.price, imagePath: b.image_path, position: a.position },
      });
      refresh();
    } catch (e) {
      err(e);
    }
  };

  const products = active ? productsOf(active.id) : [];

  const handlers: ProductHandlers = {
    add: addProduct,
    save: saveRow,
    color: colorProduct,
    photo: productPhoto,
    remove: removeProduct,
    move,
    categories: menu.categories,
    relocate: async (p, categoryId) => {
      try {
        await moveCategoryMutation.mutateAsync({ data: { id: p.id, category_id: categoryId } });
        await refresh();
        toast.success(`Articolo spostato in «${menu.categories.find(c => c.id === categoryId)?.name ?? "categoria scelta"}»`);
      } catch (e) { err(e); }
    },
    duplicate: async (p, categoryId) => {
      try {
        await duplicateProduct({ data: { id: p.id, category_id: categoryId } });
        refresh();
        toast.success(categoryId === p.category_id ? "Copia creata in fondo alla categoria" : "Piatto copiato in fondo all'altra categoria");
      } catch (e) {
        err(e);
      }
    },
    retranslate: async (p) => {
      const filled = [p.description_en, p.description_fr, p.description_es, p.description_de, p.description_ar].some((t) => t.trim());
      if (filled && !window.confirm("Rifaccio la traduzione di questo piatto? Le descrizioni già scritte nelle altre lingue verranno sostituite.")) return;
      const id = toast.loading("Traduzione in corso…");
      try {
        const r = await translateDescriptions({ data: { ids: [p.id], overwrite: true } });
        await refresh();
        toast[r.failed ? "error" : "success"](r.failed ? "Traduzione non riuscita, riprova" : "Traduzioni aggiornate", { id });
      } catch (e) { toast.dismiss(id); err(e); }
    },
    translate: async (p, language, description) => {
      await setTranslation({ data: { id: p.id, language, description } });
      await refresh();
    },
    describe: async (p, description) => {
      try {
        await setDescription({ data: { id: p.id, description } });
        refresh();
        toast.success("Descrizione salvata");
        if (description.trim()) void translateDescriptions({ data: { ids: [p.id], overwrite: false } }).then(() => refresh()).catch(() => {});
      } catch (e) {
        err(e);
      }
    },
    options: async (p, ingredients, extras) => {
      try {
        await setProductOptions({ data: { id: p.id, ingredients, extras } });
        refresh();
      } catch (e) {
        err(e);
      }
    },
    badge: async (p, on, text, blink) => {
      try {
        await setBadge({ data: { id: p.id, on, text, blink } });
        refresh();
        toast.success(on && text ? "Fumetto aggiornato sul totem" : "Fumetto spento");
      } catch (e) {
        err(e);
      }
    },
    feature: async (p, v) => {
      try {
        await setFeatured({ data: { id: p.id, featured: v } });
        refresh();
        toast.success(v ? "In evidenza sul totem (max 3)" : "Tolto dall'evidenza");
      } catch (e) {
        err(e);
      }
    },
    sold: async (p, v) => {
      try {
        await soldOut({ data: { id: p.id, soldOut: v } });
        refresh();
        toast.success(v ? "Nascosto dal totem" : "Di nuovo visibile sul totem");
      } catch (e) {
        err(e);
      }
    },
  };

  if (deliveryOpen) return <DeliverooEditor onClose={() => setDeliveryOpen(false)}/>;

  return (
    <main className="menu-page min-h-screen p-6 pb-[50vh]">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <StaffFullscreenButton />
          <div>
            <h1 className="font-display text-7xl text-primary">Gestione menu</h1>
            <p className="mt-1 text-2xl text-muted-foreground">
              Le modifiche si vedono subito sul totem e in cucina.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <CashReturnLinks />
        <MenuSettingsMenu>
          <StaffChip onClick={() => setDeliveryOpen(true)}>🛍️ Listino Deliveroo</StaffChip>
          <div className="grid gap-2 border-b border-border pb-2">
            <Link to="/cerca-piatti" className={staffChipClass}>🔍 Cerca piatti</Link>
            <Link to="/admin" className={staffChipClass}>⚙️ Admin</Link>
            <Link to="/manuale" className={staffChipClass}>📖 Manuale</Link>
            <Link to="/cucina" className={staffChipClass}>🍳 Cucina</Link>
            <Link to="/" className={staffChipClass}>← Totem</Link>
          </div>
          <StaffChip onClick={() => changeTextScale(nextTextScaleIndex(textScale))} aria-label="Ingrandisci il testo">
            🔠 Testo: {TEXT_SCALES[textScale]?.label}
          </StaffChip>
          <TranslateMenuButton hasManual={menu.products.some((p) => [p.description_en, p.description_fr, p.description_es, p.description_de, p.description_ar].some((t) => t.trim()))} onDone={refresh} />
          <ViewToggle view={view} onChange={changeView} />
          <div className="border-t border-border pt-2">
            <StaffChip onClick={logout} aria-label="Esci">🚪 Esci</StaffChip>
          </div>
        </MenuSettingsMenu>
        </div>
      </header>

      {view === "focus" && active ? (
        <section className="mx-auto max-w-5xl">
          <div className="mb-4 flex flex-wrap items-center gap-4">
            <button onClick={() => setSel(null)} className="tap rounded-2xl bg-secondary px-6 py-4 text-2xl font-bold">
              ← Categorie
            </button>
          </div>
          <div className="mb-5 flex flex-wrap gap-2">
            {cats.map((c) => (
              <button
                key={c.id}
                onClick={() => openCategory(c.id)}
                className={`tap rounded-full px-5 py-3 text-xl font-bold ${active.id === c.id ? "bg-accent text-accent-foreground" : "bg-card"}`}
              >
                {c.name}
              </button>
            ))}
          </div>
          <div data-dishes={active.id} className="rounded-3xl bg-card/60 p-5">
            <ProductsSection active={active} products={products} h={handlers} />
          </div>
        </section>
      ) : (
        <div className="mx-auto max-w-5xl">
        {(panel || foldOpen) ? (
          <button onClick={() => { setPanel(null); setFoldOpen(false); setSel(null); }} className="tap mb-4 rounded-2xl bg-secondary px-6 py-3 text-2xl font-bold">← Torna alla selezione</button>
        ) : (
        <div className="mb-8 grid grid-cols-2 gap-x-6 gap-y-10 py-6 sm:grid-cols-4">
          {([
            ["cats", "📂", "Categorie e piatti", `${cats.length}`, "oklch(0.62 0.17 245)", "oklch(0.42 0.15 250)"],
            ["offers", "🍱", "Menu in offerta", `${menu.products.filter((p) => p.combo_items.length > 0 || p.combo_groups.length > 0 || p.combo_offer).length}`, "oklch(0.72 0.17 55)", "oklch(0.5 0.15 45)"],
            ["salato", "🧀", "Ingredienti salati", `${menu.ingredients.filter((g) => g.kind === "salato").length}`, "oklch(0.82 0.15 90)", "oklch(0.58 0.12 80)"],
            ["dolce", "🍫", "Ingredienti dolci", `${menu.ingredients.filter((g) => g.kind === "dolce").length}`, "oklch(0.66 0.2 0)", "oklch(0.45 0.16 5)"],
          ] as const).map(([k, icon, label, n, c1, c2]) => (
            <button key={k} onClick={() => { if (k === "cats") { setPanel(null); setFoldOpen(true); } else setPanel(k); }} className="group flex flex-col items-center gap-4">
              <span className="relative grid aspect-square w-36 place-items-center rounded-full text-6xl transition-all duration-100 group-active:translate-y-1.5" style={{ background: `radial-gradient(circle at 35% 28%, color-mix(in oklch, ${c1} 55%, white), ${c1} 45%, ${c2})`, boxShadow: `inset 0 3px 6px color-mix(in oklch, white 45%, transparent), inset 0 -8px 14px color-mix(in oklch, black 30%, transparent), 0 8px 0 ${c2}, 0 14px 22px color-mix(in oklch, black 55%, transparent)` }}>
                <span className="drop-shadow-lg">{icon}</span>
                <span className="absolute -right-1 -top-1 grid min-w-12 place-items-center rounded-full border-2 border-background bg-background px-2 py-1 text-xl font-bold shadow-lg" style={{ color: c1 }}>{n}</span>
              </span>
              <span className="text-center font-display text-3xl leading-tight">{label}</span>
            </button>
          ))}
        </div>
        )}
        {panel === "offers" && <ComboOffersPanel bare />}
        {(panel === "salato" || panel === "dolce") && <IngredientsPanel only={panel} ingredients={menu.ingredients} refresh={refresh} />}
        {(foldOpen || !!active) && !panel && <Fold bare title="📂 Categorie e piatti"><div className="space-y-4">
          <div className="flex items-center justify-end gap-4">
            <button
              onClick={() => {
                setNewCatName("");
                setNewCatColor("");
                setNewCatOpen((v) => !v);
              }}
              className="tap rounded-xl bg-primary px-5 py-3 text-xl font-bold text-primary-foreground"
            >
              + Nuova
            </button>
          </div>
          {newCatOpen && (
            <div className="rounded-2xl border-2 border-primary bg-card p-4 space-y-3">
              <p className="text-xl font-bold">Nuova categoria</p>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && void createCategory()}
                  placeholder="Nome categoria (es. Hamburger, Bibite…)"
                  className="min-w-[14rem] flex-1 rounded-xl bg-muted px-4 py-3 text-xl font-bold outline-none"
                />
                <ColorSwatchPicker
                  value={newCatColor}
                  fallbackColor={defaultCategoryColor("__new__", [...menu.categories, { id: "__new__" }])}
                  resetLabel="Colore automatico"
                  title="Colore della nuova categoria"
                  buttonLabel={newCatColor ? "Colore scelto" : "Scegli colore"}
                  onPick={(color) => setNewCatColor(color)}
                />
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <button type="button" disabled={newCatBusy} onClick={() => setNewCatOpen(false)} className="tap rounded-xl bg-secondary px-5 py-2.5 text-lg font-bold">
                  Annulla
                </button>
                <button type="button" disabled={newCatBusy || !newCatName.trim()} onClick={() => void createCategory()} className="tap rounded-xl bg-primary px-5 py-2.5 text-lg font-bold text-primary-foreground disabled:opacity-40">
                  Crea categoria
                </button>
              </div>
            </div>
          )}
          {cats.map((c, i) => (
            <div key={c.id} data-cat={c.id} className="space-y-3">
              <div
                draggable
                onDragStart={() => setDragId(c.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => dropCategory(c.id)}
                className="flex items-stretch gap-2"
              >
                <div className="flex flex-col justify-center gap-2" style={{ ["--a" as string]: `oklch(0.66 0.17 ${(i * 47 + 245) % 360})`, ["--b" as string]: `oklch(0.42 0.14 ${(i * 47 + 245) % 360})` }}>
                  <button
                    onClick={() => moveCategory(c.id, -1)}
                    disabled={i === 0 || !!order}
                    aria-label={`Sposta su ${c.name}`}
                    style={{ background: "radial-gradient(circle at 35% 25%, color-mix(in oklch, var(--a), white 35%), var(--a) 45%, var(--b))", boxShadow: "0 4px 0 var(--b), 0 6px 10px rgb(0 0 0 / 0.4), inset 0 1px 1px rgb(255 255 255 / 0.5)" }}
                    className="flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold text-primary-foreground transition-transform active:translate-y-1 active:shadow-none disabled:opacity-25"
                  >
                    ▲
                  </button>
                  <button
                    onClick={() => moveCategory(c.id, 1)}
                    disabled={i === cats.length - 1 || !!order}
                    aria-label={`Sposta giù ${c.name}`}
                    style={{ background: "radial-gradient(circle at 35% 25%, color-mix(in oklch, var(--a), white 35%), var(--a) 45%, var(--b))", boxShadow: "0 4px 0 var(--b), 0 6px 10px rgb(0 0 0 / 0.4), inset 0 1px 1px rgb(255 255 255 / 0.5)" }}
                    className="flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold text-primary-foreground transition-transform active:translate-y-1 active:shadow-none disabled:opacity-25"
                  >
                    ▼
                  </button>
                </div>
                <div className="min-w-0 flex-1">
                  <CategoryRow
                    c={c}
                    categories={menu.categories}
                    count={productsOf(c.id).length}
                    selected={active?.id === c.id}
                    onOpen={() => (active?.id === c.id ? closeCategory(c.id) : openCategory(c.id))}
                    onRename={(name) => renameCategory(c, name)}
                    onColor={(color) => colorCategory(c, color)}
                    onPhoto={(file) => categoryPhoto(c, file)}
                    onDelete={() => removeCategory(c)}
                  />
                </div>
              </div>
              {view === "inline" && active?.id === c.id && (
                <div data-dishes={c.id} className="ml-8 rounded-3xl border-l-4 border-accent bg-card/40 p-5">
                  <ProductsSection active={active} products={products} h={handlers} onClose={() => closeCategory(c.id)} />
                </div>
              )}
            </div>
          ))}
          {!menu.categories.length && <p className="text-xl text-muted-foreground">Nessuna categoria: crea la prima.</p>}
        </div></Fold>}</div>
      )}

      <datalist id="ing-lib">{menu.ingredients.map((g) => <option key={g.id} value={g.name} data-price={fmt(g.price)} />)}</datalist>
    </main>
  );
}

// Dove finiscono i piatti di una categoria: sotto la categoria stessa, oppure in una pagina a sé.
type View = "inline" | "focus";

function ViewToggle({ view, onChange }: { view: View; onChange: (v: View) => void }) {
  const btn = (v: View, label: string) => (
    <button
      type="button"
      onClick={() => onChange(v)}
      aria-pressed={view === v}
      className={`${staffChipBase} ${view === v ? "bg-accent text-accent-foreground" : "bg-secondary"}`}
    >
      {label}
    </button>
  );
  return (
    <div className="grid gap-1.5 border-t border-border pt-2">
      <span className="px-1 text-sm font-semibold text-muted-foreground">I piatti:</span>
      {btn("inline", "Sotto alla categoria")}
      {btn("focus", "In una pagina a sé")}
    </div>
  );
}

type ProductHandlers = {
  add: (name: string, price: number, cashColor: string) => Promise<unknown>;
  save: (p: MenuProduct, name: string, price: number) => Promise<unknown>;
  color: (p: MenuProduct, cashColor: string) => Promise<unknown>;
  photo: (p: MenuProduct, file: File | null) => Promise<unknown>;
  remove: (p: MenuProduct) => Promise<unknown>;
  move: (p: MenuProduct, dir: -1 | 1) => void;
  categories: MenuCategory[];
  duplicate: (p: MenuProduct, categoryId: string) => Promise<unknown>;
  relocate: (p: MenuProduct, categoryId: string) => Promise<unknown>;
  retranslate: (p: MenuProduct) => Promise<unknown>;
  translate: (p: MenuProduct, language: "EN" | "FR" | "ES" | "DE" | "AR", description: string) => Promise<unknown>;
  describe: (p: MenuProduct, description: string) => Promise<unknown>;
  options: (p: MenuProduct, ingredients: string[], extras: { name: string; price: number }[]) => Promise<unknown>;
  feature: (p: MenuProduct, v: boolean) => Promise<unknown>;
  badge: (p: MenuProduct, on: boolean, text: string, blink: boolean) => Promise<unknown>;
  sold: (p: MenuProduct, v: boolean) => Promise<unknown>;
};

// La lista dei piatti di una categoria: la stessa sia sotto la categoria sia nella pagina a sé.
function ProductsSection({ active, products, h, onClose }: { active: MenuCategory; products: MenuProduct[]; h: ProductHandlers; onClose?: () => void }) {
  const divider = useDivider();
  const qc = useQueryClient();
  const setRecipe = useServerFn(setCategoryRecipe);
  const { data: menuData } = useSuspenseQuery(menuQueryOptions);
  const [busy, setBusy] = useState(false);
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const [newOpen, setNewOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [newColor, setNewColor] = useState("");
  const [newBusy, setNewBusy] = useState(false);
  const toggleRow = (id: string) => setClosed((c) => { const n = new Set(c); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const catColor = defaultCategoryColor(active.id, h.categories);

  const submitNewProduct = async () => {
    const name = newName.trim();
    const parsed = newPrice.trim() === "" ? 0 : Number(newPrice.replace(",", "."));
    if (!name) {
      toast.error("Scrivi il nome del piatto");
      return;
    }
    if (!Number.isFinite(parsed) || parsed < 0) {
      toast.error("Controlla il prezzo");
      return;
    }
    setNewBusy(true);
    try {
      await h.add(name, Math.round(parsed * 100) / 100, newColor);
      setNewName("");
      setNewPrice("");
      setNewColor("");
      setNewOpen(false);
    } finally {
      setNewBusy(false);
    }
  };
  const allClosed = products.length > 0 && products.every((p) => closed.has(p.id));
  // Acceso se almeno un piatto ha la scheda ingredienti attiva: un tocco spegne tutto.
  const anyOn = products.some((p) => p.recipe_on !== false);
  const toggleAll = async () => {
    setBusy(true);
    try {
      await setRecipe({ data: { categoryId: active.id, on: !anyOn } });
      await qc.invalidateQueries({ queryKey: ["menu"] });
      toast.success(anyOn ? "Scheda ingredienti spenta per tutta la categoria" : "Scheda ingredienti accesa per tutta la categoria");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Errore");
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-display text-4xl">{active.name} · {products.length} piatti</h3>
        <button onClick={() => setNewOpen((v) => !v)} className="tap pill3d bg-accent px-6 py-4 text-2xl font-bold text-accent-foreground">
          + Nuovo piatto
        </button>
      </div>
      {newOpen && (
        <div className="mb-4 rounded-2xl border-2 border-accent bg-card p-4 space-y-3">
          <p className="text-xl font-bold">Nuovo piatto in {active.name}</p>
          <div className="flex flex-wrap items-center gap-3">
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void submitNewProduct()}
              placeholder="Nome piatto"
              className="min-w-[14rem] flex-1 rounded-xl bg-muted px-4 py-3 text-xl font-bold outline-none"
            />
            <div className="flex items-center gap-2">
              <span className="text-xl font-bold text-muted-foreground">€</span>
              <input
                value={newPrice}
                inputMode="decimal"
                onChange={(e) => setNewPrice(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && void submitNewProduct()}
                placeholder="0,00"
                className="w-28 rounded-xl bg-muted px-3 py-3 text-center text-xl font-bold outline-none"
              />
            </div>
            <ColorSwatchPicker
              value={newColor}
              fallbackColor={catColor}
              resetLabel="Colore categoria"
              title="Colore tessera del nuovo piatto"
              buttonLabel={newColor ? "Colore scelto" : "Colore categoria"}
              onPick={(color) => setNewColor(color)}
            />
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" disabled={newBusy} onClick={() => setNewOpen(false)} className="tap rounded-xl bg-secondary px-5 py-2.5 text-lg font-bold">
              Annulla
            </button>
            <button type="button" disabled={newBusy || !newName.trim()} onClick={() => void submitNewProduct()} className="tap rounded-xl bg-primary px-5 py-2.5 text-lg font-bold text-primary-foreground disabled:opacity-40">
              Crea piatto
            </button>
          </div>
        </div>
      )}
      <CategoryCustomBlock divider={divider}>
      <CategoryCustom key={[active.id, active.custom_kind, active.custom_price, active.custom_title, active.custom_title_en, active.custom_title_fr, active.custom_title_es, active.custom_title_de, active.custom_title_ar].join("|")} c={active} ingredients={menuData.ingredients} refresh={() => qc.invalidateQueries({ queryKey: ["menu"] })} />
      </CategoryCustomBlock>
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl bg-background/40 p-3">
        <span className="text-xl font-bold">📖 Scheda ingredienti in cucina per tutta la categoria:</span>
        <button disabled={busy} onClick={toggleAll} className={`tap pill3d px-5 py-2 text-xl font-bold disabled:opacity-50 ${anyOn ? "bg-success text-success-foreground" : "bg-secondary"}`}>
          {anyOn ? "Acceso · tocca per spegnere tutto" : "Spento · tocca per accendere tutto"}
        </button>
        {products.length > 0 && (
          <button onClick={() => setClosed(allClosed ? new Set() : new Set(products.map((p) => p.id)))} className="tap ml-auto pill3d bg-secondary px-5 py-2 text-xl font-bold">
            {allClosed ? "▼ Apri tutti i piatti" : "▲ Comprimi tutti i piatti"}
          </button>
        )}
      </div>
      <ul className="space-y-3">
        {products.map((p, i) => (
          <Fragment key={p.id}>
            {i > 0 && <li aria-hidden className="list-none"><DividerView divider={divider} /></li>}
            <ProductRow
              p={p}
              collapsed={closed.has(p.id)}
              onToggle={() => toggleRow(p.id)}
              onSave={(name, price) => h.save(p, name, price)}
              onColor={(color) => h.color(p, color)}
              onPhoto={(file) => h.photo(p, file)}
              onDelete={() => h.remove(p)}
              categories={h.categories}
              onDuplicate={(cid) => h.duplicate(p, cid)}
              onRelocate={(cid) => h.relocate(p, cid)}
              onMove={(dir) => h.move(p, dir)}
              onTranslation={(language, description) => h.translate(p, language, description)}
              onRetranslate={() => h.retranslate(p)}
              onDescription={(description) => h.describe(p, description)}
              onOptions={(ingredients, extras) => h.options(p, ingredients, extras)}
              onFeatured={(v) => h.feature(p, v)}
              onBadge={(on, text, blink) => h.badge(p, on, text, blink)}
              onSoldOut={(v) => h.sold(p, v)}
            />
          </Fragment>
        ))}
        {!products.length && <li className="text-xl text-muted-foreground">Nessun piatto: premi «+ Nuovo piatto» qui sopra.</li>}
        <li className="list-none flex flex-wrap gap-3 pt-2">
          {products.length > 0 && (
            <button onClick={() => { setNewOpen(true); }} className="tap pill3d bg-accent px-6 py-4 text-2xl font-bold text-accent-foreground">
              + Aggiungi altro piatto
            </button>
          )}
          {onClose && (
            <button onClick={onClose} className="tap ml-auto pill3d bg-secondary px-6 py-4 text-2xl font-bold">
              ▲ Chiudi categoria
            </button>
          )}
        </li>
      </ul>
    </>
  );
}

function PhotoPicker({
  onPick,
  onRemove,
  src,
  label,
  size = "h-24 w-24",
}: {
  onPick: (f: File) => Promise<unknown> | void;
  onRemove?: () => Promise<unknown> | void;
  src: string;
  label?: string;
  size?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<File | null>(null);
  const go = async (fn: () => Promise<unknown> | void) => {
    setBusy(true);
    try { await fn(); } finally { setBusy(false); }
  };
  return (
    <div className={`relative ${size} shrink-0`}>
      <label className={`tap relative block h-full w-full cursor-pointer overflow-hidden rounded-xl bg-muted ${busy ? "opacity-50" : ""}`}>
        {src ? (
          <img src={src} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-4xl">＋</span>
        )}
        {label && (
          <span className="absolute inset-x-0 bottom-0 bg-background/80 py-1 text-center text-sm font-bold">{label}</span>
        )}
        <input
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) setPending(f);
          }}
        />
      </label>
      {src && onRemove && (
        <button
          type="button"
          aria-label="Rimuovi foto"
          title="Rimuovi foto"
          disabled={busy}
          onClick={() => { if (window.confirm("Tolgo questa foto?")) go(onRemove); }}
          className="tap absolute -right-2 -top-2 flex h-9 w-9 items-center justify-center rounded-full bg-destructive text-xl font-bold text-destructive-foreground shadow"
        >
          ✕
        </button>
      )}
      <PhotoCrop
        file={pending}
        onCancel={() => setPending(null)}
        onDone={(f) => { setPending(null); go(() => onPick(f)); }}
      />
    </div>
  );
}

// Due tocchi per eliminare: il primo chiede conferma, il secondo esegue.
function DeleteButton({ onConfirm, small }: { onConfirm: () => void; small?: boolean }) {
  const [sure, setSure] = useState(false);
  const base = small ? "px-4 py-2 text-lg" : "px-5 py-3 text-xl";

  if (!sure)
    return (
      <button onClick={() => setSure(true)} className={`tap rounded-lg bg-card font-bold text-muted-foreground ${base}`}>
        Elimina
      </button>
    );

  return (
    <div className="flex items-center gap-2">
      <span className="text-lg font-bold text-destructive">Sicuro?</span>
      <button onClick={onConfirm} className={`tap rounded-lg bg-destructive font-bold text-destructive-foreground ${base}`}>
        Sì, elimina
      </button>
      <button onClick={() => setSure(false)} className={`tap rounded-lg bg-secondary font-bold ${base}`}>
        No
      </button>
    </div>
  );
}

function CategoryRow({
  c,
  categories,
  count,
  selected,
  onOpen,
  onRename,
  onColor,
  onPhoto,
  onDelete,
}: {
  c: MenuCategory;
  categories: MenuCategory[];
  count: number;
  selected: boolean;
  onOpen: () => void;
  onRename: (name: string) => Promise<unknown>;
  onColor: (color: string) => Promise<unknown>;
  onPhoto: (f: File | null) => Promise<unknown>;
  onDelete: () => Promise<unknown>;
}) {
  const [name, setName] = useState(c.name);
  const run = useSerial();
  const dirty = name.trim() !== c.name;
  const fallbackColor = defaultCategoryColor(c.id, categories);

  return (
    <div className={`rounded-2xl border-4 bg-card p-3 ${selected ? "border-accent" : "border-transparent"}`}>
      <div className="flex items-center gap-3">
        <PhotoPicker onPick={(f) => run(() => onPhoto(f))} onRemove={() => run(() => onPhoto(null))} src={c.image} size="h-16 w-16" />
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => {
            if (dirty && name.trim()) run(() => onRename(name.trim()));
          }}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          className="w-full rounded-xl bg-muted px-3 py-2 text-2xl font-bold outline-none"
        />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          onClick={onOpen}
          aria-expanded={selected}
          className={`tap rounded-lg px-5 py-3 text-xl font-bold ${selected ? "bg-accent text-accent-foreground" : "bg-secondary"}`}
        >
          {selected ? "Chiudi i piatti ▲" : "Apri i piatti ▼"}
        </button>
        <span className="mr-auto text-lg text-muted-foreground">{count} piatti</span>
        <ColorSwatchPicker
          value={c.cash_color}
          fallbackColor={fallbackColor}
          resetLabel="Colore automatico"
          title={`Colore categoria · ${c.name}`}
          buttonLabel="Colore"
          onPick={(color) => run(() => onColor(color))}
        />
        <DeleteButton small onConfirm={() => void run(onDelete)} />
      </div>
    </div>
  );
}

function ProductRow({
  p,
  onSave,
  onColor,
  onPhoto,
  onDelete,
  onMove,
  categories,
  onDuplicate,
  onRelocate,
  onSoldOut,
  onFeatured,
  onBadge,
  onOptions,
  onDescription,
  onTranslation,
  onRetranslate,
  collapsed,
  onToggle,
}: {
  p: MenuProduct;
  collapsed: boolean;
  onToggle: () => void;
  onTranslation: (language: "EN" | "FR" | "ES" | "DE" | "AR", description: string) => Promise<unknown>;
  onRetranslate: () => Promise<unknown>;
  onDescription: (d: string) => Promise<unknown>;
  onOptions: (ingredients: string[], extras: { name: string; price: number }[]) => Promise<unknown>;
  onSoldOut: (v: boolean) => Promise<unknown>;
  onFeatured: (v: boolean) => Promise<unknown>;
  onBadge: (on: boolean, text: string, blink: boolean) => Promise<unknown>;
  onSave: (name: string, price: number) => Promise<unknown>;
  onColor: (color: string) => Promise<unknown>;
  onPhoto: (f: File | null) => Promise<unknown>;
  onDelete: () => Promise<unknown>;
  onMove: (dir: -1 | 1) => void;
  categories: MenuCategory[];
  onDuplicate: (categoryId: string) => Promise<unknown>;
  onRelocate: (categoryId: string) => Promise<unknown>;
}) {
  const [name, setName] = useState(p.name);
  const [desc, setDesc] = useState(p.description);
  const [price, setPrice] = useState(fmt(p.price));
  const [open, setOpen] = useState(false);
  const [trOpen, setTrOpen] = useState(false);
  const run = useSerial();
  const n = Number(price.replace(",", "."));
  const valid = !!name.trim() && Number.isFinite(n) && n >= 0;
  const dirty = name.trim() !== p.name || Number(price.replace(",", ".")) !== p.price;
  const catColor = defaultCategoryColor(p.category_id, categories);

  const commit = () => {
    if (!valid) {
      toast.error("Controlla nome e prezzo");
      return;
    }
    if (dirty) run(() => onSave(name.trim(), Math.round(n * 100) / 100));
  };

  const toggleBtn = (
    <button onClick={onToggle} aria-expanded={!collapsed} className="tap rounded-xl bg-secondary px-4 py-3 text-xl font-bold" title={collapsed ? "Apri la scheda del piatto" : "Comprimi la scheda del piatto"}>
      {collapsed ? "▼ Apri" : "▲ Comprimi"}
    </button>
  );
  if (collapsed) {
    return (
      <li className="flex items-center gap-4 rounded-2xl bg-card p-3">
        {p.image ? <img src={p.image} alt="" className="h-14 w-14 shrink-0 rounded-lg object-cover" /> : <div className="h-14 w-14 shrink-0 rounded-lg bg-muted" />}
        <button onClick={onToggle} className="min-w-0 flex-1 truncate text-left text-2xl font-bold">{p.name || "Senza nome"}</button>
        <span className="text-2xl font-bold">€ {fmt(p.price)}</span>
        {p.sold_out && <span className="rounded-lg bg-destructive px-2 py-1 text-lg font-bold text-destructive-foreground">Esaurito</span>}
        {toggleBtn}
      </li>
    );
  }
  return (
    <li className="flex flex-wrap items-center gap-4 rounded-2xl bg-card p-4">
      <PhotoPicker onPick={(f) => run(() => onPhoto(f))} onRemove={() => run(() => onPhoto(null))} src={p.image} label="Foto" />
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        placeholder="Nome piatto"
        className="min-w-[12rem] flex-1 rounded-xl bg-muted px-4 py-3 text-2xl font-bold outline-none"
      />
      <div className="flex items-center gap-2">
        <span className="text-2xl font-bold text-muted-foreground">€</span>
        <input
          value={price}
          inputMode="decimal"
          onChange={(e) => setPrice(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          className="w-28 rounded-xl bg-muted px-3 py-3 text-center text-2xl font-bold outline-none"
        />
      </div>
      <button
        onClick={commit}
        disabled={!dirty}
        className="tap h-14 w-14 rounded-xl bg-primary text-3xl font-bold text-primary-foreground disabled:opacity-30"
        title="Salva"
      >
        ✓
      </button>
      <ColorSwatchPicker
        value={p.cash_color}
        fallbackColor={catColor}
        resetLabel="Colore categoria"
        title={`Colore tessera · ${p.name}`}
        onPick={(color) => run(() => onColor(color))}
      />
      <div className="flex flex-col gap-1">
        <button onClick={() => onMove(-1)} className="tap h-8 w-10 rounded-lg bg-secondary text-lg" title="Sposta sopra">
          ▲
        </button>
        <button onClick={() => onMove(1)} className="tap h-8 w-10 rounded-lg bg-secondary text-lg" title="Sposta sotto">
          ▼
        </button>
      </div>
      <label className="block w-full basis-full rounded-xl bg-muted px-4 py-3">
        <span className="block text-2xl font-bold">Descrizione:</span>
        <textarea
          ref={(el) => { if (el) { el.style.height = "auto"; el.style.height = `${el.scrollHeight}px`; } }}
          value={desc}
          onChange={(e) => { setDesc(e.target.value); e.target.style.height = "auto"; e.target.style.height = `${e.target.scrollHeight}px`; }}
          onBlur={() => desc.trim() !== p.description && run(() => onDescription(desc.trim()))}
          rows={1}
          maxLength={300}
          placeholder="ingredienti (es. pane brioche, manzo 180g, cheddar, insalata)"
          className="block w-full resize-none overflow-hidden bg-transparent text-xl outline-none"
        />
      </label>
      <button
        role="switch"
        aria-checked={p.is_featured}
        onClick={() => run(() => onFeatured(!p.is_featured))}
        className={`tap rounded-xl px-4 py-3 text-xl font-bold ${p.is_featured ? "bg-accent text-accent-foreground" : "bg-secondary"}`}
        title="Metti in evidenza sul totem (max 3)"
      >
        {p.is_featured ? "★ In evidenza" : "☆ Metti in evidenza"}
      </button>
      <button
        role="switch"
        aria-checked={p.sold_out}
        onClick={() => run(() => onSoldOut(!p.sold_out))}
        className={`tap flex items-center gap-3 rounded-xl px-4 py-3 text-xl font-bold ${p.sold_out ? "bg-destructive text-destructive-foreground" : "bg-secondary"}`}
        title="Nascondi dal totem senza eliminare"
      >
        <span className={`relative h-7 w-12 rounded-full ${p.sold_out ? "bg-background/40" : "bg-muted"}`}>
          <span className={`absolute top-1 h-5 w-5 rounded-full bg-foreground transition-all ${p.sold_out ? "left-6" : "left-1"}`} />
        </span>
        {p.sold_out ? "Esaurito" : "Disponibile"}
      </button>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="tap rounded-xl bg-secondary px-4 py-3 text-xl font-bold"
      >
        Opzioni ({p.extras.length + removableOf(p).length + p.choice_groups.length}{p.combo_items.length ? " · 🍱" : ""}{p.suggest.on ? " · 💡" : ""}) {open ? "▲" : "▼"}
      </button>
      <select aria-label={`Sposta ${p.name} in un’altra categoria`} value="" onChange={e => {
        const cid = e.target.value;
        if (cid) void run(() => onRelocate(cid));
      }} className="tap rounded-xl bg-secondary px-4 py-3 text-xl font-bold">
        <option value="">Sposta in…</option>
        {categories.filter(c => c.id !== p.category_id).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <select
        value=""
        onChange={(e) => {
          const cid = e.target.value;
          e.target.value = "";
          if (cid) void run(() => onDuplicate(cid));
        }}
        className="tap rounded-xl bg-secondary px-4 py-3 text-xl font-bold"
        title="Crea una copia completa in fondo alla categoria scelta"
      >
        <option value="">📋 Duplica…</option>
        <option value={p.category_id}>In questa categoria</option>
        {categories.filter((c) => c.id !== p.category_id).map((c) => (
          <option key={c.id} value={c.id}>In «{c.name}»</option>
        ))}
      </select>
      <button type="button" onClick={() => setTrOpen((o) => !o)} aria-expanded={trOpen} className={`tap rounded-xl px-4 py-3 text-xl font-bold ${trOpen ? "bg-accent text-accent-foreground" : "bg-secondary"}`} title="Traduzioni EN, FR, ES, DE, AR">🌍 Traduzioni {trOpen ? "▲" : "▼"}</button>
      <BadgeEditor p={p} onSave={(on, text, blink) => run(() => onBadge(on, text, blink))} />
      <DeleteButton onConfirm={() => void run(onDelete)} />
      {toggleBtn}
      {open && <OptionsEditor p={p} onSave={(i, e) => run(() => onOptions(i, e))} />}
      {open && <ProductRules p={p} />}
      {trOpen && <div className="flex w-full basis-full flex-wrap items-center gap-3">
        <button type="button" disabled={!p.description.trim()} onClick={() => void onRetranslate()} className="tap rounded-xl bg-secondary px-4 py-3 text-xl font-bold disabled:opacity-50" title="Traduce di nuovo la descrizione italiana in tutte le lingue">
          🔄 Ritraduci con IA
        </button>
        <span className="text-lg text-muted-foreground">Le lingue vuote si traducono da sole quando salvi la descrizione italiana.</span>
      </div>}
      {trOpen && <div className="grid w-full basis-full gap-3 md:grid-cols-3">
        {(["EN", "FR", "ES", "DE", "AR"] as const).map((language) => <TranslationField key={language} language={language} value={({ EN: p.description_en, FR: p.description_fr, ES: p.description_es, DE: p.description_de, AR: p.description_ar })[language]} onSave={(text) => run(() => onTranslation(language, text))} />)}
      </div>}
    </li>
  );
}

function OptionsEditor({
  p,
  onSave,
}: {
  p: MenuProduct;
  onSave: (ingredients: string[], extras: { name: string; price: number }[]) => void;
}) {
  const { data: menuAll } = useSuspenseQuery(menuQueryOptions);
  const exSources = menuAll.products.filter((x) => x.id !== p.id && x.extras.length).sort((a, b) => a.name.localeCompare(b.name, "it", { sensitivity: "base" }));
  const [ing, setIng] = useState("");
  const [exName, setExName] = useState("");
  const [exPrice, setExPrice] = useState("");
  const fixed = p.food_tags.includes(FIXED_TAG);
  const removable = removableOf(p);
  const fromDesc = !fixed && !p.ingredients.length && removable.length > 0;
  const addIng = () => {
    const v = ing.trim();
    if (!v || removable.some((g) => g.toLowerCase() === v.toLowerCase())) return;
    onSave([...removable, v], p.extras);
    setIng("");
  };
  const addExtra = () => {
    const n = exName.trim();
    const pr = Number(exPrice.replace(",", "."));
    if (!n || !Number.isFinite(pr) || pr < 0) {
      toast.error("Scrivi nome e prezzo dell'extra");
      return;
    }
    onSave(p.ingredients, [...p.extras.filter((e) => e.name !== n), { name: n, price: Math.round(pr * 100) / 100 }]);
    setExName("");
    setExPrice("");
  };
  const chip = "flex items-center gap-2 rounded-full bg-muted py-2 pl-4 pr-2 text-xl font-bold";
  const x = "tap h-8 w-8 rounded-full bg-secondary text-lg";

  return (
    <div className="grid w-full gap-6 rounded-2xl bg-background/40 p-4 md:grid-cols-2">
      <div>
        <h3 className="mb-1 text-2xl font-bold">Ingredienti che il cliente può togliere</h3>
        {fromDesc && (
          <p className="mb-2 text-base text-muted-foreground">
            Presi in automatico dalla descrizione: tocca ✕ su quelli che il cliente non può togliere (es. il pane).
          </p>
        )}
        <div className="mb-3 flex flex-wrap gap-2">
          {removable.map((g) => (
            <span key={g} className={chip}>
              {g}
              <button
                className={x}
                title="Rimuovi"
                onClick={() => {
                  const next = removable.filter((v) => v !== g);
                  if (!next.length && removableOf({ ingredients: [], description: p.description }).length) {
                    toast.info("Per non far togliere nulla, metti «✂️ Il cliente può togliere ingredienti» su «No, piatto già pronto» qui sotto.");
                  }
                  onSave(next, p.extras);
                }}
              >✕</button>
            </span>
          ))}
          {fixed && <span className="text-lg text-muted-foreground">Disattivato (piatto già pronto)</span>}
          {!fixed && !removable.length && <span className="text-lg text-muted-foreground">Nessuno</span>}
        </div>
        {!fixed && <div className="flex gap-2">
          <input
            value={ing}
            onChange={(e) => setIng(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addIng()}
            list="ing-lib"
            placeholder="es. Cipolla"
            className="min-w-0 flex-1 rounded-xl bg-muted px-4 py-3 text-xl outline-none"
          />
          <button onClick={addIng} className="tap rounded-xl bg-primary px-5 text-xl font-bold text-primary-foreground">+ Aggiungi</button>
        </div>}
      </div>
      <div>
        <h3 className="mb-1 text-2xl font-bold">Extra a pagamento</h3>
        <div className="mb-3 flex flex-wrap gap-2">
          {p.extras.map((e, i) => (
            <EditOption key={e.name} name={e.name} price={e.price} taken={p.extras.map((v) => v.name)}
              onSave={(name, price) => onSave(p.ingredients, p.extras.map((v, j) => (j === i ? { name, price } : v)))}
              onRemove={() => onSave(p.ingredients, p.extras.filter((v) => v.name !== e.name))} />
          ))}
          {!p.extras.length && <span className="text-lg text-muted-foreground">Nessuno</span>}
        </div>
        <div className="flex gap-2">
          <input
            value={exName}
            list="ing-lib"
            onChange={(e) => {
              setExName(e.target.value);
              const opt = document.querySelector<HTMLOptionElement>(`#ing-lib option[value="${CSS.escape(e.target.value)}"]`);
              if (opt?.dataset["price"] && !exPrice) setExPrice(opt.dataset["price"]);
            }}
            placeholder="es. Bacon"
            className="min-w-0 flex-1 rounded-xl bg-muted px-4 py-3 text-xl outline-none"
          />
          <input
            value={exPrice}
            inputMode="decimal"
            onChange={(e) => setExPrice(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addExtra()}
            placeholder="€ 1,00"
            className="w-24 rounded-xl bg-muted px-3 py-3 text-center text-xl outline-none"
          />
          <button onClick={addExtra} className="tap rounded-xl bg-primary px-5 text-xl font-bold text-primary-foreground">+ Aggiungi</button>
        </div>
        {exSources.length > 0 && (
          <select value="" onChange={(e) => {
            const src = exSources.find((x) => x.id === e.target.value);
            if (!src) return;
            const fresh = src.extras.filter((x) => !p.extras.some((v) => v.name === x.name));
            if (!fresh.length) { toast.error("Questi extra ci sono già"); return; }
            onSave(p.ingredients, [...p.extras, ...fresh.map((x) => ({ name: x.name, price: x.price }))]);
            toast.success(`Copiati ${fresh.length} extra da «${src.name}»`);
          }} className="mt-2 w-full rounded-xl bg-muted px-4 py-3 text-xl outline-none">
            <option value="">📥 Copia gli extra da un altro piatto…</option>
            {exSources.map((x) => <option key={x.id} value={x.id}>{x.name} ({x.extras.map((v) => v.name).join(", ").slice(0, 60)})</option>)}
          </select>
        )}
      </div>
    </div>
  );
}

function TranslationField({ language, value, onSave }: { language: "EN" | "FR" | "ES" | "DE" | "AR"; value: string; onSave: (text: string) => Promise<unknown> }) {
  const [text, setText] = useState(value);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const latest = useRef({ text: value, saved: value, onSave });
  latest.current.onSave = onSave;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flush = async () => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    const t = latest.current.text.trim();
    if (t === latest.current.saved) return;
    latest.current.saved = t;
    setBusy(true); setError(""); setSaved(false);
    try { await latest.current.onSave(t); setSaved(true); }
    catch { latest.current.saved = ""; setError("Salvataggio non riuscito: riprova"); }
    finally { setBusy(false); }
  };
  useEffect(() => () => { void flush(); }, []);
  useEffect(() => {
    if (latest.current.text.trim() === latest.current.saved && value !== latest.current.saved) {
      latest.current.text = value; latest.current.saved = value; setText(value);
    }
  }, [value]);
  return <label className="grid gap-2 text-xl">
    <span>Descrizione {language} {busy ? "— Salvataggio…" : saved ? "— ✓ Salvata" : ""}</span>
    <textarea aria-label={`Descrizione ${language}`} dir={language === "AR" ? "rtl" : "auto"} rows={3} maxLength={300} value={text} onChange={(event) => {
      setText(event.target.value); setSaved(false);
      latest.current.text = event.target.value;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => { void flush(); }, 1200);
    }} onBlur={() => { void flush(); }} className="w-full rounded-lg bg-muted px-4 py-3" />
    {error && <span role="alert" className="text-destructive">{error}</span>}
  </label>;
}

const BADGE_IDEAS = ["Novità", "Vegano", "Piccante 🌶️", "Vegetariano", "Senza glutine", "Top"];

function BadgeEditor({ p, onSave }: { p: MenuProduct; onSave: (on: boolean, text: string, blink: boolean) => void }) {
  const [text, setText] = useState(p.badge_text);
  useEffect(() => setText(p.badge_text), [p.badge_text]);
  const save = (on: boolean, t: string, blink: boolean) => {
    if (on && !t.trim()) { toast.error("Scrivi prima il testo del fumetto"); return; }
    onSave(on, t.trim(), blink);
  };
  return (
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3 rounded-xl bg-muted/50 p-3">
      <span className="text-xl font-bold">💬 Fumetto</span>
      <button
        role="switch"
        aria-checked={p.badge_on}
        onClick={() => save(!p.badge_on, text, p.badge_blink)}
        className={`tap rounded-xl px-4 py-2 text-lg font-bold ${p.badge_on ? "bg-destructive text-destructive-foreground" : "bg-secondary"}`}
      >
        {p.badge_on ? "Acceso" : "Spento"}
      </button>
      <input
        value={text}
        maxLength={24}
        list="badge-ideas"
        onChange={(e) => setText(e.target.value)}
        onBlur={() => text.trim() !== p.badge_text && save(p.badge_on && !!text.trim(), text, p.badge_blink)}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        placeholder="Es. Novità, Vegano, Piccante"
        className="min-w-[12rem] flex-1 rounded-xl bg-muted px-4 py-2 text-xl outline-none"
      />
      <datalist id="badge-ideas">{BADGE_IDEAS.map((b) => <option key={b} value={b} />)}</datalist>
      <button
        role="switch"
        aria-checked={p.badge_blink}
        onClick={() => save(p.badge_on, text, !p.badge_blink)}
        className={`tap rounded-xl px-4 py-2 text-lg font-bold ${p.badge_blink ? "bg-accent text-accent-foreground" : "bg-secondary"}`}
      >
        {p.badge_blink ? "✨ Lampeggia" : "Fisso"}
      </button>
      {text.trim() && (
        <span className={`-rotate-6 rounded-2xl rounded-br-none bg-destructive px-3 py-1 font-display text-2xl uppercase text-destructive-foreground ${p.badge_blink ? "animate-badge" : ""}`}>{text}</span>
      )}
    </div>
  );
}

function TranslateMenuButton({ hasManual, onDone }: { hasManual: boolean; onDone: () => unknown }) {
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const go = async (overwrite: boolean) => {
    setAsk(false); setBusy(true);
    const id = toast.loading("Traduco tutto il menu… può richiedere qualche minuto");
    try {
      const r = await translateDescriptions({ data: { overwrite } });
      await onDone();
      toast.success(`Tradotti ${r.done} piatti${r.failed ? ` · ${r.failed} non riusciti, riprova` : ""}`, { id });
    } catch { toast.error("Traduzione non riuscita, riprova", { id }); }
    finally { setBusy(false); }
  };
  return <div className="grid gap-2">
    <StaffChip disabled={busy} onClick={() => (hasManual ? setAsk(true) : void go(false))} className="disabled:opacity-50">
      {busy ? "⏳ Traduzione in corso…" : "🌍 Traduci menu con IA"}
    </StaffChip>
    {ask && <div role="alertdialog" className="grid gap-2 rounded-xl border border-border bg-card p-3 text-base">
      <span className="font-bold">⚠️ Alcuni piatti hanno già descrizioni nelle altre lingue. Cosa faccio?</span>
      <StaffChip tone="primary" onClick={() => void go(false)}>Traduci solo le lingue vuote</StaffChip>
      <StaffChip tone="destructive" onClick={() => void go(true)}>Sostituisci tutto</StaffChip>
      <StaffChip onClick={() => setAsk(false)}>Annulla</StaffChip>
    </div>}
  </div>;
}

// «Crea il tuo» staccato dai piatti con la stessa linea usata tra un piatto e l'altro.
function CategoryCustomBlock({ divider, children }: { divider: ReturnType<typeof useDivider>; children: ReactNode }) {
  return <div className="mb-4">{children}<DividerView divider={divider} /></div>;
}
