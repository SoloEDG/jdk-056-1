import type { Box, CorridorConfig, Vec3 } from "../../../shared/document";

export function wallBoxes(config: CorridorConfig): Box[] {
  const x0 = config.gateX - config.gate.halfX;
  const x1 = config.gateX + config.gate.halfX;
  const { halfY, halfZ } = config.gate;
  const bottom = config.axisZ - halfZ;
  const top = config.axisZ + halfZ;
  const wall = config.wallHalfY;
  return [
    { id: "wall-below", label: "隔墙（窄门以下）", role: "wall", x0, x1, y0: -wall, y1: wall, z0: 0, z1: bottom },
    { id: "wall-above", label: "隔墙（窄门以上）", role: "wall", x0, x1, y0: -wall, y1: wall, z0: top, z1: config.ceiling },
    { id: "wall-south", label: "隔墙（窄门南框）", role: "wall", x0, x1, y0: -wall, y1: -halfY, z0: bottom, z1: top },
    { id: "wall-north", label: "隔墙（窄门北框）", role: "wall", x0, x1, y0: halfY, y1: wall, z0: bottom, z1: top },
  ];
}

export const buildings: Box[] = [
  { id: "T-01", label: "塔 T-01", role: "building", x0: -84, x1: -76, y0: -18, y1: -9, z0: 0, z1: 12 },
  { id: "T-02", label: "塔 T-02", role: "building", x0: -84, x1: -76, y0: 9, y1: 18, z0: 0, z1: 14 },
  { id: "T-03", label: "塔 T-03", role: "building", x0: -74, x1: -66, y0: -18, y1: -9, z0: 0, z1: 16 },
  { id: "T-04", label: "塔 T-04", role: "building", x0: -74, x1: -66, y0: 9, y1: 18, z0: 0, z1: 12 },
  { id: "T-05", label: "塔 T-05", role: "building", x0: -63, x1: -55, y0: -20, y1: -11, z0: 0, z1: 18 },
  { id: "T-06", label: "塔 T-06", role: "building", x0: -63, x1: -55, y0: 11, y1: 20, z0: 0, z1: 16 },
  { id: "T-07", label: "塔 T-07", role: "building", x0: -48, x1: -40, y0: -16, y1: -8, z0: 0, z1: 14 },
  { id: "T-08", label: "塔 T-08", role: "building", x0: -48, x1: -40, y0: 8, y1: 16, z0: 0, z1: 12 },
  { id: "T-09", label: "塔 T-09", role: "building", x0: -36, x1: -28, y0: -18, y1: -8, z0: 0, z1: 16 },
  { id: "T-10", label: "塔 T-10", role: "building", x0: -36, x1: -28, y0: 8, y1: 18, z0: 0, z1: 18 },
  { id: "T-11", label: "门西塔 T-11", role: "building", x0: -26, x1: -19, y0: -16, y1: -7, z0: 0, z1: 14 },
  { id: "T-12", label: "门西塔 T-12", role: "building", x0: -26, x1: -19, y0: 7, y1: 16, z0: 0, z1: 12 },
  { id: "T-13", label: "门东塔 T-13", role: "building", x0: 19, x1: 26, y0: -16, y1: -7, z0: 0, z1: 14 },
  { id: "T-14", label: "门东塔 T-14", role: "building", x0: 19, x1: 26, y0: 7, y1: 16, z0: 0, z1: 12 },
  { id: "T-15", label: "塔 T-15", role: "building", x0: 28, x1: 36, y0: -18, y1: -8, z0: 0, z1: 16 },
  { id: "T-16", label: "塔 T-16", role: "building", x0: 28, x1: 36, y0: 8, y1: 18, z0: 0, z1: 18 },
  { id: "T-17", label: "塔 T-17", role: "building", x0: 40, x1: 48, y0: -16, y1: -8, z0: 0, z1: 14 },
  { id: "T-18", label: "塔 T-18", role: "building", x0: 40, x1: 48, y0: 8, y1: 16, z0: 0, z1: 12 },
  { id: "T-19", label: "塔 T-19", role: "building", x0: 55, x1: 63, y0: -20, y1: -11, z0: 0, z1: 18 },
  { id: "T-20", label: "塔 T-20", role: "building", x0: 55, x1: 63, y0: 11, y1: 20, z0: 0, z1: 16 },
  { id: "T-21", label: "塔 T-21", role: "building", x0: 66, x1: 74, y0: -18, y1: -9, z0: 0, z1: 16 },
  { id: "T-22", label: "塔 T-22", role: "building", x0: 66, x1: 74, y0: 9, y1: 18, z0: 0, z1: 12 },
  { id: "T-23", label: "塔 T-23", role: "building", x0: 76, x1: 84, y0: -18, y1: -9, z0: 0, z1: 12 },
  { id: "T-24", label: "塔 T-24", role: "building", x0: 76, x1: 84, y0: 9, y1: 18, z0: 0, z1: 14 },
];

export function obstacleBoxes(config: CorridorConfig): Box[] {
  return [...buildings, ...wallBoxes(config)];
}

export function boxDistance(point: Vec3, box: Box) {
  const dx = Math.max(box.x0 - point.x, 0, point.x - box.x1);
  const dy = Math.max(box.y0 - point.y, 0, point.y - box.y1);
  const dz = Math.max(box.z0 - point.z, 0, point.z - box.z1);
  return Math.hypot(dx, dy, dz);
}

export function pointClearance(point: Vec3, config: CorridorConfig) {
  let distance = Infinity;
  let label = "";
  for (const box of obstacleBoxes(config)) {
    const value = boxDistance(point, box);
    if (value < distance) {
      distance = value;
      label = box.label;
    }
  }
  return { distance, label };
}

export const distance = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

export const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  z: a.z + (b.z - a.z) * t,
});
