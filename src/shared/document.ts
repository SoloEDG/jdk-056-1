export type Vec3 = { x: number; y: number; z: number };
export type ShapeKind = "ring" | "heart";

export type Formation = {
  id: string;
  name: string;
  kind: ShapeKind;
  center: Vec3;
  scale: number;
  hold: number;
};

export type TimeWindow = { min: number; max: number };
export type WindowName = "entry" | "gate" | "exit" | "arrival";
export type Lock = { drone: number; slot: number };

export type Box = {
  id: string;
  label: string;
  role: "building" | "wall";
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
};

export type CorridorConfig = {
  ceiling: number;
  axisZ: number;
  entryX: number;
  exitX: number;
  gateX: number;
  gate: { halfX: number; halfY: number; halfZ: number };
  wallHalfY: number;
  riseY: number;
  dropY: number;
  fanInset: number;
  mergeX: number;
  exitMergeX: number;
  windows: Record<WindowName, TimeWindow>;
  speed: number;
  spacing: number;
  minSeparation: number;
  minClearance: number;
  ceilingMargin: number;
  holdAfterArrival: number;
  showStart: number;
  locks: Lock[];
};

export type CorridorRoute = {
  drone: number;
  order: number;
  ringSlot: number;
  targetSlot: number;
  locked: boolean;
  points: Vec3[];
  cumulative: number[];
  length: number;
  gateDistance: number;
  entryDistance: number;
  exitDistance: number;
  depart: number;
  entry: number;
  gate: number;
  exit: number;
  arrive: number;
};

export type CorridorLeg = {
  kind: "corridor";
  routes: CorridorRoute[];
  start: number;
  end: number;
};

export type Scenario = {
  id: string;
  from: Formation;
  to: Formation;
  count: number;
  config: CorridorConfig;
  routes: CorridorRoute[];
  start: number;
  end: number;
};

export type ConflictKind = "formation" | "separation" | "obstacle" | "ceiling";

export type Conflict = {
  kind: ConflictKind;
  first: number;
  second: number;
  time: number;
  distance: number;
  segment: string;
  detail: string;
};

export type BlockerCode =
  | "throughput"
  | "entry-window"
  | "gate-window"
  | "exit-window"
  | "arrival-window"
  | "identity"
  | "separation"
  | "clearance"
  | "ceiling";

export type Blocker = {
  code: BlockerCode;
  segment: string;
  drones: number[];
  message: string;
};

export type CorridorMetrics = {
  minSeparation: number;
  separationDrones: [number, number] | null;
  separationTime: number;
  separationSegment: string;
  minClearance: number;
  clearanceLabel: string;
  clearancePoint: Vec3 | null;
  minCeilingMargin: number;
  ceilingDrone: number;
  peakSpeed: number;
  spans: Record<WindowName, [number, number]>;
  gateSpan: [number, number];
  separationProfile: { time: number; value: number }[];
};

export type CorridorSolution = {
  feasible: boolean;
  blockers: Blocker[];
  routes: CorridorRoute[];
  metrics: CorridorMetrics;
  start: number;
  end: number;
  config: CorridorConfig;
};
