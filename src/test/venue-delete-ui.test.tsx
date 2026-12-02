import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const mocks = vi.hoisted(() => ({ remove: vi.fn(), invalidation: vi.fn().mockResolvedValue(undefined), deleted: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => mocks.remove }));
vi.mock("@tanstack/react-router", () => ({ useRouter: () => ({ invalidate: vi.fn() }) }));
vi.mock("@tanstack/react-query", () => ({ useQueryClient: () => ({ removeQueries: vi.fn(), invalidateQueries: mocks.invalidation }) }));
vi.mock("@/lib/license.functions", () => ({ deleteVenue: vi.fn() }));
import { VenueDelete } from "@/components/venue-delete";

afterEach(() => { cleanup(); vi.clearAllMocks(); });
describe("Conferma eliminazione locale", () => {
  const props = { venueId: "12345678-1234-1234-1234-123456789012", name: "Da Mario", protectedVenue: false, onDeleted: mocks.deleted };
  it("non invia nulla con nome incompleto o annullando la conferma", () => {
    render(<VenueDelete {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Elimina locale" }));
    fireEvent.change(screen.getByLabelText("Nome del locale per confermare"), { target: { value: "Mario" } });
    fireEvent.change(screen.getByLabelText("Password Master per eliminare"), { target: { value: "test-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Elimina definitivamente" }));
    expect(mocks.remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Annulla" }));
    expect(mocks.deleted).not.toHaveBeenCalled();
  });
  it("invia il locale scelto solo con entrambe le conferme e aggiorna l’elenco dopo successo", async () => {
    mocks.remove.mockResolvedValue({ ok: true });
    render(<VenueDelete {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Elimina locale" }));
    fireEvent.change(screen.getByLabelText("Nome del locale per confermare"), { target: { value: "Da Mario" } });
    fireEvent.change(screen.getByLabelText("Password Master per eliminare"), { target: { value: "test-password" } });
    fireEvent.click(screen.getByRole("button", { name: "Elimina definitivamente" }));
    await waitFor(() => expect(mocks.deleted).toHaveBeenCalledOnce());
    expect(mocks.remove).toHaveBeenCalledWith({ data: { venueId: props.venueId, confirmationName: "Da Mario", password: "test-password" } });
    expect(mocks.invalidation).toHaveBeenCalledWith({ queryKey: ["venues"] });
  });
  it("impedisce l’apertura per il locale principale", () => {
    render(<VenueDelete {...props} protectedVenue />);
    fireEvent.click(screen.getByRole("button", { name: "Elimina locale" }));
    expect(mocks.remove).not.toHaveBeenCalled();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });
});