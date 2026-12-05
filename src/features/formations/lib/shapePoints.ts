import type { Formation, Vec3 } from "../../../shared/document";

const heartParameters = new Map<number, number[]>();

function heartLocal(t: number) {
  return {
    x: Math.pow(Math.sin(t), 3),
    z: (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17,
  };
}

/**
 * The analytic heart is not uniformly parameterised: the same t step covers
 * far less arc near the lobes than around the tip. Spreading slots by arc
 * length keeps the shape's own separation above the corridor's minimum.
 */
function heartParameterTable(count: number) {
  const cached = heartParameters.get(count);
  if (cached) return cached;
  const dense = 2400;
  const samples: { t: number; x: number; z: number; arc: number }[] = [];
  let arc = 0;
  for (let index = 0; index <= dense; index++) {
    const t = (index / dense) * Math.PI * 2;
    const point = heartLocal(t);
    if (index > 0) arc += Math.hypot(point.x - samples[index - 1].x, point.z - samples[index - 1].z);
    samples.push({ t, x: point.x, z: point.z, arc });
  }
  const params: number[] = [];
  let cursor = 0;
  for (let slot = 0; slot < count; slot++) {
    const target = (slot / count) * arc;
    while (cursor < dense - 1 && samples[cursor + 1].arc < target) cursor++;
    const a = samples[cursor];
    const b = samples[cursor + 1];
    params.push(a.t + (b.t - a.t) * ((target - a.arc) / (b.arc - a.arc || 1)));
  }
  heartParameters.set(count, params);
  return params;
}

export function shapePoints(formation: Formation, count: number): Vec3[] {
  const params = formation.kind === "heart" ? heartParameterTable(count) : null;
  return Array.from({ length: count }, (_, index) => {
    const t = params ? params[index] : (index / count) * Math.PI * 2;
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
  });
}
