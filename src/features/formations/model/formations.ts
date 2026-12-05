import type { Formation } from "../../../shared/document";

export const ringFormation: Formation = {
  id: "ring",
  name: "序幕 · 光环",
  kind: "ring",
  center: { x: -45, y: 0, z: 48 },
  scale: 25,
  hold: 4,
};

export const heartFormation: Formation = {
  id: "heart",
  name: "相遇 · 心形",
  kind: "heart",
  center: { x: 45, y: 0, z: 52 },
  scale: 25,
  hold: 5,
};

export const formations: Formation[] = [ringFormation, heartFormation];
