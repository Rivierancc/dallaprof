import { act, cleanup, fireEvent, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useDisplayAudio } from "@/hooks/use-display-audio";

const audio = vi.hoisted(() => ({ ready: false, unlock: vi.fn() }));
vi.mock("@/lib/sounds", () => ({ audioReady: () => audio.ready, unlockAudio: audio.unlock }));
afterEach(() => { cleanup(); audio.ready = false; audio.unlock.mockReset(); });

it("attiva la suoneria all’apertura senza richiedere un tocco quando il browser lo consente", async () => {
  audio.unlock.mockImplementation(async () => { audio.ready = true; return true; });
  const { result } = renderHook(() => useDisplayAudio());
  await waitFor(() => expect(result.current).toBe(true));
  expect(audio.unlock).toHaveBeenCalledTimes(1);
});

it("riprova al primo tocco se il browser ha bloccato l’avvio automatico", async () => {
  audio.unlock.mockResolvedValue(false);
  const { result } = renderHook(() => useDisplayAudio());
  await act(async () => {});
  expect(result.current).toBe(false);
  expect(audio.unlock).toHaveBeenCalledTimes(1);
  audio.unlock.mockImplementation(async () => { audio.ready = true; return true; });
  fireEvent.pointerDown(window);
  await waitFor(() => expect(result.current).toBe(true));
  expect(audio.unlock).toHaveBeenCalledTimes(2);
});

it("rimuove l’ascolto dei tocchi quando si esce dal display", async () => {
  audio.unlock.mockResolvedValue(false);
  const { unmount } = renderHook(() => useDisplayAudio());
  await act(async () => {});
  unmount();
  fireEvent.pointerDown(window);
  expect(audio.unlock).toHaveBeenCalledTimes(1);
});