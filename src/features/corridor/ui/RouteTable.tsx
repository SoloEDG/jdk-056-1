import { useState } from "react";
import type { Conflict, CorridorSolution } from "../../../shared/document";

export function RouteTable({
  solution,
  conflicts,
  seek,
}: {
  solution: CorridorSolution;
  conflicts: Conflict[];
  seek: (time: number) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [onlyLocked, setOnlyLocked] = useState(false);
  const ordered = [...solution.routes].sort((a, b) => a.order - b.order);
  const filtered = onlyLocked ? ordered.filter((route) => route.locked) : ordered;
  const shown = expanded ? filtered : filtered.slice(0, 10);

  return (
    <>
      <section>
        <div className="section-heading">
          <h2>
            经过次序 <span>已确认 · {ordered.length} 架</span>
          </h2>
          <div className="actions">
            <button className="subtle" aria-pressed={onlyLocked} onClick={() => setOnlyLocked((value) => !value)}>
              仅锁定
            </button>
            <button className="subtle" onClick={() => setExpanded((value) => !value)}>
              {expanded ? "收起" : "全部"}
            </button>
          </div>
        </div>
        <div className="route-table-wrap">
          <table className="route-table">
            <thead>
              <tr>
                <th>序</th>
                <th>飞机</th>
                <th>槽</th>
                <th>入口</th>
                <th>窄门</th>
                <th>到位</th>
                <th>锁</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((route) => (
                <tr key={route.drone}>
                  <td className="mono">{route.order}</td>
                  <td className="mono">#{route.drone + 1}</td>
                  <td className="mono">{route.targetSlot + 1}</td>
                  <td className="mono">{route.entry.toFixed(1)}</td>
                  <td className="mono">
                    <button className="link" onClick={() => seek(route.gate - 0.4)}>
                      {route.gate.toFixed(1)}
                    </button>
                  </td>
                  <td className="mono">{route.arrive.toFixed(1)}</td>
                  <td>{route.locked ? "◆" : "·"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section>
        <h2>
          风险列表{" "}
          <span className={conflicts.length ? "warning" : "success"}>{conflicts.length ? conflicts.length + " 项" : "无"}</span>
        </h2>
        {conflicts.length === 0 ? (
          <p className="success">已确认编排在 0.05 s 采样内没有低于阈值的间距、障碍或限高事件。</p>
        ) : (
          <ol className="risk-list">
            {conflicts.slice(0, 8).map((conflict, index) => (
              <li key={index}>
                <button
                  className="link"
                  onClick={() => Number.isFinite(conflict.time) && seek(Math.max(0, conflict.time - 0.2))}
                >
                  <span className="mono">{conflict.segment}</span>
                  <span>{conflict.detail}</span>
                </button>
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}
