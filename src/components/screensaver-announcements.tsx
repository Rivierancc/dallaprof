import { useEffect, useMemo, useRef, useState } from "react";
import { uploadSaverPhoto } from "@/lib/menu.functions";
import {
  announcementRichPlainLength,
  announcementRichTextFromEditor,
  announcementRichTextToHtml,
} from "@/lib/announcement-rich-text";
import {
  cleanSaverAnnouncements,
  makeNewSaverAnnouncement,
  SAVER_ANNOUNCEMENT_FREQUENCIES,
  SAVER_ANNOUNCEMENT_MAX,
  SAVER_ANNOUNCEMENT_TEXT_MAX,
  SAVER_ANNOUNCEMENT_TITLE_MAX,
  saverAnnouncementIsShowable,
  type SaverAnnouncement,
  type SaverAnnouncementAlign,
  type SaverAnnouncementBackground,
  type SaverAnnouncementEvery,
  type SaverAnnouncementLayout,
  type SaverAnnouncementRichText,
  type SaverAnnouncementSpacing,
} from "@/lib/screensaver";
import { AnnouncementSlide, type AnnouncementOrientation } from "@/components/announcement-slide";
import { Button } from "@/components/ui/button";

type Draft = {
  announcements: SaverAnnouncement[];
  every: SaverAnnouncementEvery;
};

type RichField = "titleRich" | "textRich";

const COLOR_PRESETS = [
  "#ffffff", "#111111", "#facc15", "#f59e0b", "#ef4444", "#ec4899",
  "#a855f7", "#3b82f6", "#22c55e", "#14b8a6", "#173f35", "#7c2d12",
];

function sameDraft(a: Draft, b: Draft): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function ColorField({
  label,
  value,
  fallback,
  allowEmpty = false,
  emptyLabel = "Automatico",
  onChange,
  onBeforePick,
}: {
  label: string;
  value: string;
  fallback: string;
  allowEmpty?: boolean;
  emptyLabel?: string;
  onChange: (color: string) => void;
  onBeforePick?: () => void;
}) {
  return (
    <div className="space-y-2">
      <p className="text-base font-medium">{label}</p>
      <div className="flex flex-wrap items-center gap-1.5">
        {COLOR_PRESETS.map((color) => (
          <button
            key={color}
            type="button"
            aria-label={`${label}: ${color}`}
            title={color}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onChange(color)}
            className={`h-8 w-8 rounded-full border-2 ${value.toLowerCase() === color ? "border-foreground" : "border-border"}`}
            style={{ backgroundColor: color }}
          />
        ))}
        <label className="ml-1 inline-flex items-center gap-2 text-sm font-medium">
          Altro
          <input
            type="color"
            aria-label={`${label} personalizzato`}
            value={/^#[0-9a-f]{6}$/i.test(value) ? value : fallback}
            onMouseDown={onBeforePick}
            onFocus={onBeforePick}
            onChange={(e) => onChange(e.target.value)}
            className="h-9 w-12 cursor-pointer rounded border bg-transparent p-0.5"
          />
        </label>
        {allowEmpty && (
          <Button type="button" size="sm" variant="secondary" onMouseDown={(e) => e.preventDefault()} onClick={() => onChange("")}>
            {emptyLabel}
          </Button>
        )}
      </div>
    </div>
  );
}

