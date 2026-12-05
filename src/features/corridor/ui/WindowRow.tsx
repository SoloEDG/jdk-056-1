import type { CorridorConfig, CorridorSolution, TimeWindow, WindowName } from "../../../shared/document";
import { WINDOW_LABELS, sanitizeWindow } from "../model/config";

export function WindowRow({
  name,
  config,
  solution,
  onChange,
}: {
  name: WindowName;
  config: CorridorConfig;
  solution: CorridorSolution;
  onChange: (config: CorridorConfig) => void;
}) {
  const window = config.windows[name];
  const span = solution.metrics.spans[name];
  const ok =
    name === "arrival"
      ? span[1] <= window.max + 1e-6
      : span[0] >= window.min - 1e-6 && span[1] <= window.max + 1e-6;
  const update = (next: Partial<TimeWindow>) =>
    onChange({
      ...config,
      windows: { ...config.windows, [name]: sanitizeWindow({ ...window, ...next }) },
    });
  return (
    <div className={ok ? "window ok" : "window bad"}>
      <div className="window-title">
        <span>{WINDOW_LABELS[name]}</span>
        <span className="mono">
          {span[0].toFixed(1)}–{span[1].toFixed(1)} s
        </span>
      </div>
      <div className="window-inputs">
        <label className="minmax">
          最早
          <input
            type="number"
            min="0"
            max="200"
            step="1"
            value={window.min}
            onChange={(event) => update({ min: +event.target.value })}
          />
        </label>
        <label className="minmax">
          最晚
          <input
            type="number"
            min="0"
            max="200"
            step="1"
            value={window.max}
            onChange={(event) => update({ max: +event.target.value })}
          />
        </label>
      </div>
    </div>
  );
}
