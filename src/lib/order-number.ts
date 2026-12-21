export const RESET_ORDER_NUMBER = 1;
export const MAX_ORDER_NUMBER = 9999;
export const ORDER_NUMBER_DIGITS = 3;

export function formatOrderNumber(n: number | null | undefined): string {
  return String(n ?? 0).padStart(ORDER_NUMBER_DIGITS, "0");
}

export function validateOrderNumber(input: { next: number; confirmed: boolean }) {
  if (input.confirmed !== true) throw new Error("Conferma la modifica della numerazione");
  if (!Number.isInteger(input.next) || input.next < 1 || input.next > MAX_ORDER_NUMBER) {
    throw new Error(`Scegli un numero intero da 1 a ${MAX_ORDER_NUMBER}`);
  }
  return { next: input.next, confirmed: true };
}