function RichEditor({
  label,
  value,
  max,
  allowLists,
  placeholder,
  onChange,
  onFocus,
  onCaptureSelection,
  onTooLong,
  register,
}: {
  label: string;
  value: SaverAnnouncementRichText;
  max: number;
  allowLists: boolean;
  placeholder: string;
  onChange: (rich: SaverAnnouncementRichText) => void;
  onFocus: () => void;
  onCaptureSelection: () => void;
  onTooLong: () => void;
  register: (el: HTMLDivElement | null) => void;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const lastValidHtml = useRef("");
  const [initialHtml] = useState(() => announcementRichTextToHtml(value)); // solo montaggio: poi comanda il DOM
  const registerRef = useRef(register);
  registerRef.current = register;

  useEffect(() => {
    if (ref.current && ref.current.innerHTML !== initialHtml) {
      ref.current.innerHTML = initialHtml;
      lastValidHtml.current = initialHtml;
    }
    registerRef.current(ref.current);
    return () => registerRef.current(null);
  }, [initialHtml]);

  const read = () => {
    const el = ref.current;
    if (!el) return;
    const rich = announcementRichTextFromEditor(el, value, max + 1, allowLists);
    if (announcementRichPlainLength(rich) > max) {
      el.innerHTML = lastValidHtml.current;
      onTooLong();
      return;
    }
    lastValidHtml.current = el.innerHTML;
    onChange(rich);
  };

  return (
    <div>
      <p className="mb-1 text-lg font-medium">{label}</p>
      <div
        ref={ref}
        role="textbox"
        aria-label={label}
        aria-multiline={allowLists}
        contentEditable
        suppressContentEditableWarning
        data-placeholder={placeholder}
        onFocus={() => {
          onFocus();
          onCaptureSelection();
        }}
        onMouseUp={onCaptureSelection}
        onKeyUp={onCaptureSelection}
        onInput={read}
        onPaste={(e) => {
          e.preventDefault();
          const text = e.clipboardData.getData("text/plain");
          document.execCommand("insertText", false, allowLists ? text : text.replace(/\s*\n+\s*/g, " "));
        }}
        onKeyDown={(e) => {
          if (!allowLists && e.key === "Enter") e.preventDefault();
        }}
        className="min-h-14 w-full rounded-xl border border-border bg-background px-3 py-2 text-lg leading-snug outline-none focus:ring-2 focus:ring-ring [&_li]:ml-6 [&_ol]:list-decimal [&_ul]:list-disc empty:before:text-muted-foreground empty:before:content-[attr(data-placeholder)]"
        style={{ textAlign: value.align }}
      />
      <span className="mt-1 block text-sm text-muted-foreground">
        {announcementRichPlainLength(value)}/{max} caratteri · seleziona parole o frasi per formattarle
      </span>
    </div>
  );
}

function AnnouncementCard({
  item,
  index,
  total,
  photoUrls,
  localPreviews,
  uploading,
  onUpdate,
  onUpload,
  onToggle,
  onMove,
  onRemove,
  onMsg,
}: {
  item: SaverAnnouncement;
  index: number;
  total: number;
  photoUrls: Record<string, string>;
  localPreviews: Record<string, string>;
  uploading: boolean;
  onUpdate: (patch: Partial<SaverAnnouncement>) => void;
  onUpload: (kind: "photo" | "background", file: File | undefined) => void;
  onToggle: () => void;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
  onMsg: (msg: string) => void;
}) {
  const [activeField, setActiveField] = useState<RichField>("titleRich");
  const [orientation, setOrientation] = useState<AnnouncementOrientation>("landscape");
  const editors = useRef<Partial<Record<RichField, HTMLDivElement | null>>>({});
  const savedRange = useRef<Range | null>(null);
  const activeRich = item[activeField];
  const photoUrl = item.photo ? localPreviews[item.photo] || photoUrls[item.photo] || "" : "";
  const backgroundPhotoUrl = item.background.photo
    ? localPreviews[item.background.photo] || photoUrls[item.background.photo] || ""
    : "";

  const captureSelection = (field: RichField = activeField) => {
    const selection = window.getSelection();
    const editor = editors.current[field];
    if (selection?.rangeCount && editor?.contains(selection.anchorNode)) {
      savedRange.current = selection.getRangeAt(0).cloneRange();
    }
  };

  const restoreSelection = () => {
    const editor = editors.current[activeField];
    if (!editor) return null;
    editor.focus();
    const selection = window.getSelection();
    if (selection && savedRange.current && editor.contains(savedRange.current.startContainer)) {
      selection.removeAllRanges();
      selection.addRange(savedRange.current);
    }
    return editor;
  };

  const readActiveEditor = (editor: HTMLDivElement) => {
    const max = activeField === "titleRich" ? SAVER_ANNOUNCEMENT_TITLE_MAX : SAVER_ANNOUNCEMENT_TEXT_MAX;
    const rich = announcementRichTextFromEditor(editor, activeRich, max, activeField === "textRich");
    onUpdate({ [activeField]: rich } as Partial<SaverAnnouncement>);
    captureSelection();
  };

  const command = (name: string, value?: string) => {
    const editor = restoreSelection();
    if (!editor) return;
    document.execCommand(name, false, value);
    readActiveEditor(editor);
  };

  const wrapSelectionStyle = (style: string, clearProperty?: "color" | "background-color") => {
    const editor = restoreSelection();
    const selection = window.getSelection();
    if (!editor || !selection?.rangeCount || selection.isCollapsed) {
      onMsg("Seleziona prima le parole da formattare.");
      return;
    }
    const range = selection.getRangeAt(0);
    const span = document.createElement("span");
    span.setAttribute("style", style);
    try {
      span.appendChild(range.extractContents());
      if (clearProperty) {
        span.querySelectorAll<HTMLElement>("*").forEach((el) => el.style.removeProperty(clearProperty));
      }
      range.insertNode(span);
      selection.removeAllRanges();
      const next = document.createRange();
      next.selectNodeContents(span);
      selection.addRange(next);
      savedRange.current = next.cloneRange();
    } catch {
      onMsg("Non sono riuscito a formattare quella selezione: prova con una frase intera.");
      return;
    }
    readActiveEditor(editor);
  };

  const clearFormatting = () => {
    const editor = restoreSelection();
    const selection = window.getSelection();
    if (!editor) return;
    if (!selection?.rangeCount || selection.isCollapsed) {
      const plain = announcementRichTextFromEditor(editor, activeRich, 1000, activeField === "textRich");
      const text = plain.blocks.map((b) => b.runs.map((r) => r.text).join("")).join("\n");
      editor.textContent = text;
    } else {
      const text = selection.toString();
      document.execCommand("insertText", false, text);
    }
    readActiveEditor(editor);
  };

  const setRichOption = (patch: Partial<SaverAnnouncementRichText>) => {
    onUpdate({ [activeField]: { ...activeRich, ...patch } } as Partial<SaverAnnouncement>);
  };

  const setBackground = (patch: Partial<SaverAnnouncementBackground>) => {
    onUpdate({ background: { ...item.background, ...patch } });
  };

  const toolbarButton = (
    label: string,
    action: () => void,
    options: { title?: string; disabled?: boolean; pressed?: boolean } = {},
  ) => (
    <Button
      key={options.title ?? label}
      type="button"
      size="sm"
      variant={options.pressed ? "default" : "secondary"}
      title={options.title ?? label}
      aria-label={options.title ?? label}
      aria-pressed={options.pressed}
      disabled={options.disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={action}
    >
      {label}
    </Button>
  );

  const layouts: { id: SaverAnnouncementLayout; label: string }[] = [
    { id: "photo-left", label: "Foto sinistra" },
    { id: "photo-right", label: "Foto destra" },
    { id: "photo-top", label: "Foto sopra" },
    { id: "fullscreen", label: "Tutto schermo" },
    { id: "text-only", label: "Solo testo" },
  ];

  return (
    <section className="space-y-4 rounded-2xl border border-border bg-card/60 p-4">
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

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-base font-medium">Anteprima dal vivo</p>
          <div className="flex gap-2" role="group" aria-label="Orientamento anteprima annuncio">
            <Button
              type="button"
              size="sm"
              variant={orientation === "landscape" ? "default" : "secondary"}
              aria-pressed={orientation === "landscape"}
              onClick={() => setOrientation("landscape")}
            >
              Orizzontale
            </Button>
            <Button
              type="button"
              size="sm"
              variant={orientation === "portrait" ? "default" : "secondary"}
              aria-pressed={orientation === "portrait"}
              onClick={() => setOrientation("portrait")}
            >
              Verticale
            </Button>
          </div>
        </div>
        <div
          className={`mx-auto w-full overflow-hidden rounded-xl border border-border bg-black ${
            orientation === "landscape" ? "aspect-video" : "aspect-[9/16] max-w-sm"
          }`}
        >
          <AnnouncementSlide
            announcement={item}
            photoUrl={photoUrl}
            backgroundPhotoUrl={backgroundPhotoUrl}
            orientation={orientation}
            showQrPlaceholder
          />
        </div>
        <p className="text-sm text-muted-foreground">
          Il riquadro tratteggiato indica dove resta il QR del menu: il testo dell’annuncio non deve finirci sotto.
        </p>
      </div>

      <details open className="rounded-xl border border-border p-3">
        <summary className="cursor-pointer text-lg font-semibold">✏️ Testo e formattazione</summary>
        <div className="mt-3 space-y-4">
          <div className="space-y-3 rounded-xl bg-secondary/50 p-3" aria-label="Barra formattazione testo annuncio">
            <p className="text-base font-medium">
              Formatti: {activeField === "titleRich" ? "Titolo" : "Testo"} · seleziona le parole, poi tocca un comando
            </p>
            <div className="flex flex-wrap gap-1.5">
              {toolbarButton("B", () => command("bold"), { title: "Grassetto" })}
              {toolbarButton("I", () => command("italic"), { title: "Corsivo" })}
              {toolbarButton("U", () => command("underline"), { title: "Sottolineato" })}
              {toolbarButton("AA", () => wrapSelectionStyle("text-transform:uppercase"), { title: "Tutto maiuscolo" })}
              {toolbarButton("• Elenco", () => command("insertUnorderedList"), {
                title: "Elenco puntato (solo Testo)",
                disabled: activeField !== "textRich",
              })}
              {toolbarButton("1. Elenco", () => command("insertOrderedList"), {
                title: "Elenco numerato (solo Testo)",
                disabled: activeField !== "textRich",
              })}
              {toolbarButton("Pulisci", clearFormatting, { title: "Togli formattazione" })}
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Allineamento testo">
              {(["left", "center", "right"] as SaverAnnouncementAlign[]).map((align) =>
                toolbarButton(
                  align === "left" ? "⬅ Sinistra" : align === "center" ? "↔ Centro" : "➡ Destra",
                  () => setRichOption({ align }),
                  { pressed: activeRich.align === align },
                ),
              )}
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <label className="text-base font-medium">
                Carattere selezione
                <select
                  aria-label="Carattere selezione"
                  defaultValue=""
                  onMouseDown={() => captureSelection()}
                  onFocus={() => captureSelection()}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value) command("fontName", value);
                    e.target.value = "";
                  }}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-base"
                >
                  <option value="">Scegli carattere…</option>
                  <option value='"Bebas Neue", sans-serif'>Display / Bebas</option>
                  <option value='"Barlow", sans-serif'>Sans / Barlow</option>
                  <option value='Georgia, serif'>Serif / Georgia</option>
                  <option value='"Arial Rounded MT Bold", sans-serif'>Arrotondato</option>
                  <option value='ui-monospace, monospace'>Monospace</option>
                </select>
              </label>
              <label className="text-base font-medium">
                Dimensione selezione
                <select
                  aria-label="Dimensione selezione"
                  defaultValue=""
                  onMouseDown={() => captureSelection()}
                  onFocus={() => captureSelection()}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value) wrapSelectionStyle(`font-size:${value}`);
                    e.target.value = "";
                  }}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-base"
                >
                  <option value="">Scegli dimensione…</option>
                  <option value="0.78em">Piccolo</option>
                  <option value="1em">Normale</option>
                  <option value="1.28em">Grande</option>
                  <option value="1.55em">Molto grande</option>
                </select>
              </label>
              <label className="text-base font-medium">
                Interlinea campo
                <select
                  aria-label="Interlinea campo"
                  value={activeRich.lineHeight}
                  onChange={(e) => setRichOption({ lineHeight: e.target.value as SaverAnnouncementSpacing })}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-base"
                >
                  <option value="tight">Compatta</option>
                  <option value="normal">Normale</option>
                  <option value="wide">Ampia</option>
                </select>
              </label>
              <label className="text-base font-medium">
                Spaziatura lettere campo
                <select
                  aria-label="Spaziatura lettere campo"
                  value={activeRich.letterSpacing}
                  onChange={(e) => setRichOption({ letterSpacing: e.target.value as SaverAnnouncementSpacing })}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-base"
                >
                  <option value="tight">Stretta</option>
                  <option value="normal">Normale</option>
                  <option value="wide">Larga</option>
                </select>
              </label>
            </div>
            <ColorField
              label="Colore testo selezione"
              value=""
              fallback="#ffffff"
              allowEmpty
              emptyLabel="Tema"
              onBeforePick={captureSelection}
              onChange={(color) => {
                if (color) command("foreColor", color);
                else wrapSelectionStyle("color:inherit", "color");
              }}
            />
            <ColorField
              label="Evidenziatore selezione"
              value=""
              fallback="#facc15"
              allowEmpty
              emptyLabel="Togli evidenziatore"
              onBeforePick={captureSelection}
              onChange={(color) => command("hiliteColor", color || "transparent")}
            />
          </div>

          <RichEditor
            key={`${item.id}-title`}
            label="Titolo"
            value={item.titleRich}
            max={SAVER_ANNOUNCEMENT_TITLE_MAX}
            allowLists={false}
            placeholder="Es. Sabato sera: musica dal vivo"
            onChange={(rich) => onUpdate({ titleRich: rich })}
            onFocus={() => setActiveField("titleRich")}
            onCaptureSelection={() => {
              setActiveField("titleRich");
              captureSelection("titleRich");
            }}
            onTooLong={() => onMsg(`Il titolo può contenere al massimo ${SAVER_ANNOUNCEMENT_TITLE_MAX} caratteri.`)}
            register={(el) => {
              editors.current.titleRich = el;
            }}
          />
          <RichEditor
            key={`${item.id}-text`}
            label="Testo"
            value={item.textRich}
            max={SAVER_ANNOUNCEMENT_TEXT_MAX}
            allowLists
            placeholder="Es. Dalle 20:30 aperitivo e piatti speciali. Prenota al banco."
            onChange={(rich) => onUpdate({ textRich: rich })}
            onFocus={() => setActiveField("textRich")}
            onCaptureSelection={() => {
              setActiveField("textRich");
              captureSelection("textRich");
            }}
            onTooLong={() => onMsg(`Il testo può contenere al massimo ${SAVER_ANNOUNCEMENT_TEXT_MAX} caratteri.`)}
            register={(el) => {
              editors.current.textRich = el;
            }}
          />
        </div>
      </details>

      <details className="rounded-xl border border-border p-3">
        <summary className="cursor-pointer text-lg font-semibold">🖼️ Foto principale e layout</summary>
        <div className="mt-3 space-y-4">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Layout annuncio">
            {layouts.map((layout) => (
              <Button
                key={layout.id}
                type="button"
                size="sm"
                variant={item.layout === layout.id ? "default" : "secondary"}
                aria-pressed={item.layout === layout.id}
                onClick={() => onUpdate({ layout: layout.id })}
              >
                {layout.label}
              </Button>
            ))}
          </div>
          {photoUrl ? (
            <img
              src={photoUrl}
              alt={item.title.trim() || "Foto annuncio Vetrina"}
              loading="lazy"
              className="aspect-video w-full max-w-md rounded-xl object-cover"
            />
          ) : (
            <div className="grid aspect-video w-full max-w-md place-items-center rounded-xl border border-dashed border-border p-4 text-center text-muted-foreground">
              Nessuna foto principale
            </div>
          )}
          <label className="block text-base font-medium">
            {item.photo ? "Sostituisci foto principale" : "Carica foto principale"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={uploading}
              className="mt-1 block w-full text-base"
              onChange={(e) => {
                const file = e.target.files?.[0];
                onUpload("photo", file);
                e.target.value = "";
              }}
            />
          </label>
          <p className="text-sm text-muted-foreground">
            Consigliata orizzontale 1920×1080, JPG/PNG/WebP, massimo 10 MB. Senza foto, i layout con foto diventano
            automaticamente solo testo.
          </p>
          {item.photo && (
            <Button type="button" variant="destructive" size="sm" onClick={() => onUpdate({ photo: "" })}>
              ✕ Togli foto principale
            </Button>
          )}
        </div>
      </details>

      <details className="rounded-xl border border-border p-3">
        <summary className="cursor-pointer text-lg font-semibold">🎨 Sfondo, velo e riquadro testo</summary>
        <div className="mt-3 space-y-5">
          <div>
            <p className="mb-2 text-base font-medium">Tipo di sfondo</p>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Tipo sfondo annuncio">
              {(
                [
                  ["theme", "Tema"],
                  ["color", "Colore pieno"],
                  ["gradient", "Sfumatura"],
                  ["photo", "Foto sfondo"],
                  ["main-photo", "Foto principale a tutto schermo"],
                ] as const
              ).map(([kind, label]) => (
                <Button
                  key={kind}
                  type="button"
                  size="sm"
                  variant={item.background.kind === kind ? "default" : "secondary"}
                  aria-pressed={item.background.kind === kind}
                  onClick={() => setBackground({ kind })}
                >
                  {label}
                </Button>
              ))}
            </div>
          </div>

          {(item.background.kind === "color" || item.background.kind === "gradient") && (
            <ColorField
              label={item.background.kind === "gradient" ? "Primo colore sfumatura" : "Colore sfondo"}
              value={item.background.color}
              fallback="#173f35"
              onChange={(color) => color && setBackground({ color })}
            />
          )}
          {item.background.kind === "gradient" && (
            <>
              <ColorField
                label="Secondo colore sfumatura"
                value={item.background.color2}
                fallback="#f59e0b"
                onChange={(color2) => color2 && setBackground({ color2 })}
              />
              <div>
                <p className="mb-2 text-base font-medium">Direzione sfumatura</p>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      ["horizontal", "Orizzontale"],
                      ["vertical", "Verticale"],
                      ["diagonal", "Diagonale"],
                    ] as const
                  ).map(([direction, label]) => (
                    <Button
                      key={direction}
                      type="button"
                      size="sm"
                      variant={item.background.direction === direction ? "default" : "secondary"}
                      aria-pressed={item.background.direction === direction}
                      onClick={() => setBackground({ direction })}
                    >
                      {label}
                    </Button>
                  ))}
                </div>
              </div>
            </>
          )}

          {item.background.kind === "photo" && (
            <div className="space-y-3">
              {backgroundPhotoUrl ? (
                <img
                  src={backgroundPhotoUrl}
                  alt="Foto di sfondo annuncio"
                  loading="lazy"
                  className="aspect-video w-full max-w-md rounded-xl object-cover"
                />
              ) : (
                <div className="grid aspect-video w-full max-w-md place-items-center rounded-xl border border-dashed border-border p-4 text-center text-muted-foreground">
                  Nessuna foto di sfondo caricata
                </div>
              )}
              <label className="block text-base font-medium">
                {item.background.photo ? "Sostituisci foto di sfondo" : "Carica foto di sfondo"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={uploading}
                  className="mt-1 block w-full text-base"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    onUpload("background", file);
                    e.target.value = "";
                  }}
                />
              </label>
              {item.background.photo && (
                <Button type="button" variant="destructive" size="sm" onClick={() => setBackground({ photo: "" })}>
                  ✕ Togli foto di sfondo
                </Button>
              )}
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <p className="mb-2 text-base font-medium">Velo sopra lo sfondo</p>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={item.background.overlayTone === "dark" ? "default" : "secondary"}
                  aria-pressed={item.background.overlayTone === "dark"}
                  onClick={() => setBackground({ overlayTone: "dark" })}
                >
                  Scuro
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={item.background.overlayTone === "light" ? "default" : "secondary"}
                  aria-pressed={item.background.overlayTone === "light"}
                  onClick={() => setBackground({ overlayTone: "light" })}
                >
                  Chiaro
                </Button>
              </div>
              <label className="mt-3 block text-base font-medium">
                Intensità velo: {item.background.overlayOpacity}%
                <input
                  type="range"
                  min={0}
                  max={80}
                  step={5}
                  value={item.background.overlayOpacity}
                  onChange={(e) => setBackground({ overlayOpacity: Number(e.target.value) })}
                  className="mt-1 w-full"
                />
              </label>
            </div>
            <div className="space-y-3">
              <Button
                type="button"
                size="sm"
                variant={item.background.panelEnabled ? "default" : "secondary"}
                aria-pressed={item.background.panelEnabled}
                onClick={() => setBackground({ panelEnabled: !item.background.panelEnabled })}
              >
                {item.background.panelEnabled ? "Riquadro testo: acceso" : "Riquadro testo: spento"}
              </Button>
              {item.background.panelEnabled && (
                <>
                  <ColorField
                    label="Colore riquadro testo"
                    value={item.background.panelColor}
                    fallback="#000000"
                    onChange={(panelColor) => panelColor && setBackground({ panelColor })}
                  />
                  <label className="block text-base font-medium">
                    Opacità riquadro: {item.background.panelOpacity}%
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={item.background.panelOpacity}
                      onChange={(e) => setBackground({ panelOpacity: Number(e.target.value) })}
                      className="mt-1 w-full"
                    />
                  </label>
                  <label className="block text-base font-medium">
                    Angoli riquadro
                    <select
                      aria-label="Angoli riquadro testo"
                      value={item.background.panelRadius}
                      onChange={(e) =>
                        setBackground({
                          panelRadius: e.target.value as SaverAnnouncementBackground["panelRadius"],
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-base"
                    >
                      <option value="none">Quadrati</option>
                      <option value="small">Poco arrotondati</option>
                      <option value="medium">Arrotondati</option>
                      <option value="large">Molto arrotondati</option>
                    </select>
                  </label>
                </>
              )}
            </div>
          </div>
        </div>
      </details>

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant={item.enabled ? "secondary" : "default"} onClick={onToggle}>
          {item.enabled ? "⏸️ Disattiva" : "▶️ Attiva"}
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={index === 0}
          aria-label={`Sposta su annuncio ${index + 1}`}
          onClick={() => onMove(-1)}
        >
          ↑ Su
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={index === total - 1}
          aria-label={`Sposta giù annuncio ${index + 1}`}
          onClick={() => onMove(1)}
        >
          ↓ Giù
        </Button>
        <Button type="button" variant="destructive" onClick={onRemove}>
          🗑️ Elimina
        </Button>
      </div>
    </section>
  );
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
      announcements: current.announcements.map((item) => {
        if (item.id !== id) return item;
        const next = { ...item, ...patch };
        // Mantieni titolo/testo semplici sincronizzati per compatibilità.
        return cleanSaverAnnouncements([next])[0] ?? next;
      }),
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

  const uploadPhoto = async (item: SaverAnnouncement, kind: "photo" | "background", file: File | undefined) => {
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
    onMsg(kind === "background" ? "Carico la foto di sfondo…" : "Carico la foto dell'annuncio…");
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Lettura foto non riuscita"));
        reader.readAsDataURL(file);
      });
      const { path } = await uploadSaverPhoto({ data: { file: dataUrl } });
      setLocalPreviews((current) => ({ ...current, [path]: dataUrl }));
      if (kind === "background") {
        update(item.id, { background: { ...item.background, kind: "photo", photo: path } });
      } else {
        update(item.id, { photo: path });
      }
      onMsg("Foto caricata: premi «Salva pubblicità» per usarla in Vetrina.");
    } catch (e) {
      onMsg(e instanceof Error ? e.message : "Caricamento foto non riuscito");
    } finally {
      setUploadingId("");
    }
  };

  const save = async () => {
    const clean: Draft = {
      every: draft.every,
      announcements: cleanSaverAnnouncements(draft.announcements),
    };
    const invalid = clean.announcements.find(
      (item) => item.enabled && !item.title.trim() && !item.text.trim(),
    );
    if (invalid) {
      onMsg("Un annuncio attivo deve avere almeno il titolo o il testo: completalo oppure disattivalo.");
      return;
    }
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
          Annunci con foto, titolo e testo formattato per la sola pagina Vetrina. Si mescolano alle foto e ai piatti
          del menu in qualunque fascia (Pranzo, Merenda e così via), senza doverli duplicare. Non compaiono nel
          salvaschermo del totem.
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
              Ogni {value} slide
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
          {draft.announcements.map((item, index) => (
            <AnnouncementCard
              key={item.id}
              item={item}
              index={index}
              total={draft.announcements.length}
              photoUrls={photoUrls}
              localPreviews={localPreviews}
              uploading={uploadingId === item.id}
              onUpdate={(patch) => update(item.id, patch)}
              onUpload={(kind, file) => void uploadPhoto(item, kind, file)}
              onToggle={() => toggle(item)}
              onMove={(direction) => move(index, direction)}
              onRemove={() => remove(item)}
              onMsg={onMsg}
            />
          ))}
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
