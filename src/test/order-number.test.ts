import { describe, expect, it } from "vitest";
import { formatOrderNumber, MAX_ORDER_NUMBER, RESET_ORDER_NUMBER, validateOrderNumber } from "@/lib/order-number";

describe("Numerazione ordini", () => {
  it("il reset riparte da 001 e formatta sempre a 3 cifre", () => {
    expect(RESET_ORDER_NUMBER).toBe(1);
    expect(MAX_ORDER_NUMBER).toBe(999);
    expect(formatOrderNumber(1)).toBe("001");
    expect(formatOrderNumber(42)).toBe("042");
    expect(formatOrderNumber(999)).toBe("999");
  });
  it("non consente modifiche senza conferma", () => {
    expect(() => validateOrderNumber({ next: 1, confirmed: false })).toThrow("Conferma");
  });
  it("accetta un nuovo numero a tre cifre da 1 a 999", () => {
    expect(validateOrderNumber({ next: 1, confirmed: true }).next).toBe(1);
    expect(validateOrderNumber({ next: 42, confirmed: true }).next).toBe(42);
    expect(validateOrderNumber({ next: 99, confirmed: true }).next).toBe(99);
    expect(validateOrderNumber({ next: 100, confirmed: true }).next).toBe(100);
    expect(validateOrderNumber({ next: 999, confirmed: true }).next).toBe(999);
    for (const next of [0, 1000, -1, 1.5, NaN]) expect(() => validateOrderNumber({ next, confirmed: true })).toThrow();
  });
});