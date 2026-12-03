import { readFileSync } from "node:fs";
import { pbkdf2Sync } from "node:crypto";
import { describe, expect, it } from "vitest";

const sql = readFileSync("drizzle/migrations/0055_default_restaurant_waiter.sql", "utf8");

describe("PIN del cameriere iniziale", () => {
  const credential = sql.match(/'([0-9a-f-]{36}):([0-9a-f]{64})'/);
  const salt = credential?.[1];
  const expected = credential?.[2];

  it("il PIN richiesto apre il tablet con la stessa protezione usata dalla Sala", () => {
    if (!salt || !expected) throw new Error("Credenziale iniziale mancante");
    expect(pbkdf2Sync("1234", salt, 100_000, 32, "sha256").toString("hex")).toBe(expected);
  });

  it("un PIN diverso non apre il tablet", () => {
    if (!salt || !expected) throw new Error("Credenziale iniziale mancante");
    expect(pbkdf2Sync("4321", salt, 100_000, 32, "sha256").toString("hex")).not.toBe(expected);
  });
});