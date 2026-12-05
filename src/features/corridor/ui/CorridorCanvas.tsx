import { useEffect, useMemo, useState } from "react";
import type { CorridorConfig, CorridorSolution, Formation, Vec3 } from "../../../shared/document";
import { distance, obstacleBoxes, pointClearance } from "../model/geometry";
import { positionAt } from "../lib/route";

type Mode = "side" | "top";

function makeProjector(mode: Mode) {
  if (mode === "top")
    return (point: Vec3) => ({ x: 40 + (point.x + 95) * 4.2, y: 560 - (point.z - 10) * 7.0 });
  return (point: Vec3) => ({
    x: 450 + point.x * 4.1 + point.y * 2.2,
    y: 470 - point.z * 4.6 - point.y * 1.1,
  });
}

export function CorridorCanvas({
  solution,
  draft,
  dirty,
  from,
  to,
  count,
  time,
}: {
  solution: CorridorSolution;
  draft: CorridorSolution;
  dirty: boolean;
  from: Formation;
  to: Formation;
  count: number;
  time: number;
}) {
  const [mode, setMode] = useState<Mode>("side");
  const [overlay, setOverlay] = useState(true);
  const projector = useMemo(() => makeProjector(mode), [mode]);

  useEffect(() => {
    const canvas = document.getElementById("corridor-canvas") as HTMLCanvasElement | null;
    if (!canvas) return;
    canvas.width = 900;
    canvas.height = 600;
    const context = canvas.getContext("2d")!;
    const config = solution.config;
    const p = projector;

    context.fillStyle = "#0b1222";
    context.fillRect(0, 0, 900, 600);
    for (let star = 0; star < 150; star++) {
      context.fillStyle = "rgba(199,214,255,.20)";
      context.fillRect((star * 127.7) % 900, (star * 79.3) % 430, 1, 1);
    }

    // ground grid
    context.strokeStyle = "#22304e";
    context.lineWidth = 1;
    for (let x = -100; x <= 100; x += 10) {
      const a = p({ x, y: 0, z: 0 });
      const b = p({ x, y: 0, z: 60 });
      context.beginPath();
      context.moveTo(a.x, a.y);
      context.lineTo(b.x, b.y);
      context.stroke();
    }
    for (let z = 0; z <= 60; z += 10) {
      const a = p({ x: -100, y: 0, z });
      const b = p({ x: 100, y: 0, z });
      context.beginPath();
      context.moveTo(a.x, a.y);
      context.lineTo(b.x, b.y);
      context.stroke();
    }
    // limit plane
    context.strokeStyle = "rgba(255,150,150,.30)";
    context.setLineDash([6, 6]);
    context.beginPath();
    const ceilingA = p({ x: -100, y: -40, z: config.ceiling });
    const ceilingB = p({ x: 100, y: 40, z: config.ceiling });
    context.moveTo(ceilingA.x, ceilingA.y);
    context.lineTo(ceilingB.x, ceilingB.y);
    context.stroke();
    context.setLineDash([]);
    context.fillStyle = "rgba(255,150,150,.55)";
    context.font = "10px monospace";
    context.fillText(`限高 ${config.ceiling} m`, ceilingA.x, ceilingA.y - 6);

    for (const box of obstacleBoxes(config))
      if (box.role === "building") drawBox(context, p, box);
    drawWall(context, p, config);

    // committed routes
    for (const route of solution.routes) {
      context.strokeStyle = route.locked ? "rgba(255,205,140,.55)" : "rgba(130,166,236,.16)";
      context.lineWidth = route.locked ? 1.5 : 1;
      strokePolyline(context, p, route.points);
    }

    // draft routes (unconfirmed), dashed
    if (dirty && overlay) {
      for (const route of draft.routes) {
        context.strokeStyle = route.locked ? "rgba(255,224,160,.55)" : "rgba(150,220,190,.38)";
        context.lineWidth = 1;
        context.setLineDash([3, 4]);
        strokePolyline(context, p, route.points);
      }
      context.setLineDash([]);
    }

    // formation ghosts
    for (const formation of [from, to]) {
      for (let index = 0; index < count; index++) {
        const point = formationPoint(formation, index, count);
        const projected = p(point);
        context.fillStyle = "rgba(130,166,236,.22)";
        context.beginPath();
        context.arc(projected.x, projected.y, 1.5, 0, Math.PI * 2);
        context.fill();
      }
    }

    // live drones (committed schedule)
    const positions = solution.routes.map((route) => positionAt(route, time, config));
    let nearest = Infinity;
    for (let i = 0; i < positions.length; i++)
      for (let j = i + 1; j < positions.length; j++)
        nearest = Math.min(nearest, distance(positions[i], positions[j]));
    let closestObstacle = Infinity;
    for (const position of positions)
      closestObstacle = Math.min(closestObstacle, pointClearance(position, config).distance);

    positions.forEach((position, index) => {
      const projected = p(position);
      const hue = 190 + (index / count) * 125;
      const halo = context.createRadialGradient(projected.x, projected.y, 0, projected.x, projected.y, 10);
      halo.addColorStop(0, `hsla(${hue},100%,82%,.85)`);
      halo.addColorStop(1, `hsla(${hue},100%,82%,0)`);
      context.fillStyle = halo;
      context.fillRect(projected.x - 10, projected.y - 10, 20, 20);
      context.fillStyle = "#e8f1ff";
      context.beginPath();
      context.arc(projected.x, projected.y, 2.6, 0, Math.PI * 2);
      context.fill();
    });

    // gate marker
    const gateTop = p({ x: 0, y: -config.gate.halfY, z: config.axisZ + config.gate.halfZ });
    const gateBottom = p({ x: 0, y: config.gate.halfY, z: config.axisZ - config.gate.halfZ });
    context.strokeStyle = "#ffcf8a";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(gateTop.x, gateTop.y);
    context.lineTo(gateBottom.x, gateBottom.y);
    context.stroke();
    context.fillStyle = "#ffcf8a";
    context.font = "10px monospace";
    context.fillText("GATE", gateTop.x - 12, gateTop.y - 8);

    // HUD
    context.fillStyle = "rgba(10,17,32,.72)";
    context.fillRect(12, 12, 214, 74);
    context.fillStyle = "#9db0d2";
    context.font = "10px monospace";
    context.fillText(`T ${time.toFixed(2)} s`, 22, 30);
    context.fillStyle = nearest < config.minSeparation ? "#ffb39e" : "#b6e6c8";
    context.fillText(`当前最近间距 ${nearest.toFixed(2)} m`, 22, 47);
    context.fillStyle = closestObstacle < config.minClearance ? "#ffb39e" : "#9dc6e8";
    context.fillText(`当前障碍余量 ${closestObstacle.toFixed(2)} m`, 22, 64);
    context.fillStyle = "#9db0d2";
    context.fillText(`巡航 ${config.speed.toFixed(1)} m/s`, 22, 81);
  }, [solution, draft, dirty, overlay, from, to, count, time, projector]);

  return (
    <figure className="corridor-view">
      <div className="corridor-toolbar">
        <div className="segmented">
          <button aria-pressed={mode === "side"} onClick={() => setMode("side")}>
            侧视透视
          </button>
          <button aria-pressed={mode === "top"} onClick={() => setMode("top")}>
            俯视平面
          </button>
        </div>
        <label className="check">
          <input type="checkbox" checked={overlay} onChange={(event) => setOverlay(event.target.checked)} />
          显示预排路径
        </label>
      </div>
      <canvas id="corridor-canvas" aria-label="三维飞行区预览" />
      <figcaption>
        <span className="mono">
          {(solution.config.gate.halfY * 2).toFixed(1)} × {(solution.config.gate.halfZ * 2).toFixed(1)} m 窄门 · 限高{" "}
          {solution.config.ceiling} m
        </span>
        <span className="mono">
          {mode === "side" ? "侧视透视" : "俯视平面"} · 间距下限 {solution.config.minSeparation} m
        </span>
      </figcaption>
    </figure>
  );
}

