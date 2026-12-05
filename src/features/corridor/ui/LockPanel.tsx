import type { CorridorConfig, CorridorSolution, Lock } from "../../../shared/document";

export const MAX_LOCKS = 4;

export function LockPanel({
  solution,
  config,
  onChange,
}: {
  solution: CorridorSolution;
  config: CorridorConfig;
  onChange: (config: CorridorConfig) => void;
}) {
  const options = Array.from({ length: solution.routes.length }, (_, slot) => slot + 1);
  const using = new Set(config.locks.map((lock) => lock.slot));
  const rows = solution.routes.filter((route) => route.locked);

  return (
    <section>
      <h2>
        身份锁定 <span>{config.locks.length} / {MAX_LOCKS}</span>
      </h2>
      <p>锁定的飞机必须飞到指定心形槽位；其余飞机按最近目标重新分配，并同步重排经过次序。</p>
      <ol className="lock-list">
        {config.locks.map((lock) => {
          const route = solution.routes.find((item) => item.drone === lock.drone);
          const late = route ? route.arrive : NaN;
          return (
            <li key={lock.drone}>
              <span className="mono">#{lock.drone + 1}</span>
              <span className="dim">→</span>
              <select
                aria-label={`锁定 ${lock.drone + 1} 目标`}
                value={lock.slot}
                onChange={(event) =>
                  onChange({
                    ...config,
                    locks: config.locks.map((item) =>
                      item.drone === lock.drone ? { ...item, slot: +event.target.value } : item,
                    ),
                  })
                }
              >
                {options.map((slot) => (
                  <option key={slot} value={slot - 1} disabled={slot - 1 !== lock.slot && using.has(slot - 1)}>
                    槽 {slot}
                  </option>
                ))}
              </select>
              <span className="mono dim">{Number.isFinite(late) ? late.toFixed(1) : "—"} s</span>
            </li>
          );
        })}
      </ol>
      <div className="actions">
        <button
          disabled={config.locks.length >= MAX_LOCKS}
          onClick={() => onChange({ ...config, locks: [...config.locks, nextFree(config.locks, solution.routes.length)] })}
        >
          新增锁定
        </button>
        <button className="subtle" disabled={!config.locks.length} onClick={() => onChange({ ...config, locks: [] })}>
          全部解除
        </button>
      </div>
      {rows.length > 0 && (
        <table className="mini-table" style={{ marginTop: 10 }}>
          <thead>
            <tr>
              <th>锁定</th>
              <th>经过序</th>
              <th>窄门</th>
              <th>到位</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((route) => (
              <tr key={route.drone}>
                <td className="mono">#{route.drone + 1}→{route.targetSlot + 1}</td>
                <td className="mono">{route.order}</td>
                <td className="mono">{route.gate.toFixed(1)}</td>
                <td className="mono">{route.arrive.toFixed(1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p>
        锁定只影响目标身份，不保证原路径；未锁定的飞机可以改派到更近的槽位。
      </p>
    </section>
  );
}

function nextFree(locks: Lock[], count: number): Lock {
  const usedDrones = new Set(locks.map((lock) => lock.drone));
  const usedSlots = new Set(locks.map((lock) => lock.slot));
  let drone = 0;
  while (usedDrones.has(drone)) drone++;
  let slot = 0;
  while (usedSlots.has(slot)) slot++;
  return { drone: Math.min(drone, count - 1), slot: Math.min(slot, count - 1) };
}
