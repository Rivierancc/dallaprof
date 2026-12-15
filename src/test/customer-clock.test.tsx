import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Clock } from "@/components/customer-session";

vi.mock("@/lib/menu.functions", () => ({ getLanguages: async () => ["IT"] }));
afterEach(() => vi.restoreAllMocks());

describe("Totem refresh gesture", () => {
  it("refreshes only on the fifth rapid time tap without triggering exit", () => {
    const onRefresh = vi.fn();
    const onTap = vi.fn();
    vi.spyOn(Date, "now").mockReturnValue(1000);
    render(<Clock onTap={onTap} onRefresh={onRefresh} />);
    const clock = screen.getByRole("button", { name: /^Orologio$/ });
    for (let i = 0; i < 4; i++) fireEvent.click(clock);
    expect(onRefresh).not.toHaveBeenCalled();
    fireEvent.click(clock);
    expect(onRefresh).toHaveBeenCalledOnce();
    expect(onTap).not.toHaveBeenCalled();
    fireEvent.click(clock);
    expect(onRefresh).toHaveBeenCalledOnce();
  });

  it("discards time taps older than two seconds", () => {
    const onRefresh = vi.fn();
    const now = vi.spyOn(Date, "now").mockReturnValue(1000);
    render(<Clock onTap={vi.fn()} onRefresh={onRefresh} />);
    const clock = screen.getByRole("button", { name: /^Orologio$/ });
    for (let i = 0; i < 4; i++) fireEvent.click(clock);
    now.mockReturnValue(3001);
    fireEvent.click(clock);
    expect(onRefresh).not.toHaveBeenCalled();
    for (let i = 0; i < 4; i++) fireEvent.click(clock);
    expect(onRefresh).toHaveBeenCalledOnce();
  });

  it("keeps date taps separate from page reload", () => {
    const onRefresh = vi.fn();
    const onTap = vi.fn();
    render(<Clock onTap={onTap} onRefresh={onRefresh} />);
    const date = screen.getByRole("button", { name: /^Accesso uscita chiosco$/ });
    for (let i = 0; i < 5; i++) fireEvent.click(date);
    expect(onTap).toHaveBeenCalledTimes(5);
    expect(onRefresh).not.toHaveBeenCalled();
  });
});