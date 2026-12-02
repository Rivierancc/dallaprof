// Converte il logo aziendale in immagine monocromatica raster per stampanti Epson (ePOS-Print XML).
export type EposRasterImage = { width: number; height: number; base64: string };

export const LOGO_MAX_WIDTH = 360;
export const LOGO_MAX_HEIGHT = 200;

const cache = new Map<string, EposRasterImage>();

function bytesToBase64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i] ?? 0);
  return btoa(bin);
}

/** Crea una riga continua nera piena (non tratteggiata) per separare i menù sullo scontrino. */
export function solidRuleRaster(width = 512, thickness = 6, pad = 2): EposRasterImage {
  const outWidth = Math.max(8, Math.ceil(width / 8) * 8);
  const rowBytes = outWidth / 8;
  const height = pad * 2 + thickness;
  const out = new Uint8Array(rowBytes * height);
  for (let y = pad; y < pad + thickness; y++) {
    out.fill(0xff, y * rowBytes, (y + 1) * rowBytes);
  }
  return { width: outWidth, height, base64: bytesToBase64(out) };
}

/** Trasforma pixel RGBA in raster monocromatico 1-bit (MSB-first, dithering Floyd-Steinberg). */
export function rgbaToEposMono(rgba: Uint8ClampedArray, width: number, height: number): EposRasterImage {
  const outWidth = Math.max(8, Math.ceil(width / 8) * 8);
  const gray = new Float32Array(outWidth * height);
  gray.fill(255);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const a = (rgba[i + 3] ?? 255) / 255;
      const r = rgba[i] ?? 255;
      const g = rgba[i + 1] ?? 255;
      const b = rgba[i + 2] ?? 255;
      // Composizione su sfondo bianco (la carta termica è bianca).
      gray[y * outWidth + x] = (0.299 * r + 0.587 * g + 0.114 * b) * a + 255 * (1 - a);
    }
  }

  const rowBytes = outWidth / 8;
  const out = new Uint8Array(rowBytes * height);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < outWidth; x++) {
      const idx = y * outWidth + x;
      const oldVal = gray[idx] ?? 255;
      const black = oldVal < 128;
      const err = oldVal - (black ? 0 : 255);
      if (black) {
        const byteIdx = y * rowBytes + (x >> 3);
        out[byteIdx] = (out[byteIdx] ?? 0) | (0x80 >> (x & 7));
      }
      if (x + 1 < outWidth) gray[idx + 1] = (gray[idx + 1] ?? 255) + (err * 7) / 16;
      if (y + 1 < height) {
        if (x > 0) gray[idx + outWidth - 1] = (gray[idx + outWidth - 1] ?? 255) + (err * 3) / 16;
        gray[idx + outWidth] = (gray[idx + outWidth] ?? 255) + (err * 5) / 16;
        if (x + 1 < outWidth) gray[idx + outWidth + 1] = (gray[idx + outWidth + 1] ?? 255) + err / 16;
      }
    }
  }

  return { width: outWidth, height, base64: bytesToBase64(out) };
}

/** Carica l'URL del logo su canvas e lo converte per ePOS-Print; in caso di errore restituisce null. */
export async function loadLogoRaster(
  logoUrl: string,
  maxWidth = LOGO_MAX_WIDTH,
  maxHeight = LOGO_MAX_HEIGHT,
): Promise<EposRasterImage | null> {
  const url = logoUrl.trim();
  if (!url || typeof document === "undefined" || typeof Image === "undefined") return null;
  const hit = cache.get(url);
  if (hit) return hit;

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      const timer = setTimeout(() => reject(new Error("timeout")), 4000);
      el.crossOrigin = "anonymous";
      el.onload = () => { clearTimeout(timer); resolve(el); };
      el.onerror = () => { clearTimeout(timer); reject(new Error("load")); };
      el.src = url;
    });
    if (!img.naturalWidth || !img.naturalHeight) return null;
    const scale = Math.min(maxWidth / img.naturalWidth, maxHeight / img.naturalHeight, 1);
    const w = Math.max(8, Math.floor((img.naturalWidth * scale) / 8) * 8);
    const h = Math.max(8, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const raster = rgbaToEposMono(ctx.getImageData(0, 0, w, h).data, w, h);
    cache.set(url, raster);
    return raster;
  } catch {
    return null;
  }
}