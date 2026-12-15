// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { isZoomKey, lockZoom } from "@/lib/zoom-lock";

const wheel = (ctrlKey: boolean) => new WheelEvent("wheel", { ctrlKey, cancelable: true, bubbles: true });

describe("Blocco zoom delle schermate clienti", () => {
  it("ferma Ctrl + rotella ma lascia lo scorrimento normale", () => {
    const unlock = lockZoom(document);
    const zoom = wheel(true); const scroll = wheel(false);
    document.body.dispatchEvent(zoom); document.body.dispatchEvent(scroll);
    expect(zoom.defaultPrevented).toBe(true);
    expect(scroll.defaultPrevented).toBe(false);
    unlock();
  });
  it("ferma le scorciatoie di ingrandimento e non gli altri tasti", () => {
    expect(isZoomKey({ ctrlKey: true, metaKey: false, key: "+" })).toBe(true);
    expect(isZoomKey({ ctrlKey: true, metaKey: false, key: "-" })).toBe(true);
    expect(isZoomKey({ ctrlKey: false, metaKey: true, key: "0" })).toBe(true);
    expect(isZoomKey({ ctrlKey: false, metaKey: false, key: "+" })).toBe(false);
    expect(isZoomKey({ ctrlKey: true, metaKey: false, key: "r" })).toBe(false);
  });
  it("toglie il blocco quando si esce dalla schermata clienti", () => {
    lockZoom(document)();
    const zoom = wheel(true);
    document.body.dispatchEvent(zoom);
    expect(zoom.defaultPrevented).toBe(false);
  });
});
