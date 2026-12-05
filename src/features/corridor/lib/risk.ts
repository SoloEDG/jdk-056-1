import type { Conflict, CorridorConfig, CorridorSolution, Formation, Vec3 } from "../../../shared/document";
import { shapePoints } from "../../formations/lib/shapePoints";
import { distance, obstacleBoxes, boxDistance } from "../model/geometry";
import { positionAt, segmentNameAt } from "./route";

export function collectConflicts(
  solution: CorridorSolution,
  from: Formation,
  to: Formation,
  count: number,
  config: CorridorConfig,
): Conflict[] {
  const conflicts: Conflict[] = [];

  // 1. Formation-internal spacing, using the same sampling as the solver.
  for (const formation of [
    { label: "光环", points: shapePoints(from, count) },
    { label: "心形", points: shapePoints(to, count) },
  ]) {
    for (let i = 0; i < formation.points.length; i++)
      for (let j = i + 1; j < formation.points.length; j++) {
        const value = distance(formation.points[i], formation.points[j]);
        if (value < config.minSeparation)
          conflicts.push({
            kind: "formation",
            first: i,
            second: j,
            time: NaN,
            distance: value,
            segment: formation.label,
            detail: `${formation.label}静止编队内 #${i + 1}/#${j + 1} 仅 ${value.toFixed(2)} m`,
          });
      }
  }

  // 2. Pairwise separation along the corridor. Keep only each pair's worst moment
  // so the risk list reads as incidents rather than thousands of samples.
  const step = 0.05;
  const worstPairs = new Map<string, { first: number; second: number; time: number; value: number }>();
  for (let time = solution.start; time <= solution.end + 1e-9; time += step) {
    const positions = solution.routes.map((route) => positionAt(route, time, config));
    for (let i = 0; i < positions.length; i++)
      for (let j = i + 1; j < positions.length; j++) {
        const value = distance(positions[i], positions[j]);
        if (value >= config.minSeparation) continue;
        const a = solution.routes[i].drone;
        const b = solution.routes[j].drone;
        const key = `${a}-${b}`;
        const existing = worstPairs.get(key);
        if (!existing || value < existing.value)
          worstPairs.set(key, { first: a, second: b, time, value });
      }
  }
  for (const item of worstPairs.values()) {
    const culprit = solution.routes[item.first];
    const segment = segmentNameAt(culprit, item.time, config);
    conflicts.push({
      kind: "separation",
      first: item.first,
      second: item.second,
      time: item.time,
      distance: item.value,
      segment,
      detail: `#${item.first + 1} 与 #${item.second + 1} 在${segment}最近 ${item.value.toFixed(2)} m`,
    });
  }

  // 3. Obstacle and ceiling margins, one worst entry per drone/box and per drone/ceiling.
  const worstObstacle = new Map<string, { time: number; value: number; label: string; point: Vec3 }>();
  const worstCeiling = new Map<number, { time: number; value: number; point: Vec3 }>();
  for (const route of solution.routes) {
    for (let index = 1; index < route.points.length; index++) {
      const a = route.points[index - 1];
      const b = route.points[index];
      const length = distance(a, b);
      const samples = Math.max(1, Math.ceil(length / 0.4));
      for (let sample = 0; sample <= samples; sample++) {
        const t = sample / samples;
        const point: Vec3 = {
          x: a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t,
          z: a.z + (b.z - a.z) * t,
        };
        const time =
          route.depart +
          (route.cumulative[index - 1] + (route.cumulative[index] - route.cumulative[index - 1]) * t) /
            config.speed;
        for (const box of obstacleBoxes(config)) {
          const value = boxDistance(point, box);
          if (value >= config.minClearance) continue;
          const key = `${route.drone}-${box.id}`;
          const existing = worstObstacle.get(key);
          if (!existing || value < existing.value)
            worstObstacle.set(key, { time, value, label: box.label, point });
        }
        const margin = config.ceiling - point.z;
        if (margin < config.ceilingMargin) {
          const existing = worstCeiling.get(route.drone);
          if (!existing || margin < existing.value) worstCeiling.set(route.drone, { time, value: margin, point });
        }
      }
    }
  }
  for (const [key, item] of worstObstacle)
    conflicts.push({
      kind: "obstacle",
      first: Number(key.split("-")[0]),
      second: Number(key.split("-")[0]),
      time: item.time,
      distance: item.value,
      segment: item.label,
      detail: `#${Number(key.split("-")[0]) + 1} 距${item.label}最近 ${item.value.toFixed(2)} m`,
    });
  const ceilings = [...worstCeiling.entries()]
    .sort((a, b) => a[1].value - b[1].value)
    .slice(0, 6);
  for (const [drone, item] of ceilings)
    conflicts.push({
      kind: "ceiling",
      first: drone,
      second: drone,
      time: item.time,
      distance: item.value,
      segment: "限高面",
      detail: `#${drone + 1} 距限高面最近 ${item.value.toFixed(1)} m`,
    });
  return conflicts.sort((a, b) => (Number.isFinite(a.time) && Number.isFinite(b.time) ? a.time - b.time : 0));
}
