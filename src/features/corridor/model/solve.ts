import type {
  Blocker,
  CorridorConfig,
  CorridorMetrics,
  CorridorRoute,
  CorridorSolution,
  Formation,
  Lock,
  Vec3,
  WindowName,
} from "../../../shared/document";
import { shapePoints } from "../../formations/lib/shapePoints";
import { distance, lerp, pointClearance } from "./geometry";
import { WINDOW_LABELS, WINDOW_ORDER } from "./config";
import { assignSlots } from "./assign";
import { positionAt, segmentNameAt } from "../lib/route";

export type Objective = "earliest" | "latest" | "balanced";

type Draft = {
  drone: number;
  targetSlot: number;
  points: Vec3[];
  cumulative: number[];
  length: number;
  gateDistance: number;
  entryDistance: number;
  exitDistance: number;
};

export function routePoints(start: Vec3, target: Vec3, config: CorridorConfig): Vec3[] {
  const rise: Vec3 = { x: start.x, y: config.riseY, z: start.z };
  const merge: Vec3 = { x: config.mergeX, y: 0, z: config.axisZ };
  const gate: Vec3 = { x: config.gateX, y: 0, z: config.axisZ };
  const exitMerge: Vec3 = { x: config.exitMergeX, y: 0, z: config.axisZ };
  const drop: Vec3 = {
    x: config.exitX + (target.x - config.exitX) * config.fanInset,
    y: config.dropY,
    z: target.z,
  };
  return [start, rise, merge, gate, exitMerge, drop, target];
}

function cumulativeOf(points: Vec3[]) {
  const cumulative = [0];
  for (let index = 1; index < points.length; index++)
    cumulative.push(cumulative[index - 1] + distance(points[index - 1], points[index]));
  return cumulative;
}

function crossingDistance(points: Vec3[], cumulative: number[], value: number) {
  for (let index = 1; index < points.length; index++) {
    const a = points[index - 1];
    const b = points[index];
    if ((a.x < value && b.x >= value) || (a.x >= value && b.x < value)) {
      const span = b.x - a.x || 1;
      return cumulative[index - 1] + Math.abs((value - a.x) / span) * (cumulative[index] - cumulative[index - 1]);
    }
  }
  return null;
}

function gateWindow(draft: Draft, config: CorridorConfig, earliestDeparture: number) {
  const v = config.speed;
  let lo = -Infinity;
  let hi = Infinity;
  let loWhy: WindowName = "gate";
  let hiWhy: WindowName = "gate";
  for (const name of WINDOW_ORDER) {
    const window = config.windows[name];
    const offset =
      name === "entry"
        ? (draft.entryDistance - draft.gateDistance) / v
        : name === "gate"
          ? 0
          : name === "exit"
            ? (draft.exitDistance - draft.gateDistance) / v
            : (draft.length - draft.gateDistance) / v;
    const min = window.min - offset;
    const max = window.max - offset;
    if (min > lo) {
      lo = min;
      loWhy = name;
    }
    if (max < hi) {
      hi = max;
      hiWhy = name;
    }
  }
  const departure = earliestDeparture + draft.gateDistance / v;
  if (departure > lo) {
    lo = departure;
    loWhy = "gate";
  }
  return { lo, hi, loWhy, hiWhy };
}

function verifyLocks(locks: Lock[], routes: CorridorRoute[], count: number): Blocker[] {
  const blockers: Blocker[] = [];
  for (const lock of locks) {
    const route = routes.find((item) => item.drone === lock.drone);
    if (!route) continue;
    if (route.targetSlot !== lock.slot)
      blockers.push({
        code: "identity",
        segment: "身份锁定",
        drones: [lock.drone],
        message: `#${lock.drone + 1} 锁定目标槽位 ${lock.slot + 1}，但通道把它安排到了槽位 ${route.targetSlot + 1}，身份约束未满足`,
      });
  }
  return blockers;
}

