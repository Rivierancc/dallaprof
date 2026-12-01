import { MAIN_VENUE, slugFromPath } from "@/lib/venue";

// Local workspace only: never represents the fiscal register's status.
export function cashWorkspaceKey(path: string): string {
  return `cash-workspace:${slugFromPath(path) ?? MAIN_VENUE}`;
}

export function readCashWorkspace(value: string | null): boolean {
  return value === "open";
}

export function completedCashSlide(value: number): boolean {
  return value === 100;
}