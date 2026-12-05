import { useEffect, useMemo, useState } from "react";
import type { CorridorConfig, CorridorSolution } from "../shared/document";
import { ringFormation, heartFormation } from "../features/formations";
import { defaultConfig } from "../features/corridor/model/config";
import { solveCorridor, type Objective } from "../features/corridor/model/solve";
import { collectConflicts } from "../features/corridor/lib/risk";
import { CorridorCanvas } from "../features/corridor/ui/CorridorCanvas";
import { CorridorPanel } from "../features/corridor/ui/CorridorPanel";
import { RouteTable } from "../features/corridor/ui/RouteTable";
import { Timeline } from "../features/corridor/ui/Timeline";
import { LockPanel } from "../features/corridor/ui/LockPanel";

export function Workspace() {
  const [config, setConfig] = useState<CorridorConfig>(defaultConfig);
  const [objective, setObjective] = useState<Objective>("balanced");
  const [committed, setCommitted] = useState<CorridorSolution>(() =>
    solveCorridor(ringFormation, heartFormation, 40, defaultConfig, "balanced"),
  );
  const [time, setTime] = useState(0);
  const [running, setRunning] = useState(false);

  const draft = useMemo(
    () => solveCorridor(ringFormation, heartFormation, 40, config, objective),
    [config, objective],
  );

  const dirty = useMemo(() => !sameConfig(committed.config, config) || !sameSolution(committed, draft), [committed, config, draft]);

  const conflicts = useMemo(
    () => collectConflicts(committed, ringFormation, heartFormation, 40, committed.config),
    [committed],
  );

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setTime((value) => value + 0.08), 60);
    return () => clearInterval(timer);
  }, [running]);

  useEffect(() => {
    if (time >= committed.end) {
      setTime(committed.end);
      setRunning(false);
    }
  }, [time, committed.end]);

  function apply() {
    if (draft.blockers.length > 0) return;
    setCommitted(draft);
    setTime(0);
    setRunning(false);
  }

  function discard() {
    setConfig(committed.config);
    setObjective("balanced");
    setTime(0);
    setRunning(false);
  }

  return (
    <div className="drone-app">
      <header>
        <div>
          <span className="eyebrow">CORRIDOR CHOREOGRAPHY</span>
          <h1>
            星序 <span>穿门编队设计器</span>
          </h1>
        </div>
        <span className="mono">{draft.routes.length} AIRCRAFT · 3D CORRIDOR</span>
      </header>
      <main className="drone-layout">
        <aside>
          <LockPanel solution={draft} config={config} onChange={setConfig} />
        </aside>
        <div className="show-center">
          <CorridorBar
            draft={draft}
            committed={committed}
            dirty={dirty}
            apply={apply}
            discard={discard}
          />
          <CorridorCanvas
            solution={committed}
            draft={draft}
            dirty={dirty}
            from={ringFormation}
            to={heartFormation}
            count={40}
            time={time}
          />
          <Timeline
            solution={committed}
            time={time}
            seek={(value) => {
              setRunning(false);
              setTime(value);
            }}
            running={running}
            toggle={() => {
              if (time >= committed.end) setTime(0);
              setRunning((value) => !value);
            }}
          />
        </div>
        <aside>
          <CorridorPanel
            solution={draft}
            config={config}
            objective={objective}
            onChange={setConfig}
            onObjective={setObjective}
            onReset={() => {
              setConfig(defaultConfig);
              setObjective("balanced");
            }}
          />
          <RouteTable solution={committed} conflicts={conflicts} seek={(value) => { setRunning(false); setTime(value); }} />
        </aside>
      </main>
    </div>
  );
}

function CorridorBar({
  draft,
  committed,
  dirty,
  apply,
  discard,
}: {
  draft: CorridorSolution;
  committed: CorridorSolution;
  dirty: boolean;
  apply: () => void;
  discard: () => void;
}) {
  const blocked = draft.blockers.length > 0;
  const changed = draft.end - committed.end;
  return (
    <div className="corridor-bar">
      <div>
        <span className="eyebrow">DRAFT / COMMITTED</span>
        <strong>
          {dirty ? "预排与正在播放的编排不同" : "预排与正在播放的编排一致"}
        </strong>
        <span className="mono">
          {dirty && Number.isFinite(changed) && changed !== 0
            ? `到位时刻 ${changed > 0 ? "+" : ""}${changed.toFixed(1)} s`
            : `到位 ${committed.end.toFixed(1)} s`}
        </span>
      </div>
      <div className="actions">
        {dirty ? (
          <>
            <button className="subtle" onClick={discard}>
              保留原编排
            </button>
            <button className="primary" onClick={apply} disabled={blocked}>
              {blocked ? "被阻塞，无法确认" : "确认新到位时刻"}
            </button>
          </>
        ) : (
          <span className="mono success">
            {blocked ? "当前编排存在阻塞" : "当前编排已确认"}
          </span>
        )}
      </div>
    </div>
  );
}

function sameConfig(a: CorridorConfig, b: CorridorConfig) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function sameSolution(a: CorridorSolution, b: CorridorSolution) {
  if (Math.abs(a.start - b.start) > 1e-3 || Math.abs(a.end - b.end) > 1e-3) return false;
  if (a.routes.length !== b.routes.length) return false;
  return a.routes.every((route, index) => {
    const other = b.routes[index];
    return (
      route.drone === other.drone &&
      route.targetSlot === other.targetSlot &&
      Math.abs(route.gate - other.gate) < 1e-3
    );
  });
}