function strokePolyline(
  context: CanvasRenderingContext2D,
  projector: (point: Vec3) => { x: number; y: number },
  points: Vec3[],
) {
  context.beginPath();
  points.forEach((point, index) => {
    const projected = projector(point);
    if (index === 0) context.moveTo(projected.x, projected.y);
    else context.lineTo(projected.x, projected.y);
  });
  context.stroke();
}

function formationPoint(formation: Formation, index: number, count: number): Vec3 {
  const t = (index / count) * Math.PI * 2;
  let x = Math.cos(t);
  let z = Math.sin(t);
  if (formation.kind === "heart") {
    x = Math.pow(Math.sin(t), 3);
    z = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17;
  }
  return {
    x: formation.center.x + x * formation.scale,
    y: formation.center.y + Math.sin(t * 3) * 2,
    z: formation.center.z + z * formation.scale,
  };
}

function drawBox(
  context: CanvasRenderingContext2D,
  projector: (point: Vec3) => { x: number; y: number },
  box: { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number },
) {
  const base = [
    { x: box.x0, y: box.y0, z: box.z0 },
    { x: box.x1, y: box.y0, z: box.z0 },
    { x: box.x1, y: box.y1, z: box.z0 },
    { x: box.x0, y: box.y1, z: box.z0 },
  ];
  const tops = base.map((corner) => ({ ...corner, z: box.z1 }));
  context.fillStyle = "#16203a";
  context.strokeStyle = "#31406a";
  context.lineWidth = 1;
  for (let index = 0; index < base.length; index++) {
    const a = projector(base[index]);
    const b = projector(base[(index + 1) % base.length]);
    context.beginPath();
    context.moveTo(a.x, a.y);
    context.lineTo(b.x, b.y);
    context.stroke();
    const ta = projector(tops[index]);
    context.beginPath();
    context.moveTo(a.x, a.y);
    context.lineTo(ta.x, ta.y);
    context.stroke();
  }
  context.beginPath();
  tops.forEach((top, index) => {
    const point = projector(top);
    if (index === 0) context.moveTo(point.x, point.y);
    else context.lineTo(point.x, point.y);
  });
  context.closePath();
  context.fill();
  context.stroke();
}

