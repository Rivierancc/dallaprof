import { decode, encode, convertIndexedToRgb } from "fast-png";
import { SECTION_ICONS, type IconSection } from "./section-icons";

/** Pure JS raster processing: no native image dependencies in the Worker. */
export function renderSectionIcon(section: IconSection, size: number, logo?: Uint8Array): Uint8Array {
  const hex = SECTION_ICONS[section];
  const rgb = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = rgb[0] ?? 0; data[i + 1] = rgb[1] ?? 0; data[i + 2] = rgb[2] ?? 0; data[i + 3] = 255;
  }
  // Gold frame for the license-management section.
  if (section === "superadmin") {
    const border = Math.max(2, Math.round(size * .07));
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      if (x < border || y < border || x >= size - border || y >= size - border) {
        const i = (y * size + x) * 4; data[i] = 228; data[i + 1] = 174; data[i + 2] = 50;
      }
    }
  }
  if (logo) {
    if (logo.byteLength > 8 * 1024 * 1024) throw new Error("Logo troppo grande");
    const decoded = decode(logo);
    if (decoded.width > 2048 || decoded.height > 2048) throw new Error("Logo troppo grande");
    const image = decoded.palette ? { ...decoded, data: convertIndexedToRgb(decoded), channels: decoded.palette[0]?.length ?? 4, depth: 8 } : decoded;
    const scale = size * .68 / Math.max(image.width, image.height);
    const width = Math.max(1, Math.round(image.width * scale));
    const height = Math.max(1, Math.round(image.height * scale));
    const left = Math.floor((size - width) / 2), top = Math.floor((size - height) / 2);
    const divisor = image.depth === 16 ? 257 : 1;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const sx = Math.min(image.width - 1, Math.floor(x / scale));
      const sy = Math.min(image.height - 1, Math.floor(y / scale));
      const source = (sy * image.width + sx) * image.channels;
      const dest = ((top + y) * size + left + x) * 4;
      const gray = image.channels <= 2;
      const alpha = image.channels === 2 || image.channels === 4 ? (image.data[source + image.channels - 1] ?? 0) / divisor / 255 : 1;
      for (let c = 0; c < 3; c++) {
        const value = (image.data[source + (gray ? 0 : c)] ?? 0) / divisor;
        data[dest + c] = Math.round(value * alpha + (data[dest + c] ?? 0) * (1 - alpha));
      }
    }
  } else {
    // Neutral R monogram; never substitute a different venue's logo.
    const rows = ["11110", "10001", "10001", "11110", "10100", "10010", "10001"];
    const unit = Math.max(1, Math.floor(size * .07));
    const left = Math.floor((size - unit * 5) / 2), top = Math.floor((size - unit * 7) / 2);
    rows.forEach((row, y) => [...row].forEach((value, x) => {
      if (value !== "1") return;
      for (let dy = 0; dy < unit; dy++) for (let dx = 0; dx < unit; dx++) {
        const i = ((top + y * unit + dy) * size + left + x * unit + dx) * 4;
        data[i] = 255; data[i + 1] = 255; data[i + 2] = 255;
      }
    }));
  }
  return encode({ width: size, height: size, data, channels: 4, depth: 8 });
}