function checkLocks(locks: Lock[], count: number): Blocker[] {
  const blockers: Blocker[] = [];
  const drones = new Set<number>();
  const slots = new Set<number>();
  for (const lock of locks) {
    if (lock.drone < 0 || lock.drone >= count || lock.slot < 0 || lock.slot >= count) {
      blockers.push({
        code: "identity",
        segment: "身份锁定",
        drones: [lock.drone],
        message: `锁定项 #${lock.drone + 1} → 槽位 ${lock.slot + 1} 超出本场 ${count} 架飞机的编号范围`,
      });
      continue;
    }
    if (drones.has(lock.drone))
      blockers.push({
        code: "identity",
        segment: "身份锁定",
        drones: [lock.drone],
        message: `#${lock.drone + 1} 被锁定到多个目标槽位，同一架飞机不可能两处到位`,
      });
    if (slots.has(lock.slot))
      blockers.push({
        code: "identity",
        segment: "身份锁定",
        drones: [lock.drone],
        message: `目标槽位 ${lock.slot + 1} 被两架飞机同时锁定，通道无法把同一槽位分配给两架飞机`,
      });
    drones.add(lock.drone);
    slots.add(lock.slot);
  }
  return blockers;
}

export function solveCorridor(
  from: Formation,
  to: Formation,
  count: number,
  config: CorridorConfig,
  objective: Objective = "balanced",
  earliestDeparture = config.showStart,
): CorridorSolution {
  const starts = shapePoints(from, count);
  const targets = shapePoints(to, count);
  const identity = checkLocks(config.locks, count);
  const map = assignSlots(starts, targets, config.locks);
  const v = config.speed;
  const gap = config.spacing / v;

  const drafts: Draft[] = [];
  for (let drone = 0; drone < count; drone++) {
    const points = routePoints(starts[drone], targets[map[drone]], config);
    const cumulative = cumulativeOf(points);
    const gateDistance = cumulative[3];
    drafts.push({
      drone,
      targetSlot: map[drone],
      points,
      cumulative,
      length: cumulative.at(-1)!,
      gateDistance,
      entryDistance: crossingDistance(points, cumulative, config.entryX) ?? gateDistance,
      exitDistance: crossingDistance(points, cumulative, config.exitX) ?? gateDistance,
    });
  }

  const fanLength = (draft: Draft) =>
    distance({ x: config.exitX, y: config.dropY, z: config.axisZ }, draft.points.at(-1)!);
  const order = [...drafts].sort((a, b) => fanLength(b) - fanLength(a) || a.drone - b.drone);
  const rank = new Map(order.map((draft, index) => [draft.drone, index]));

  const bounds = new Map(
    drafts.map((draft) => [draft.drone, gateWindow(draft, config, earliestDeparture)]),
  );
  let lo = -Infinity;
  let hi = Infinity;
  let loWhy: WindowName = "gate";
  let hiWhy: WindowName = "gate";
  for (const draft of drafts) {
    const r = rank.get(draft.drone)!;
    const bound = bounds.get(draft.drone)!;
    if (bound.lo - r * gap > lo) {
      lo = bound.lo - r * gap;
      loWhy = bound.loWhy;
    }
    if (bound.hi - r * gap < hi) {
      hi = bound.hi - r * gap;
      hiWhy = bound.hiWhy;
    }
  }

  const throughput = lo > hi;
  const T0 = throughput
    ? Math.max(lo, config.showStart)
    : objective === "earliest"
      ? lo
      : objective === "latest"
        ? hi
        : (lo + hi) / 2;

  const routes: CorridorRoute[] = drafts.map((draft) => {
    const r = rank.get(draft.drone)!;
    const gate = T0 + r * gap;
    const depart = gate - draft.gateDistance / v;
    const entry = gate + (draft.entryDistance - draft.gateDistance) / v;
    const exit = gate + (draft.exitDistance - draft.gateDistance) / v;
    const arrive = gate + (draft.length - draft.gateDistance) / v;
    return {
      drone: draft.drone,
      order: r + 1,
      ringSlot: draft.drone,
      targetSlot: draft.targetSlot,
      locked: config.locks.some((lock) => lock.drone === draft.drone),
      points: draft.points,
      cumulative: draft.cumulative,
      length: draft.length,
      gateDistance: draft.gateDistance,
      entryDistance: draft.entryDistance,
      exitDistance: draft.exitDistance,
      depart,
      entry,
      gate,
      exit,
      arrive,
    };
  });

  const start = Math.min(...routes.map((route) => route.depart));
  const end = Math.max(...routes.map((route) => route.arrive));
  const metrics = inspect(routes, config, start, end);
  const identityCheck = verifyLocks(config.locks, routes, count);

  const blockers: Blocker[] = [...identity, ...identityCheck];
  if (throughput) {
    const misses = routes
      .map((route) => {
        const bound = bounds.get(route.drone)!;
        const overshoot = route.gate < bound.lo ? bound.lo - route.gate : route.gate > bound.hi ? route.gate - bound.hi : 0;
        const late = route.gate > bound.hi;
        return { drone: route.drone, overshoot, why: late ? bound.hiWhy : bound.loWhy };
      })
      .filter((item) => item.overshoot > 0);
    const worst = misses.reduce((a, b) => (a.overshoot > b.overshoot ? a : b));
    const width = misses.length;
    const lockedMisses = misses.filter((item) => config.locks.some((lock) => lock.drone === item.drone));
    blockers.push({
      code: "throughput",
      segment: "窄门穿越",
      drones: misses.slice(0, 6).map((item) => item.drone),
      message:
        hi - lo >= 0
          ? `窄门 ${(config.gate.halfY * 2).toFixed(1)}×${(config.gate.halfZ * 2).toFixed(1)} m，${count} 架按 ${config.spacing} m 间距整队通过需 ${((count - 1) * gap).toFixed(1)} s，但四段窗口只留出 ${(hi - lo).toFixed(1)} s；${width} 架卡在${WINDOW_LABELS[worst.why]}，最大缺口 ${worst.overshoot.toFixed(1)} s`
          : loWhy === hiWhy
            ? `窄门 ${(config.gate.halfY * 2).toFixed(1)}×${(config.gate.halfZ * 2).toFixed(1)} m，${count} 架按 ${config.spacing} m 间距整队通过需 ${((count - 1) * gap).toFixed(1)} s，而${WINDOW_LABELS[loWhy]}窗口只给了 ${Math.max(0, config.windows[loWhy].max - config.windows[loWhy].min).toFixed(1)} s；${width} 架卡在${WINDOW_LABELS[worst.why]}，整段被卡在窄门吞吐${lockedMisses.length ? `，其中 ${lockedMisses.length} 架是锁定身份的飞机（如 #${lockedMisses[0].drone + 1}），无法靠改派目标绕开` : ""}`
            : `窄门 ${(config.gate.halfY * 2).toFixed(1)}×${(config.gate.halfZ * 2).toFixed(1)} m，${count} 架按 ${config.spacing} m 间距整队通过需 ${((count - 1) * gap).toFixed(1)} s；但${WINDOW_LABELS[loWhy]}窗口把起飞时间往后推、${WINDOW_LABELS[hiWhy]}窗口又要求整队提前通过，两者相差 ${Math.abs(hi - lo).toFixed(1)} s 无法调和，${width} 架卡在${WINDOW_LABELS[worst.why]}${lockedMisses.length ? `（其中 ${lockedMisses.length} 架是锁定身份的飞机，例如 #${lockedMisses[0].drone + 1}，它们不能靠改派目标避开，只能放宽窗口或解除锁定）` : ""}`,
    });
  } else {
    for (const name of WINDOW_ORDER) {
      const [from, to] = metrics.spans[name];
      const window = config.windows[name];
      if (name === "arrival" && to > window.max + 1e-6)
        blockers.push({
          code: "arrival-window",
          segment: "到位",
          drones: [],
          message: `最后到位 ${to.toFixed(1)} s 晚于规定 ${window.max} s，后续图案会错过到位窗口`,
        });
      if (name !== "arrival" && from < window.min - 1e-6)
        blockers.push({
          code: `${name}-window` as Blocker["code"],
          segment: WINDOW_LABELS[name],
          drones: [],
          message: `${WINDOW_LABELS[name]}最早 ${from.toFixed(1)} s 早于规定 ${window.min} s`,
        });
      if (name !== "arrival" && to > window.max + 1e-6)
        blockers.push({
          code: `${name}-window` as Blocker["code"],
          segment: WINDOW_LABELS[name],
          drones: [],
          message: `${WINDOW_LABELS[name]}最晚 ${to.toFixed(1)} s 晚于规定 ${window.max} s`,
        });
    }
  }
  if (metrics.minSeparation + 1e-6 < config.minSeparation && metrics.separationDrones)
    blockers.push({
      code: "separation",
      segment: metrics.separationSegment,
      drones: [metrics.separationDrones[0], metrics.separationDrones[1]],
      message: `#${metrics.separationDrones[0] + 1} 与 #${metrics.separationDrones[1] + 1} 在${metrics.separationSegment}最近仅 ${metrics.minSeparation.toFixed(2)} m，低于 ${config.minSeparation} m`,
    });
  if (metrics.minClearance + 1e-6 < config.minClearance)
    blockers.push({
      code: "clearance",
      segment: metrics.clearanceLabel,
      drones: [],
      message: `航线距${metrics.clearanceLabel}仅 ${metrics.minClearance.toFixed(2)} m，低于 ${config.minClearance} m 余量`,
    });
  if (metrics.minCeilingMargin + 1e-6 < config.ceilingMargin)
    blockers.push({
      code: "ceiling",
      segment: "限高面",
      drones: [metrics.ceilingDrone],
      message:
        metrics.minCeilingMargin < 0
          ? `#${metrics.ceilingDrone + 1} 的航线/币位最高点比 ${config.ceiling} m 限高面还高 ${Math.abs(metrics.minCeilingMargin).toFixed(1)} m；需要抬升限高、降低编队高度或压低爬升顶`
          : `#${metrics.ceilingDrone + 1} 距 ${config.ceiling} m 限高面仅 ${metrics.minCeilingMargin.toFixed(1)} m，低于 ${config.ceilingMargin} m 余量`,
    });

  return { feasible: blockers.length === 0, blockers, routes, metrics, start, end, config };
}