function drawWall(
  context: CanvasRenderingContext2D,
  projector: (point: Vec3) => { x: number; y: number },
  config: CorridorConfig,
) {
  const wall = config.wallHalfY;
  const { halfY, halfZ } = config.gate;
  const bottom = config.axisZ - halfZ;
  const top = config.axisZ + halfZ;
  const pieces = [
    { y0: -wall, y1: -halfY, z0: bottom, z1: top },
    { y0: halfY, y1: wall, z0: bottom, z1: top },
    { y0: -wall, y1: wall, z0: 0, z1: bottom },
    { y0: -wall, y1: wall, z0: top, z1: config.ceiling },
  ];
  context.fillStyle = "rgba(95,112,150,.18)";
  context.strokeStyle = "rgba(150,170,210,.5)";
  for (const piece of pieces) {
    const corners = [
      { x: config.gateX, y: piece.y0, z: piece.z0 },
      { x: config.gateX, y: piece.y1, z: piece.z0 },
      { x: config.gateX, y: piece.y1, z: piece.z1 },
      { x: config.gateX, y: piece.y0, z: piece.z1 },
    ];
    context.beginPath();
    corners.forEach((corner, index) => {
      const point = projector(corner);
      if (index === 0) context.moveTo(point.x, point.y);
      else context.lineTo(point.x, point.y);
    });
    context.closePath();
    context.fill();
    context.stroke();
  }
}
