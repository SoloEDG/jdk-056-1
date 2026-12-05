import type { CorridorConfig, CorridorRoute, Vec3 } from "../../../shared/document";
import { lerp } from "../model/geometry";

export function positionAt(route: CorridorRoute, time: number, config: CorridorConfig): Vec3 {
  const travelled = config.speed * (time - route.depart);
  if (travelled <= 0) return route.points[0];
  if (travelled >= route.length) return route.points.at(-1)!;
  let index = 0;
  while (route.cumulative[index + 1] <= travelled) index++;
  const span = route.cumulative[index + 1] - route.cumulative[index] || 1;
  return lerp(route.points[index], route.points[index + 1], (travelled - route.cumulative[index]) / span);
}

export const SEGMENT_NAMES = ["币位爬升", "入口通道", "窄门穿越", "出口通道", "心形展开", "末段定位"];

export function segmentIndexAt(route: CorridorRoute, time: number, config: CorridorConfig) {
  const travelled = config.speed * (time - route.depart);
  if (travelled <= 0) return 0;
  if (travelled >= route.length) return route.points.length - 2;
  let index = 0;
  while (route.cumulative[index + 1] <= travelled) index++;
  return index;
}

export function segmentNameAt(route: CorridorRoute, time: number, config: CorridorConfig) {
  return SEGMENT_NAMES[Math.min(segmentIndexAt(route, time, config), SEGMENT_NAMES.length - 1)];
}
