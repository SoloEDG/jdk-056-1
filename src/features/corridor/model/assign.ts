import type { Lock, Vec3 } from "../../../shared/document";

/**
 * Nearest-first drone/slot matching. Locks are honoured exactly: a locked
 * drone never moves and its slot is never offered to anyone else.
 */
export function assignSlots(starts: Vec3[], targets: Vec3[], locks: Lock[]) {
  const count = starts.length;
  const map = new Array<number>(count).fill(-1);
  const usedSlots = new Set<number>();
  const lockedDrones = new Set<number>();
  for (const lock of locks) {
    if (lock.drone < 0 || lock.drone >= count || lock.slot < 0 || lock.slot >= count) continue;
    map[lock.drone] = lock.slot;
    usedSlots.add(lock.slot);
    lockedDrones.add(lock.drone);
  }
  const freeDrones: number[] = [];
  for (let drone = 0; drone < count; drone++) if (!lockedDrones.has(drone)) freeDrones.push(drone);
  const freeSlots: number[] = [];
  for (let slot = 0; slot < count; slot++) if (!usedSlots.has(slot)) freeSlots.push(slot);
  const candidates: [number, number, number][] = [];
  for (const drone of freeDrones)
    for (const slot of freeSlots) {
      const a = starts[drone];
      const b = targets[slot];
      candidates.push([drone, slot, Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)]);
    }
  candidates.sort((a, b) => a[2] - b[2]);
  const chosenDrones = new Set<number>();
  const chosenSlots = new Set<number>();
  for (const [drone, slot] of candidates) {
    if (chosenDrones.has(drone) || chosenSlots.has(slot)) continue;
    map[drone] = slot;
    chosenDrones.add(drone);
    chosenSlots.add(slot);
  }
  return map;
}
