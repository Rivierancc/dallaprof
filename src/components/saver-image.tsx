import { useState } from "react";
import { saverImageFit, type SaverImageFit } from "@/lib/screensaver-image";

/**
 * Foto di una slide salvaschermo/vetrina.
 * Orizzontale vicina a 16:9 e abbastanza grande: tutto schermo (cover).
 * Altrimenti intera (contain) centrata su copia sfocata della stessa foto,
 * senza zoom e senza ingrandirla oltre la dimensione naturale nota.
 */
export function SaverImage({
  src,
  alt,
  foregroundClassName = "",
}: {
  src: string;
  alt: string;
  foregroundClassName?: string;
}) {
  const [fit, setFit] = useState<SaverImageFit>("contain");
  const [natural, setNatural] = useState<{ width: number; height: number } | null>(null);
  const measure = (img: HTMLImageElement | null) => {
    if (!img || !img.naturalWidth || !img.naturalHeight) return; if (natural?.width === img.naturalWidth && natural?.height === img.naturalHeight) return;
    setNatural({ width: img.naturalWidth, height: img.naturalHeight });
    setFit(
      saverImageFit(
        img.naturalWidth,
        img.naturalHeight,
        typeof window !== "undefined" ? window.innerWidth : 1920,
        typeof window !== "undefined" ? window.innerHeight : 1080,
      ),
    );
  };
  return (
    <>
      <img
        src={src}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-2xl"
      />
      <img
        src={src}
        alt={alt}
        ref={(img) => {
          if (img?.complete) measure(img);
        }}
        onLoad={(e) => measure(e.currentTarget)}
        className={`absolute inset-0 m-auto h-full w-full ${fit === "cover" ? "object-cover" : "object-contain"} ${foregroundClassName}`}
        style={
          fit === "contain" && natural
            ? { maxWidth: natural.width, maxHeight: natural.height }
            : undefined
        }
      />
    </>
  );
}
