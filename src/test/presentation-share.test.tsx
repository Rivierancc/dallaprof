import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PresentationShare } from "@/components/presentation-share";

afterEach(() => { cleanup(); Reflect.deleteProperty(navigator, "clipboard"); vi.restoreAllMocks(); });

describe("Condivisione presentazione", () => {
  it("copia l'indirizzo completo del locale scelto dal Super Admin", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    render(<PresentationShare slug="damario" />);
    fireEvent.click(screen.getByRole("button", { name: "Presentazione" }));
    fireEvent.click(screen.getByRole("button", { name: "Copia link" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/damario/presentazione`));
  });
});