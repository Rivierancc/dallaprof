import { useEffect, useMemo, useRef, useState } from "react";
import { uploadSaverPhoto } from "@/lib/menu.functions";
import {
  makeNewSaverAnnouncement,
  SAVER_ANNOUNCEMENT_FREQUENCIES,
  SAVER_ANNOUNCEMENT_MAX,
  SAVER_ANNOUNCEMENT_TEXT_MAX,
  SAVER_ANNOUNCEMENT_TITLE_MAX,
  saverAnnouncementIsShowable,
  type SaverAnnouncement,
  type SaverAnnouncementEvery,
} from "@/lib/screensaver";
import { Button } from "@/components/ui/button";

type Draft = {
  announcements: SaverAnnouncement[];
  every: SaverAnnouncementEvery;
};

function sameDraft(a: Draft, b: Draft): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Editor degli annunci generali della pagina Vetrina.
 * Le modifiche restano in bozza finché Franco non preme «Salva pubblicità»:
 * niente salvataggi a ogni tasto e niente corse con le altre impostazioni.
 */
export function ScreensaverAnnouncements({
  announcements,
  every,
  photoUrls,
  onSave,
  onMsg,
}: {
  announcements: SaverAnnouncement[];
  every: SaverAnnouncementEvery;
  photoUrls: Record<string, string>;
  onSave: (next: SaverAnnouncement[], every: SaverAnnouncementEvery) => Promise<boolean>;
  onMsg: (msg: string) => void;
}) {
  const saved = useMemo<Draft>(() => ({ announcements, every }), [announcements, every]);
  const [draft, setDraft] = useState<Draft>(saved);
  const [baseline, setBaseline] = useState<Draft>(saved);
  const [saving, setSaving] = useState(false);
  const [uploadingId, setUploadingId] = useState("");
  const [localPreviews, setLocalPreviews] = useState<Record<string, string>>({});
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const baselineRef = useRef(baseline);
  baselineRef.current = baseline;

  // Se le impostazioni cambiano da un'altra postazione e qui non ci sono
  // modifiche in bozza, allinea l'editor; una bozza in corso non si tocca.
  useEffect(() => {
    if (sameDraft(draftRef.current, baselineRef.current) && !sameDraft(saved, baselineRef.current)) {
      setDraft(saved);
      setBaseline(saved);
    }
  }, [saved]);

  const dirty = !sameDraft(draft, baseline);
  const activeCount = draft.announcements.filter(saverAnnouncementIsShowable).length;

  const update = (id: string, patch: Partial<SaverAnnouncement>) => {
    setDraft((current) => ({
      ...current,
      announcements: current.announcements.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  };

  const add = () => {
    if (draft.announcements.length >= SAVER_ANNOUNCEMENT_MAX) {
      onMsg(`Puoi preparare al massimo ${SAVER_ANNOUNCEMENT_MAX} annunci.`);
      return;
    }
    setDraft((current) => ({ ...current, announcements: [...current.announcements, makeNewSaverAnnouncement()] }));
  };

  const move = (index: number, direction: -1 | 1) => {
    setDraft((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.announcements.length) return current;
      const next = [...current.announcements];
      const moving = next[index]!;
      next[index] = next[target]!;
      next[target] = moving;
      return { ...current, announcements: next };
    });
  };

  const remove = (item: SaverAnnouncement) => {
    const label = item.title.trim() || "questo annuncio";
    if (!window.confirm(`Eliminare definitivamente «${label}»? Per nasconderlo senza cancellarlo usa Disattiva.`)) return;
    setDraft((current) => ({
      ...current,
      announcements: current.announcements.filter((x) => x.id !== item.id),
    }));
  };

  const toggle = (item: SaverAnnouncement) => {
    if (!item.enabled && !item.title.trim() && !item.text.trim()) {
      onMsg("Scrivi almeno il titolo o il testo prima di attivare l'annuncio.");
      return;
    }
    update(item.id, { enabled: !item.enabled });
  };

  const uploadPhoto = async (item: SaverAnnouncement, file: File | undefined) => {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      onMsg("Usa una foto JPG, PNG o WebP.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      onMsg("La foto è troppo grande (massimo 10 MB).");
      return;
    }
    setUploadingId(item.id);
    onMsg("Carico la foto dell'annuncio…");
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Lettura foto non riuscita"));
        reader.readAsDataURL(file);
      });
      const { path } = await uploadSaverPhoto({ data: { file: dataUrl } });
      setLocalPreviews((current) => ({ ...current, [path]: dataUrl }));
      update(item.id, { photo: path });
      onMsg("Foto caricata: premi «Salva pubblicità» per usarla in Vetrina.");
    } catch (e) {
      onMsg(e instanceof Error ? e.message : "Caricamento foto non riuscito");
    } finally {
      setUploadingId("");
    }
  };

  const save = async () => {
    const invalid = draft.announcements.find(
      (item) => item.enabled && !item.title.trim() && !item.text.trim(),
    );
    if (invalid) {
      onMsg("Un annuncio attivo deve avere almeno il titolo o il testo: completalo oppure disattivalo.");
      return;
    }
    const clean: Draft = {
      every: draft.every,
      announcements: draft.announcements.map((item) => ({
        ...item,
        title: item.title.trim().slice(0, SAVER_ANNOUNCEMENT_TITLE_MAX),
        text: item.text.trim().slice(0, SAVER_ANNOUNCEMENT_TEXT_MAX),
      })),
    };
    setSaving(true);
    try {
      const ok = await onSave(clean.announcements, clean.every);
      if (ok) {
        setDraft(clean);
        setBaseline(clean);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 rounded-2xl border-2 border-border p-4">
      <div>
        <h4 className="font-display text-2xl text-accent">📣 Pubblicità in Vetrina</h4>
        <p className="mt-1 text-lg text-muted-foreground">
          Annunci con foto, titolo e testo per la sola pagina Vetrina. Si mescolano alle foto e ai piatti del menu
          in qualunque fascia (Pranzo, Merenda e così via), senza doverli duplicare. Non compaiono nel salvaschermo
          del totem.
        </p>
      </div>

      <div>
        <p className="mb-2 text-lg font-medium">Ogni quante slide del menu mostrare un annuncio?</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Frequenza annunci in Vetrina">
          {SAVER_ANNOUNCEMENT_FREQUENCIES.map((value) => (
            <Button
              key={value}
              type="button"
              variant={draft.every === value ? "default" : "secondary"}
              aria-pressed={draft.every === value}
              onClick={() => setDraft((current) => ({ ...current, every: value }))}
            >
              Ogni {value} {value === 1 ? "slide" : "slide"}
            </Button>
          ))}
        </div>
        <p className="mt-2 text-base text-muted-foreground">
          Esempio con «Ogni 2 slide»: piatto, piatto, annuncio, piatto, piatto, annuncio successivo.
        </p>
      </div>

      {draft.announcements.length === 0 ? (
        <p className="rounded-xl border border-border p-3 text-lg text-muted-foreground">
          Nessun annuncio preparato. Aggiungine uno con foto, titolo e testo: finché non salvi, la Vetrina resta
          esattamente come ora.
        </p>
      ) : (
        <div className="space-y-4">
          {draft.announcements.map((item, index) => {
            const preview = item.photo ? localPreviews[item.photo] || photoUrls[item.photo] : "";
            return (
              <section key={item.id} className="space-y-3 rounded-2xl border border-border bg-card/60 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h5 className="font-display text-xl">
                    Annuncio {index + 1}
                    {item.title.trim() ? ` · ${item.title.trim()}` : ""}
                  </h5>
                  <span
                    className={`rounded-full px-3 py-1 text-sm font-medium ${
                      saverAnnouncementIsShowable(item)
                        ? "bg-primary text-primary-foreground"
                        : "bg-secondary text-secondary-foreground"
                    }`}
                  >
                    {saverAnnouncementIsShowable(item) ? "Attivo in Vetrina" : "Non mostrato"}
                  </span>
                </div>

                <div className="grid gap-4 md:grid-cols-[14rem_1fr]">
                  <div className="space-y-2">
                    {preview ? (
                      <img
                        src={preview}
                        alt={item.title.trim() || "Foto annuncio Vetrina"}
                        loading="lazy"
                        className="aspect-video w-full rounded-xl object-cover md:aspect-[4/3]"
                      />
                    ) : (
                      <div className="grid aspect-video w-full place-items-center rounded-xl border border-dashed border-border p-4 text-center text-muted-foreground md:aspect-[4/3]">
                        Nessuna foto
                        <br />
                        (annuncio solo testo)
                      </div>
                    )}
                    <label className="block text-base font-medium">
                      {item.photo ? "Sostituisci foto" : "Carica foto"}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={uploadingId === item.id}
                        className="mt-1 block w-full text-base"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          void uploadPhoto(item, file).finally(() => {
                            e.target.value = "";
                          });
                        }}
                      />
                    </label>
                    <p className="text-sm text-muted-foreground">
                      Consigliata orizzontale 1920×1080, JPG/PNG/WebP, massimo 10 MB.
                    </p>
                    {item.photo && (
                      <Button type="button" variant="destructive" size="sm" onClick={() => update(item.id, { photo: "" })}>
                        ✕ Togli foto
                      </Button>
                    )}
                  </div>

                  <div className="space-y-3">
                    <label className="block text-lg font-medium">
                      Titolo
                      <input
                        type="text"
                        value={item.title}
                        maxLength={SAVER_ANNOUNCEMENT_TITLE_MAX}
                        placeholder="Es. Sabato sera: musica dal vivo"
                        onChange={(e) => update(item.id, { title: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-lg"
                      />
                      <span className="mt-1 block text-sm font-normal text-muted-foreground">
                        {item.title.length}/{SAVER_ANNOUNCEMENT_TITLE_MAX} caratteri
                      </span>
                    </label>
                    <label className="block text-lg font-medium">
                      Testo
                      <textarea
                        value={item.text}
                        maxLength={SAVER_ANNOUNCEMENT_TEXT_MAX}
                        rows={4}
                        placeholder="Es. Dalle 20:30 aperitivo e piatti speciali. Prenota al banco."
                        onChange={(e) => update(item.id, { text: e.target.value })}
                        className="mt-1 w-full resize-y rounded-xl border border-border bg-background px-3 py-2 text-lg"
                      />
                      <span className="mt-1 block text-sm font-normal text-muted-foreground">
                        {item.text.length}/{SAVER_ANNOUNCEMENT_TEXT_MAX} caratteri
                      </span>
                    </label>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant={item.enabled ? "secondary" : "default"} onClick={() => toggle(item)}>
                    {item.enabled ? "⏸️ Disattiva" : "▶️ Attiva"}
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={index === 0}
                    aria-label={`Sposta su annuncio ${index + 1}`}
                    onClick={() => move(index, -1)}
                  >
                    ↑ Su
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={index === draft.announcements.length - 1}
                    aria-label={`Sposta giù annuncio ${index + 1}`}
                    onClick={() => move(index, 1)}
                  >
                    ↓ Giù
                  </Button>
                  <Button type="button" variant="destructive" onClick={() => remove(item)}>
                    🗑️ Elimina
                  </Button>
                </div>
              </section>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 border-t border-border/60 pt-4">
        <Button type="button" variant="secondary" onClick={add} disabled={draft.announcements.length >= SAVER_ANNOUNCEMENT_MAX}>
          + Nuovo annuncio
        </Button>
        <Button type="button" onClick={() => void save()} disabled={!dirty || saving || uploadingId !== ""}>
          {saving ? "Salvo…" : "💾 Salva pubblicità"}
        </Button>
        <p className="text-base text-muted-foreground" role="status">
          {dirty
            ? "Modifiche non ancora salvate."
            : activeCount
              ? `${activeCount} ${activeCount === 1 ? "annuncio attivo" : "annunci attivi"} in Vetrina.`
              : "Nessun annuncio attivo: la Vetrina mostra solo menu e foto esistenti."}
        </p>
      </div>
    </div>
  );
}
