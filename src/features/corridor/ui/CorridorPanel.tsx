import type { CorridorConfig, CorridorSolution } from "../../../shared/document";
import { WINDOW_ORDER } from "../model/config";
import { WindowRow } from "./WindowRow";
import type { Objective } from "../model/solve";

export function CorridorPanel({
  solution,
  config,
  objective,
  onChange,
  onObjective,
  onReset,
}: {
  solution: CorridorSolution;
  config: CorridorConfig;
  objective: Objective;
  onChange: (config: CorridorConfig) => void;
  onObjective: (objective: Objective) => void;
  onReset: () => void;
}) {
  const metrics = solution.metrics;
  return (
    <section>
      <h2>
        飞行区 <span>{solution.feasible ? "可飞" : "有阻塞"}</span>
      </h2>
      <dl>
        <div>
          <dt>整段最短间距</dt>
          <dd>{metrics.minSeparation.toFixed(2)} m</dd>
        </div>
        <div>
          <dt>障碍最小余量</dt>
          <dd>{metrics.minClearance.toFixed(2)} m</dd>
        </div>
        <div>
          <dt>限高余量</dt>
          <dd>{metrics.minCeilingMargin.toFixed(1)} m</dd>
        </div>
        <div>
          <dt>巡航速度</dt>
          <dd>{metrics.peakSpeed.toFixed(1)} m/s</dd>
        </div>
      </dl>

      <div className="corridor-fields">
        <label>
          整队间距 <output>{config.spacing} m</output>
          <input
            type="range"
            min="5"
            max="14"
            step="1"
            value={config.spacing}
            aria-label="整队间距"
            onChange={(event) => onChange({ ...config, spacing: +event.target.value })}
          />
        </label>
        <label>
          窄门半宽 Y <output>{config.gate.halfY} m</output>
          <input
            type="range"
            min="2"
            max="8"
            step=".5"
            value={config.gate.halfY}
            aria-label="窄门半宽"
            onChange={(event) =>
              onChange({ ...config, gate: { ...config.gate, halfY: +event.target.value } })
            }
          />
        </label>
        <label>
          窄门半高 Z <output>{config.gate.halfZ} m</output>
          <input
            type="range"
            min="2"
            max="7"
            step=".5"
            value={config.gate.halfZ}
            aria-label="窄门半高"
            onChange={(event) =>
              onChange({ ...config, gate: { ...config.gate, halfZ: +event.target.value } })
            }
          />
        </label>
        <label>
          巡航速度 <output>{config.speed} m/s</output>
          <input
            type="range"
            min="3"
            max="9"
            step=".5"
            value={config.speed}
            aria-label="巡航速度"
            onChange={(event) => onChange({ ...config, speed: +event.target.value })}
          />
        </label>
        <label>
          限高 <output>{config.ceiling} m</output>
          <input
            type="range"
            min="60"
            max="95"
            step="1"
            value={config.ceiling}
            aria-label="限高"
            onChange={(event) => onChange({ ...config, ceiling: +event.target.value })}
          />
        </label>
      </div>

      <div className="section-heading" style={{ marginTop: 16 }}>
        <h2>经过时刻窗口</h2>
        <span className="mono">秒</span>
      </div>
      <div className="window-grid">
        {WINDOW_ORDER.map((name) => (
          <WindowRow key={name} name={name} config={config} solution={solution} onChange={onChange} />
        ))}
      </div>

      <div className="section-heading" style={{ marginTop: 16 }}>
        <h2>目标偏好</h2>
      </div>
      <div className="segmented full">
        {(
          [
            ["earliest", "最早"],
            ["balanced", "居中"],
            ["latest", "最晚"],
          ] as [Objective, string][]
        ).map(([value, label]) => (
          <button key={value} aria-pressed={objective === value} onClick={() => onObjective(value)}>
            {label}
          </button>
        ))}
      </div>
      <div className="actions" style={{ marginTop: 10 }}>
        <button className="full" onClick={onReset}>
          恢复默认飞行区
        </button>
      </div>

      <h2 style={{ marginTop: 18 }}>
        阻塞诊断 <span className={solution.blockers.length ? "warning" : "success"}>{solution.blockers.length ? solution.blockers.length + " 项" : "无"}</span>
      </h2>
      {solution.blockers.length === 0 ? (
        <p className="success">所有段与身份约束在同一时间轴上同时成立。</p>
      ) : (
        <ol className="blockers">
          {solution.blockers.map((blocker, index) => (
            <li key={index}>
              <span className="mono">{blocker.segment}</span>
              <span>{blocker.message}</span>
              {blocker.drones.length > 0 && (
                <span className="mono dim">{blocker.drones.map((drone) => `#${drone + 1}`).join(" ")}</span>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
