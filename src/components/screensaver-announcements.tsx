import { useEffect, useMemo, useRef, useState } from "react";
import { uploadSaverPhoto } from "@/lib/menu.functions";
import {
  announcementRichPlainLength,
  announcementRichTextFromEditor,
  announcementRichTextToHtml,
} from "@/lib/announcement-rich-text";
import {
  cleanSaverAnnouncementEvery,
  cleanSaverAnnouncements,
  makeNewSaverAnnouncement,
  SAVER_ANNOUNCEMENT_EVERY_MAX,
  SAVER_ANNOUNCEMENT_EVERY_MIN,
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
  { name: "Bianco", value: "#ffffff" },
  { name: "Nero", value: "#111111" },
  { name: "Giallo", value: "#facc15" },
  { name: "Arancione", value: "#f59e0b" },
  { name: "Rosso", value: "#ef4444" },
  { name: "Rosa", value: "#ec4899" },
  { name: "Viola", value: "#a855f7" },
  { name: "Blu", value: "#3b82f6" },
  { name: "Verde", value: "#22c55e" },
  { name: "Turchese", value: "#14b8a6" },
  { name: "Verde scuro", value: "#173f35" },
  { name: "Marrone", value: "#7c2d12" },
];

type ColorPickSource = "preset" | "custom" | "empty";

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
  onChange: (color: string, source: ColorPickSource) => void;
  onBeforePick?: () => void;
}) {
  const lastCustom = useRef({ color: "", at: 0 });
  const pickCustom = (color: string) => {
    const now = Date.now();
    // input+change possono arrivare insieme per la stessa scelta: applica una volta sola,
    // ma lascia riusare lo stesso colore personalizzato in un secondo momento.
    if (!color || (lastCustom.current.color === color && now - lastCustom.current.at < 500)) return;
    lastCustom.current = { color, at: now };
    onChange(color, "custom");
  };
  return (
    <div className="space-y-2">
      <p className="text-base font-medium">{label}</p>
      <div className="flex flex-wrap items-center gap-1.5">
        {COLOR_PRESETS.map((color) => (
          <button
            key={color.value}
            type="button"
            aria-label={`${label}: ${color.name} (${color.value})`}
            aria-pressed={value.toLowerCase() === color.value}
            title={`${color.name} ${color.value}`}
            onPointerDown={(e) => e.preventDefault()}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onChange(color.value, "preset")}
            className={`h-11 w-11 rounded-full border-4 shadow-sm ${
              value.toLowerCase() === color.value ? "border-foreground ring-2 ring-ring" : "border-border"
            }`}
            style={{ backgroundColor: color.value }}
          />
        ))}
        <label className="ml-1 inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-background px-3 text-base font-medium">
          Altro colore
          <input
            type="color"
            aria-label={`${label} personalizzato`}
            value={/^#[0-9a-f]{6}$/i.test(value) ? value : fallback}
            onPointerDown={onBeforePick}
            onMouseDown={onBeforePick}
            onFocus={onBeforePick}
            onInput={(e) => pickCustom(e.currentTarget.value)}
            onChange={(e) => pickCustom(e.currentTarget.value)}
            className="h-10 w-14 cursor-pointer rounded border bg-transparent p-0.5"
          />
        </label>
        {allowEmpty && (
          <Button
            type="button"
            variant="secondary"
            className="min-h-11"
            onPointerDown={(e) => e.preventDefault()}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onChange("", "empty")}
          >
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
  active,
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
  active: boolean;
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
    <div className={`rounded-xl p-2 ${active ? "bg-primary/10 ring-2 ring-primary/50" : ""}`}>
      <p className="mb-1 text-lg font-medium">
        {label}
        {active ? <span className="ml-2 text-base font-semibold text-primary">· campo attivo</span> : null}
      </p>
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
        onSelect={onCaptureSelection}
        onInput={() => {
          read();
          onCaptureSelection();
        }}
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
        {announcementRichPlainLength(value)}/{max} caratteri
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
  const [selectionText, setSelectionText] = useState("");
  const [formatFeedback, setFormatFeedback] = useState("");
  const [lastTextColor, setLastTextColor] = useState("");
  const [lastHighlight, setLastHighlight] = useState("");
  const editors = useRef<Partial<Record<RichField, HTMLDivElement | null>>>({});
  const savedRange = useRef<Range | null>(null);
  const savedField = useRef<RichField>("titleRich");
  const activeRich = item[activeField];
  const activeFieldLabel = activeField === "titleRich" ? "Titolo" : "Testo";
  const photoUrl = item.photo ? localPreviews[item.photo] || photoUrls[item.photo] || "" : "";
  const backgroundPhotoUrl = item.background.photo
    ? localPreviews[item.background.photo] || photoUrls[item.background.photo] || ""
    : "";

  const captureSelection = (field: RichField = activeField) => {
    const selection = window.getSelection();
    const editor = editors.current[field];
    if (selection?.rangeCount && editor?.contains(selection.anchorNode)) {
      const range = selection.getRangeAt(0);
      savedRange.current = range.cloneRange();
      savedField.current = field;
      setSelectionText(range.collapsed ? "" : range.toString().trim());
    }
  };

  const restoreSelection = (focusEditor = true) => {
    const editor = editors.current[activeField];
    if (!editor) return null;
    if (focusEditor) editor.focus();
    const selection = window.getSelection();
    if (
      selection &&
      savedField.current === activeField &&
      savedRange.current &&
      editor.contains(savedRange.current.startContainer) &&
      editor.contains(savedRange.current.endContainer)
    ) {
      selection.removeAllRanges();
      selection.addRange(savedRange.current);
    }
    return editor;
  };

  /**
   * Restituisce la selezione da formattare. Se Franco tocca un colore o un
   * comando senza aver selezionato parole, seleziona tutto il campo attivo:
   * il comando non resta mai apparentemente morto.
   */
  const ensureSelection = (focusEditor = true) => {
    const editor = restoreSelection(focusEditor);
    const selection = window.getSelection();
    if (!editor || !selection) return null;
    if (!editor.textContent?.trim()) {
      setFormatFeedback(`Scrivi prima il ${activeFieldLabel.toLowerCase()}, poi tocca un colore.`);
      return null;
    }
    let range =
      selection.rangeCount && editor.contains(selection.anchorNode) ? selection.getRangeAt(0) : null;
    let wholeField = false;
    if (!range || range.collapsed || !range.toString().trim()) {
      range = document.createRange();
      range.selectNodeContents(editor);
      selection.removeAllRanges();
      selection.addRange(range);
      wholeField = true;
    }
    savedRange.current = range.cloneRange();
    savedField.current = activeField;
    setSelectionText(wholeField ? "" : range.toString().trim());
    return { editor, selection, range, wholeField };
  };

  const readActiveEditor = (editor: HTMLDivElement) => {
    const max = activeField === "titleRich" ? SAVER_ANNOUNCEMENT_TITLE_MAX : SAVER_ANNOUNCEMENT_TEXT_MAX;
    const rich = announcementRichTextFromEditor(editor, activeRich, max, activeField === "textRich");
    onUpdate({ [activeField]: rich } as Partial<SaverAnnouncement>);
    captureSelection();
  };

  const appliedMessage = (what: string, wholeField: boolean) =>
    wholeField
      ? `${what} applicato a tutto il ${activeFieldLabel}.`
      : `${what} applicato alle parole selezionate.`;

  const command = (name: string, value?: string, feedback = "Formattazione") => {
    const target = ensureSelection();
    if (!target) return;
    document.execCommand(name, false, value);
    readActiveEditor(target.editor);
    setFormatFeedback(appliedMessage(feedback, target.wholeField));
  };

  const wrapSelectionStyle = (
    style: string,
    options: {
      clearProperty?: "color" | "background-color" | "font-family" | "font-size";
      feedback?: string;
      focusEditor?: boolean;
    } = {},
  ) => {
    const target = ensureSelection(options.focusEditor ?? true);
    if (!target) return false;
    const { editor, selection, range, wholeField } = target;
    const span = document.createElement("span");
    span.setAttribute("style", style);
    try {
      span.appendChild(range.extractContents());
      if (options.clearProperty) {
        span.querySelectorAll<HTMLElement>("*").forEach((el) => {
          el.style.removeProperty(options.clearProperty!);
          if (options.clearProperty === "color") el.removeAttribute("color");
        });
      }
      range.insertNode(span);
      selection.removeAllRanges();
      const next = document.createRange();
      next.selectNodeContents(span);
      selection.addRange(next);
      savedRange.current = next.cloneRange();
      savedField.current = activeField;
      setSelectionText(wholeField ? "" : next.toString().trim());
    } catch {
      setFormatFeedback("Non sono riuscito a formattare quella selezione: prova con una frase intera.");
      onMsg("Non sono riuscito a formattare quella selezione: prova con una frase intera.");
      return false;
    }
    readActiveEditor(editor);
    setFormatFeedback(appliedMessage(options.feedback ?? "Formattazione", wholeField));
    return true;
  };

  const applyTextColor = (color: string, source: ColorPickSource) => {
    const focusEditor = source !== "custom";
    if (!color) {
      if (wrapSelectionStyle("color:inherit", { clearProperty: "color", feedback: "Colore tema", focusEditor })) {
        setLastTextColor("");
      }
      return;
    }
    if (wrapSelectionStyle(`color:${color}`, { clearProperty: "color", feedback: "Colore", focusEditor })) {
      setLastTextColor(color);
    }
  };

  const applyHighlight = (color: string, source: ColorPickSource) => {
    const focusEditor = source !== "custom";
    if (
      wrapSelectionStyle(`background-color:${color || "transparent"}`, {
        clearProperty: "background-color",
        feedback: color ? "Evidenziatore" : "Rimozione evidenziatore",
        focusEditor,
      })
    ) {
      setLastHighlight(color);
    }
  };

  const clearFormatting = () => {
    const target = ensureSelection();
    if (!target) return;
    const { editor, selection, wholeField } = target;
    if (wholeField) {
      const plain = announcementRichTextFromEditor(editor, activeRich, 1000, activeField === "textRich");
      const text = plain.blocks.map((b) => b.runs.map((r) => r.text).join("")).join("\n");
      editor.textContent = text;
    } else {
      const text = selection.toString();
      document.execCommand("insertText", false, text);
    }
    readActiveEditor(editor);
    setFormatFeedback(
      wholeField
        ? `Formattazione tolta da tutto il ${activeFieldLabel}.`
        : "Formattazione tolta dalle parole selezionate.",
    );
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
      variant={options.pressed ? "default" : "secondary"}
      title={options.title ?? label}
      aria-label={options.title ?? label}
      aria-pressed={options.pressed}
      disabled={options.disabled}
      className="min-h-11 px-4 text-base"
      onPointerDown={(e) => e.preventDefault()}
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
          <div className="rounded-xl border-2 border-primary/40 bg-primary/10 p-3 text-lg font-medium">
            1. Scrivi il testo&nbsp;&nbsp;·&nbsp;&nbsp;2. Seleziona le parole da colorare&nbsp;&nbsp;·&nbsp;&nbsp;3. Tocca un colore
            <span className="mt-1 block text-base font-normal text-muted-foreground">
              Se non selezioni niente, colore e formattazione vengono applicati a tutto il campo attivo.
            </span>
          </div>

          <RichEditor
            key={`${item.id}-title`}
            label="Titolo"
            value={item.titleRich}
            max={SAVER_ANNOUNCEMENT_TITLE_MAX}
            allowLists={false}
            active={activeField === "titleRich"}
            placeholder="Es. Sabato sera: musica dal vivo"
            onChange={(rich) => onUpdate({ titleRich: rich })}
            onFocus={() => { setActiveField("titleRich"); setSelectionText(""); }}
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
            active={activeField === "textRich"}
            placeholder="Es. Dalle 20:30 aperitivo e piatti speciali. Prenota al banco."
            onChange={(rich) => onUpdate({ textRich: rich })}
            onFocus={() => { setActiveField("textRich"); setSelectionText(""); }}
            onCaptureSelection={() => {
              setActiveField("textRich");
              captureSelection("textRich");
            }}
            onTooLong={() => onMsg(`Il testo può contenere al massimo ${SAVER_ANNOUNCEMENT_TEXT_MAX} caratteri.`)}
            register={(el) => {
              editors.current.textRich = el;
            }}
          />

          <div
            className="sticky bottom-2 z-10 space-y-3 rounded-xl border border-border bg-secondary p-3 shadow-lg"
            aria-label="Barra formattazione testo annuncio"
          >
            <div className="space-y-1">
              <p className="text-lg font-semibold">
                Formatti: {activeFieldLabel}
                {selectionText ? ` · parole selezionate: «${selectionText}»` : " · nessuna selezione: vale per tutto il campo"}
              </p>
              <p className="min-h-6 text-base font-medium text-primary" role="status" aria-live="polite">
                {formatFeedback}
              </p>
            </div>
            <ColorField
              label="Colore del testo"
              value={lastTextColor}
              fallback="#ffffff"
              allowEmpty
              emptyLabel="Colore tema"
              onBeforePick={() => captureSelection()}
              onChange={applyTextColor}
            />
            <ColorField
              label="Evidenziatore"
              value={lastHighlight}
              fallback="#facc15"
              allowEmpty
              emptyLabel="Togli evidenziatore"
              onBeforePick={() => captureSelection()}
              onChange={applyHighlight}
            />
            <div className="flex flex-wrap gap-2">
              {toolbarButton("B Grassetto", () => command("bold", undefined, "Grassetto"), { title: "Grassetto" })}
              {toolbarButton("I Corsivo", () => command("italic", undefined, "Corsivo"), { title: "Corsivo" })}
              {toolbarButton("U Sottolineato", () => command("underline", undefined, "Sottolineato"), { title: "Sottolineato" })}
              {toolbarButton("AA Maiuscolo", () => wrapSelectionStyle("text-transform:uppercase", { feedback: "Maiuscolo" }), { title: "Tutto maiuscolo" })}
              {toolbarButton("• Elenco", () => command("insertUnorderedList", undefined, "Elenco puntato"), {
                title: "Elenco puntato (solo Testo)",
                disabled: activeField !== "textRich",
              })}
              {toolbarButton("1. Elenco", () => command("insertOrderedList", undefined, "Elenco numerato"), {
                title: "Elenco numerato (solo Testo)",
                disabled: activeField !== "textRich",
              })}
              {toolbarButton("Pulisci", clearFormatting, { title: "Togli formattazione" })}
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Allineamento testo">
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
                Carattere
                <select
                  aria-label="Carattere"
                  defaultValue=""
                  onMouseDown={() => captureSelection()}
                  onFocus={() => captureSelection()}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value) {
                      wrapSelectionStyle(`font-family:${value}`, {
                        clearProperty: "font-family",
                        feedback: "Carattere",
                      });
                    }
                    e.target.value = "";
                  }}
                  className="mt-1 min-h-11 w-full rounded-xl border border-border bg-background px-3 py-2 text-base"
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
                Dimensione
                <select
                  aria-label="Dimensione"
                  defaultValue=""
                  onMouseDown={() => captureSelection()}
                  onFocus={() => captureSelection()}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value) {
                      wrapSelectionStyle(`font-size:${value}`, {
                        clearProperty: "font-size",
                        feedback: "Dimensione",
                      });
                    }
                    e.target.value = "";
                  }}
                  className="mt-1 min-h-11 w-full rounded-xl border border-border bg-background px-3 py-2 text-base"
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
                  className="mt-1 min-h-11 w-full rounded-xl border border-border bg-background px-3 py-2 text-base"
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
                  className="mt-1 min-h-11 w-full rounded-xl border border-border bg-background px-3 py-2 text-base"
                >
                  <option value="tight">Stretta</option>
                  <option value="normal">Normale</option>
                  <option value="wide">Larga</option>
                </select>
              </label>
            </div>
          </div>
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
  const saved = useMemo<Draft>(
    () => ({ announcements, every: cleanSaverAnnouncementEvery(every) }),
    [announcements, every],
  );
  const [draft, setDraft] = useState<Draft>(saved);
  const [baseline, setBaseline] = useState<Draft>(saved);
  const [everyText, setEveryText] = useState(() => String(saved.every));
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
      setEveryText(String(saved.every));
    }
  }, [saved]);

  const parsedEvery = /^\d+$/.test(everyText.trim()) ? Number(everyText.trim()) : NaN;
  const everyValid =
    Number.isInteger(parsedEvery) &&
    parsedEvery >= SAVER_ANNOUNCEMENT_EVERY_MIN &&
    parsedEvery <= SAVER_ANNOUNCEMENT_EVERY_MAX;
  const dirty = !sameDraft(draft, baseline) || everyText !== String(baseline.every);

  const changeEveryText = (value: string) => {
    setEveryText(value);
    const parsed = /^\d+$/.test(value.trim()) ? Number(value.trim()) : NaN;
    if (
      Number.isInteger(parsed) &&
      parsed >= SAVER_ANNOUNCEMENT_EVERY_MIN &&
      parsed <= SAVER_ANNOUNCEMENT_EVERY_MAX
    ) {
      setDraft((current) => ({ ...current, every: parsed }));
    }
  };

  const adjustEvery = (delta: -1 | 1) => {
    const base = everyValid ? parsedEvery : draft.every;
    const next = Math.min(
      SAVER_ANNOUNCEMENT_EVERY_MAX,
      Math.max(SAVER_ANNOUNCEMENT_EVERY_MIN, base + delta),
    );
    setEveryText(String(next));
    setDraft((current) => ({ ...current, every: next }));
  };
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
    if (!everyValid) {
      onMsg(
        `Scrivi un numero intero da ${SAVER_ANNOUNCEMENT_EVERY_MIN} a ${SAVER_ANNOUNCEMENT_EVERY_MAX} per la frequenza degli annunci.`,
      );
      return;
    }
    const clean: Draft = {
      every: parsedEvery,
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
        setEveryText(String(clean.every));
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

      <div className="rounded-xl border border-border bg-secondary/40 p-3">
        <label htmlFor="saver-announcement-every" className="text-lg font-semibold">
          Mostra un annuncio ogni quante slide del menu?
        </label>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="text-lg">Mostra un annuncio ogni</span>
          <Button
            type="button"
            variant="secondary"
            className="min-h-12 min-w-12 text-2xl"
            aria-label="Diminuisci frequenza annunci"
            disabled={everyValid && parsedEvery <= SAVER_ANNOUNCEMENT_EVERY_MIN}
            onClick={() => adjustEvery(-1)}
          >
            −
          </Button>
          <input
            id="saver-announcement-every"
            aria-label="Mostra un annuncio ogni quante slide del menu"
            aria-describedby="saver-announcement-every-help"
            aria-invalid={!everyValid}
            type="number"
            inputMode="numeric"
            min={SAVER_ANNOUNCEMENT_EVERY_MIN}
            max={SAVER_ANNOUNCEMENT_EVERY_MAX}
            step={1}
            value={everyText}
            onChange={(e) => changeEveryText(e.target.value)}
            className={`h-12 w-24 rounded-xl border-2 bg-background px-3 text-center text-2xl font-bold outline-none focus:ring-2 focus:ring-ring ${
              everyValid ? "border-border" : "border-destructive"
            }`}
          />
          <Button
            type="button"
            variant="secondary"
            className="min-h-12 min-w-12 text-2xl"
            aria-label="Aumenta frequenza annunci"
            disabled={everyValid && parsedEvery >= SAVER_ANNOUNCEMENT_EVERY_MAX}
            onClick={() => adjustEvery(1)}
          >
            +
          </Button>
          <span className="text-lg">slide del menu</span>
        </div>
        <p
          id="saver-announcement-every-help"
          className={`mt-2 text-base ${everyValid ? "text-muted-foreground" : "font-medium text-destructive"}`}
          role={everyValid ? undefined : "alert"}
        >
          {everyValid
            ? `Scrivi tu il numero, da ${SAVER_ANNOUNCEMENT_EVERY_MIN} a ${SAVER_ANNOUNCEMENT_EVERY_MAX}: dopo ${parsedEvery} slide del menu entra un annuncio, poi il successivo a rotazione.`
            : `Scrivi un numero intero da ${SAVER_ANNOUNCEMENT_EVERY_MIN} a ${SAVER_ANNOUNCEMENT_EVERY_MAX}.`}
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