export function inspect(
  routes: CorridorRoute[],
  config: CorridorConfig,
  start: number,
  end: number,
): CorridorMetrics {
  const step = 0.05;
  let minSeparation = Infinity;
  let separationDrones: [number, number] | null = null;
  let separationTime = 0;
  const profile: { time: number; value: number }[] = [];
  for (let time = start; time <= end + 1e-9; time += step) {
    const positions = routes.map((route) => positionAt(route, time, config));
    let closest = Infinity;
    let pair: [number, number] | null = null;
    for (let i = 0; i < positions.length; i++)
      for (let j = i + 1; j < positions.length; j++) {
        const value = distance(positions[i], positions[j]);
        if (value < closest) {
          closest = value;
          pair = [routes[i].drone, routes[j].drone];
        }
      }
    if (closest < minSeparation) {
      minSeparation = closest;
      separationDrones = pair;
      separationTime = time;
    }
    profile.push({ time, value: closest });
  }

  let minClearance = Infinity;
  let clearanceLabel = "";
  let clearancePoint: Vec3 | null = null;
  let minCeilingMargin = Infinity;
  let ceilingDrone = 0;
  for (const route of routes) {
    for (let index = 1; index < route.points.length; index++) {
      const a = route.points[index - 1];
      const b = route.points[index];
      const samples = Math.max(1, Math.ceil(distance(a, b) / 0.25));
      for (let sample = 0; sample <= samples; sample++) {
        const point = lerp(a, b, sample / samples);
        const result = pointClearance(point, config);
        if (result.distance < minClearance) {
          minClearance = result.distance;
          clearanceLabel = result.label;
          clearancePoint = point;
        }
        const margin = config.ceiling - point.z;
        if (margin < minCeilingMargin) {
          minCeilingMargin = margin;
          ceilingDrone = route.drone;
        }
      }
    }
  }

  const spans = spansOf(routes);
  const culprit = separationDrones ? routes.find((route) => route.drone === separationDrones![0]) : null;

  return {
    minSeparation,
    separationDrones,
    separationTime,
    separationSegment: culprit ? segmentNameAt(culprit, separationTime, config) : "",
    minClearance,
    clearanceLabel,
    clearancePoint,
    minCeilingMargin,
    ceilingDrone,
    peakSpeed: config.speed,
    spans,
    gateSpan: [
      Math.min(...routes.map((route) => route.gate)),
      Math.max(...routes.map((route) => route.gate)),
    ],
    separationProfile: profile,
  };
}

export function spansOf(routes: CorridorRoute[]): Record<WindowName, [number, number]> {
  const span = (key: "entry" | "gate" | "exit" | "arrive"): [number, number] => [
    Math.min(...routes.map((route) => route[key])),
    Math.max(...routes.map((route) => route[key])),
  ];
  return { entry: span("entry"), gate: span("gate"), exit: span("exit"), arrival: span("arrive") };
}


