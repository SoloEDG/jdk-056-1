import type { CorridorConfig, TimeWindow, WindowName } from "../../../shared/document";

export const WINDOW_LABELS: Record<WindowName, string> = {
  entry: "入口",
  gate: "窄门",
  exit: "出口",
  arrival: "到位",
};

export const WINDOW_ORDER: WindowName[] = ["entry", "gate", "exit", "arrival"];

export const defaultConfig: CorridorConfig = {
  ceiling: 80,
  axisZ: 46,
  entryX: -15,
  exitX: 15,
  gateX: 0,
  gate: { halfX: 1.6, halfY: 3.2, halfZ: 3.5 },
  wallHalfY: 60,
  riseY: 14,
  dropY: 1.5,
  fanInset: 0.25,
  mergeX: -4,
  exitMergeX: 4,
  windows: {
    entry: { min: 0, max: 96 },
    gate: { min: 4, max: 104 },
    exit: { min: 6, max: 112 },
    arrival: { min: 12, max: 124 },
  },
  speed: 6,
  spacing: 8,
  minSeparation: 2,
  minClearance: 1.5,
  ceilingMargin: 2,
  holdAfterArrival: 5,
  showStart: 2,
  locks: [
    { drone: 0, slot: 0 },
    { drone: 10, slot: 10 },
    { drone: 20, slot: 20 },
    { drone: 30, slot: 30 },
  ],
};

export const MAX_LOCKS = 4;

export function sanitizeWindow(window: TimeWindow): TimeWindow {
  const min = Math.max(0, Math.min(window.min, window.max));
  const max = Math.min(200, Math.max(window.min, window.max));
  return { min, max };
}
