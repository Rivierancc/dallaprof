import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DeviceInstallShare } from "@/components/device-install-share";

describe("condivisione della postazione", () => {
  it("copia il link Cassa del locale selezionato senza PIN", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    render(<DeviceInstallShare venue={{ slug: "iemme", name: "Iemme System", mode: "both", cash_mode: "alongside", invoice_mode: "off" }} />);
    fireEvent.click(screen.getByRole("button", { name: "Configura nuovi dispositivi" }));
    fireEvent.click(screen.getAllByRole("button", { name: "Copia link" })[0] ?? document.body);
    expect(writeText).toHaveBeenCalledWith(new URL("/iemme/installa/cassa", window.location.origin).href);
  });
});