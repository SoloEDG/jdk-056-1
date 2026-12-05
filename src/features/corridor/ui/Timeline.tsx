import type { CorridorSolution } from "../../../shared/document";

export function Timeline({
  solution,
  time,
  seek,
  running,
  toggle,
}: {
  solution: CorridorSolution;
  time: number;
  seek: (time: number) => void;
  running: boolean;
  toggle: () => void;
}) {
  const metrics = solution.metrics;
  const duration = Math.max(solution.end, 1);
  return (
    <section className="flight-timeline">
      <div className="section-heading">
        <h2>演出时间轴</h2>
        <div className="actions">
          <span className="mono">
            {time.toFixed(1)} / {solution.end.toFixed(1)} s
          </span>
          <button className="primary" onClick={toggle}>
            {running ? "暂停预览" : "播放演出"}
          </button>
        </div>
      </div>
      <div className="timeline-track" aria-hidden="true">
        <div
          className="track-band entry"
          style={{ left: pct(metrics.spans.entry[0], duration), width: pct(metrics.spans.entry[1] - metrics.spans.entry[0], duration) }}
        />
        <div
          className="track-band gate"
          style={{ left: pct(metrics.gateSpan[0], duration), width: pct(metrics.gateSpan[1] - metrics.gateSpan[0], duration) }}
        />
        <div
          className="track-band arrival"
          style={{ left: pct(metrics.spans.arrival[0], duration), width: pct(metrics.spans.arrival[1] - metrics.spans.arrival[0], duration) }}
        />
        <span className="track-cursor" style={{ left: pct(time, duration) }} />
      </div>
      <div className="track-labels">
        <span>入口 {metrics.spans.entry[0].toFixed(1)}–{metrics.spans.entry[1].toFixed(1)}</span>
        <span>窄门 {metrics.gateSpan[0].toFixed(1)}–{metrics.gateSpan[1].toFixed(1)}</span>
        <span>到位 {metrics.spans.arrival[0].toFixed(1)}–{metrics.spans.arrival[1].toFixed(1)}</span>
      </div>
      <input
        aria-label="演出时刻"
        type="range"
        min="0"
        max={solution.end}
        step=".05"
        value={Math.min(time, solution.end)}
        onChange={(event) => seek(+event.target.value)}
      />
    </section>
  );
}

function pct(value: number, total: number) {
  return `${Math.max(0, Math.min(100, (value / total) * 100))}%`;
}
