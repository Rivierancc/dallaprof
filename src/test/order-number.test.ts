import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  formatOrderNumber,
  MAX_ORDER_NUMBER,
  RESET_ORDER_NUMBER,
  validateOrderNumber,
} from "@/lib/order-number";

describe("Numerazione ordini", () => {
  it("il reset riparte da 001 e formatta sempre a 3 cifre", () => {
    expect(RESET_ORDER_NUMBER).toBe(1);
    expect(MAX_ORDER_NUMBER).toBe(9999);
    expect(formatOrderNumber(1)).toBe("001");
    expect(formatOrderNumber(42)).toBe("042");
    expect(formatOrderNumber(999)).toBe("999");
  });
  it("non consente modifiche senza conferma", () => {
    expect(() => validateOrderNumber({ next: 1, confirmed: false })).toThrow("Conferma");
  });
  it("accetta il numero unico da 1 a 9999, oltre 999 senza tornare a 001", () => {
    expect(validateOrderNumber({ next: 1, confirmed: true }).next).toBe(1);
    expect(validateOrderNumber({ next: 42, confirmed: true }).next).toBe(42);
    expect(validateOrderNumber({ next: 99, confirmed: true }).next).toBe(99);
    expect(validateOrderNumber({ next: 100, confirmed: true }).next).toBe(100);
    expect(validateOrderNumber({ next: 999, confirmed: true }).next).toBe(999);
    for (const next of [0, 10000, -1, 1.5, NaN])
      expect(() => validateOrderNumber({ next, confirmed: true })).toThrow();
  });
  it("la migrazione 0111 usa solo il numero unico fino a 9999", () => {
    const sql = readFileSync("drizzle/migrations/0111_unified_daily_order_number.sql", "utf8");
    expect(sql).not.toMatch(/\b999\b/);
    expect(sql).toContain("new.kitchen_order_number := new.customer_number");
    expect(sql).toContain("customer_number");
    expect(sql).not.toContain("ct.status");
    expect(sql.match(/ct\.closed_at is null/g)).toHaveLength(2);
    expect(sql).toContain("drop trigger if exists cash_tabs_customer_number on public.cash_tabs;");
    expect(sql).toContain(
      "drop trigger if exists cash_tabs_customer_number_release on public.cash_tabs;",
    );
    expect(sql).toMatch(
      /drop function if exists public\.staff_next_order_number_v\(uuid\);\s*create or replace function public\.staff_next_order_number_v\(\s*v uuid,\s*next_number integer default null\s*\)\s*returns integer/i,
    );
    expect(sql).toMatch(
      /create or replace function public\.delete_nonfiscal_voided_cash_payment\(\s*p_venue_id uuid,\s*p_payment_id uuid\s*\)\s*returns jsonb/i,
    );
    expect(sql).toContain("payment_row.amount_cents");
    expect(sql).toContain("payment_row.fiscal_status IS DISTINCT FROM 'failed'");
    expect(sql).toContain("payment_row.tab_id");
    expect(sql).toContain("void_row.amount <> payment_row.amount_cents / 100.0");
    expect(sql).not.toMatch(/payment_row\.amount(?!_cents)/);
    expect(sql).not.toContain("payment_row.fiscal_at");
    expect(sql).toContain(
      "(src.relname = 'cash_payments' AND src_col.attname = 'tab_id' AND dst.relname = 'cash_tabs')",
    );
    expect(sql).not.toContain("(src.relname = 'cash_payments' AND src_col.attname = 'cash_tab_id'");
    expect(sql).not.toContain("release_empty_cash_customer_number");
    expect(sql).toContain("create or replace function public.assign_order_number()");
  });
});
