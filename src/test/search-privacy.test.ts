import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SEARCH_ROBOTS_DIRECTIVE, withSearchPrivacyHeaders } from "@/lib/search-privacy";

describe("Suite privata fuori dai motori di ricerca", () => {
  it("aggiunge X-Robots-Tag a ogni risposta del server", async () => {
    const response = withSearchPrivacyHeaders(
      new Response("ok", { status: 200, headers: { "content-type": "text/plain" } }),
    );

    expect(response.headers.get("x-robots-tag")).toBe(SEARCH_ROBOTS_DIRECTIVE);
    expect(await response.text()).toBe("ok");
  });

  it("mantiene il meta robots completo nella pagina radice", () => {
    const root = readFileSync("src/routes/__root.tsx", "utf8");
    expect(root).toContain('{ name: "robots", content: "noindex, nofollow, noarchive" }');
  });

  it("lascia leggere il noindex invece di bloccare tutto in robots.txt", () => {
    const robots = readFileSync("public/robots.txt", "utf8");
    expect(robots).toContain("Allow: /");
    expect(robots).not.toMatch(/^Disallow:/m);
  });
});
