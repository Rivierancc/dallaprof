import type { CSSProperties } from "react";
import { SaverImage } from "@/components/saver-image";
import { announcementFontStack } from "@/lib/announcement-rich-text";
import type {
  SaverAnnouncement,
  SaverAnnouncementRichText,
  SaverAnnouncementRun,
} from "@/lib/screensaver";

export type AnnouncementOrientation = "landscape" | "portrait";

function hexToRgba(hex: string, opacity: number): string {
  const value = /^#[0-9a-f]{6}$/i.test(hex) ? hex : "#000000";
  const r = parseInt(value.slice(1, 3), 16);
  const g = parseInt(value.slice(3, 5), 16);
  const b = parseInt(value.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${Math.min(100, Math.max(0, opacity)) / 100})`;
}

function runStyle(run: SaverAnnouncementRun): CSSProperties {
  return {
    color: run.color,
    backgroundColor: run.highlight,
    fontFamily: announcementFontStack(run.font),
    fontSize:
      run.size === "small"
        ? "0.78em"
        : run.size === "large"
          ? "1.28em"
          : run.size === "xlarge"
            ? "1.55em"
            : undefined,
    fontWeight: run.bold ? 800 : undefined,
    fontStyle: run.italic ? "italic" : undefined,
    textDecoration: run.underline ? "underline" : undefined,
    textTransform: run.uppercase ? "uppercase" : undefined,
    borderRadius: run.highlight ? "0.12em" : undefined,
    padding: run.highlight ? "0 0.08em" : undefined,
    boxDecorationBreak: run.highlight ? "clone" : undefined,
  };
}

function RichText({
  rich,
  kind,
  orientation,
  centered = false,
}: {
  rich: SaverAnnouncementRichText;
  kind: "title" | "body";
  orientation: AnnouncementOrientation;
  centered?: boolean;
}) {
  if (!rich.blocks.length) return null;
  const lineHeight =
    rich.lineHeight === "tight" ? 0.92 : rich.lineHeight === "wide" ? 1.32 : kind === "title" ? 1.02 : 1.16;
  const letterSpacing = rich.letterSpacing === "tight" ? "-0.03em" : rich.letterSpacing === "wide" ? "0.06em" : "0em";
  const fontSize =
    kind === "title"
      ? orientation === "landscape"
        ? "clamp(1rem, 7.4cqh, 6.5rem)"
        : "clamp(1rem, 9cqw, 6.5rem)"
      : orientation === "landscape"
        ? "clamp(0.72rem, 3.45cqh, 2.5rem)"
        : "clamp(0.72rem, 4.7cqw, 2.5rem)";
  let number = 0;
  return (
    <div
      className={kind === "title" ? "font-display text-accent" : "text-foreground"}
      style={{
        textAlign: centered ? "center" : rich.align,
        lineHeight,
        letterSpacing,
        fontSize,
        overflowWrap: "anywhere",
        fontFamily: announcementFontStack(kind === "title" ? "display" : "sans"),
      }}
    >
      {rich.blocks.map((block, blockIndex) => {
        if (block.type === "number") number += 1;
        else if (block.type === "paragraph") number = 0;
        const marker = block.type === "bullet" ? "• " : block.type === "number" ? `${number}. ` : "";
        const content = (
          <>
            {marker && <span aria-hidden="true">{marker}</span>}
            {block.runs.map((run, runIndex) => (
              <span key={runIndex} style={runStyle(run)}>
                {run.text}
              </span>
            ))}
          </>
        );
        return kind === "title" && blockIndex === 0 ? (
          <h1 key={blockIndex} className="font-inherit" style={{ fontSize: "inherit", lineHeight: "inherit" }}>
            {content}
          </h1>
        ) : (
          <p key={blockIndex} className={blockIndex ? "mt-[0.35em]" : undefined}>
            {content}
          </p>
        );
      })}
    </div>
  );
}

function AnnouncementCopy({
  announcement,
  orientation,
  centered = false,
}: {
  announcement: SaverAnnouncement;
  orientation: AnnouncementOrientation;
  centered?: boolean;
}) {
  const bg = announcement.background;
  const radius =
    bg.panelRadius === "none"
      ? "0"
      : bg.panelRadius === "small"
        ? "0.7cqw"
        : bg.panelRadius === "large"
          ? "2.4cqw"
          : "1.4cqw";
  return (
    <div
      className="max-h-full overflow-hidden"
      style={
        bg.panelEnabled
          ? {
              backgroundColor: hexToRgba(bg.panelColor, bg.panelOpacity),
              borderRadius: radius,
              padding: orientation === "landscape" ? "3.2cqh 2.4cqw" : "3cqw",
              boxShadow: "0 1.2cqh 4cqh rgba(0,0,0,0.28)",
            }
          : undefined
      }
    >
      <RichText rich={announcement.titleRich} kind="title" orientation={orientation} centered={centered} />
      {announcement.titleRich.blocks.length > 0 && announcement.textRich.blocks.length > 0 && (
        <div className="h-[2.2cqh]" />
      )}
      <RichText rich={announcement.textRich} kind="body" orientation={orientation} centered={centered} />
    </div>
  );
}

export function AnnouncementSlide({
  announcement,
  photoUrl,
  backgroundPhotoUrl,
  orientation = "landscape",
  showQrPlaceholder = false,
}: {
  announcement: SaverAnnouncement;
  photoUrl: string;
  backgroundPhotoUrl: string;
  orientation?: AnnouncementOrientation;
  showQrPlaceholder?: boolean;
}) {
  const bg = announcement.background;
  const landscape = orientation === "landscape";
  const backgroundUrl =
    bg.kind === "photo" ? backgroundPhotoUrl : bg.kind === "main-photo" ? photoUrl : "";
  const requestedLayout = announcement.layout;
  const layout =
    !photoUrl && (requestedLayout === "photo-left" || requestedLayout === "photo-right" || requestedLayout === "photo-top")
      ? "text-only"
      : requestedLayout;
  const rootStyle: CSSProperties = {
    containerType: "size",
    backgroundColor: bg.kind === "color" ? bg.color : undefined,
    backgroundImage:
      bg.kind === "gradient"
        ? `linear-gradient(${bg.direction === "horizontal" ? "90deg" : bg.direction === "vertical" ? "180deg" : "135deg"}, ${bg.color}, ${bg.color2})`
        : undefined,
  };
  const photo = photoUrl ? (
    <div className="relative h-full min-h-0 w-full overflow-hidden">
      <SaverImage src={photoUrl} alt={announcement.title || "Annuncio in Vetrina"} />
    </div>
  ) : null;
  const copy = <AnnouncementCopy announcement={announcement} orientation={orientation} />;
  const centeredCopy = (
    <AnnouncementCopy announcement={announcement} orientation={orientation} centered />
  );

  let content: React.ReactNode;
  if (layout === "photo-left" || layout === "photo-right") {
    if (landscape) {
      const photoFirst = layout === "photo-left";
      content = (
        <div className="relative z-10 grid h-full" style={{ gridTemplateColumns: photoFirst ? "58% 42%" : "42% 58%" }}>
          {photoFirst ? photo : null}
          <div
            className="flex min-h-0 flex-col justify-center overflow-hidden"
            style={{
              padding: photoFirst ? "34cqh 3cqw 5cqh" : "6cqh 3cqw 5cqh",
            }}
          >
            {copy}
          </div>
          {!photoFirst ? photo : null}
        </div>
      );
    } else {
      content = (
        <div className="relative z-10 grid h-full" style={{ gridTemplateRows: "52% 48%" }}>
          {photo}
          <div className="flex min-h-0 flex-col justify-center overflow-hidden px-[6cqw] pb-[5cqh] pt-[3cqh]">{copy}</div>
        </div>
      );
    }
  } else if (layout === "photo-top") {
    content = (
      <div
        className="relative z-10 grid h-full"
        style={{ gridTemplateRows: landscape ? "50% 50%" : "52% 48%" }}
      >
        {photo}
        <div
          className="flex min-h-0 flex-col justify-center overflow-hidden"
          style={{ padding: landscape ? "3cqh 5cqw 5cqh" : "3cqh 6cqw 5cqh" }}
        >
          {copy}
        </div>
      </div>
    );
  } else if (layout === "text-only") {
    // Solo testo: titolo e testo al centro dello schermo, in verticale e in
    // orizzontale. Padding simmetrico così il blocco resta centrato e il QR
    // menu in alto a destra resta libero.
    content = (
      <div
        className="relative z-10 flex h-full flex-col items-center justify-center overflow-hidden text-center"
        style={{
          padding: landscape ? "8cqh 18cqw" : "16cqh 6cqw",
        }}
        data-announcement-position="center"
      >
        {!photoUrl && bg.kind === "theme" && (
          <p aria-hidden="true" className="mb-[2cqh]" style={{ fontSize: landscape ? "7cqh" : "10cqw" }}>
            📣
          </p>
        )}
        <div className="w-full">{centeredCopy}</div>
      </div>
    );
  } else {
    // Tutto schermo con foto: copia in basso a sinistra, QR libero in alto a destra.
    content = (
      <div
        className="relative z-10 flex h-full flex-col justify-end overflow-hidden"
        style={{
          padding: landscape ? "8cqh 30cqw 7cqh 5cqw" : "30cqh 6cqw 6cqh",
        }}
        data-announcement-position="bottom"
      >
        {copy}
      </div>
    );
  }

  return (
    <div
      className={`relative h-full w-full overflow-hidden ${bg.kind === "theme" ? "bg-background" : ""}`}
      style={rootStyle}
      data-announcement-layout={layout}
      data-announcement-background={bg.kind}
      data-announcement-gradient={bg.kind === "gradient" ? `${bg.direction}:${bg.color}:${bg.color2}` : undefined}
    >
      {backgroundUrl && (
        <div className="absolute inset-0 overflow-hidden">
          <SaverImage src={backgroundUrl} alt="" />
        </div>
      )}
      {bg.overlayOpacity > 0 && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundColor: bg.overlayTone === "light" ? "#ffffff" : "#000000",
            opacity: bg.overlayOpacity / 100,
          }}
        />
      )}
      {content}
      {showQrPlaceholder && (
        <div
          aria-hidden="true"
          className="absolute right-[2cqw] top-[3cqh] z-20 grid place-items-center rounded-[1cqw] border-2 border-dashed border-white/80 bg-black/45 text-center font-bold text-white"
          style={{
            width: landscape ? "15cqw" : "25cqw",
            aspectRatio: "0.82",
            fontSize: landscape ? "1.5cqw" : "3.2cqw",
          }}
        >
          QR menu
        </div>
      )}
    </div>
  );
}
