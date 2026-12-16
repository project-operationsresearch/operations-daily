import React, { useState, useMemo, useEffect, useRef } from 'react';
import DiagramCanvas from '../DiagramCanvas';
import VisualEditorLayout from '../VisualEditorLayout';
import SvgMathText from '../SvgMathText';
import { useNumberFormat } from '../../../context/NumberFormatContext';
import { formatVizNumber } from '../../../services/visual/chartScaleUtils';
import {
  createQueueingSimState,
  stepQueueingSim,
  computeLiveSimMetrics,
} from '../../../services/visual/queueingSimEngine';
import { solveQueueing } from '../../../services/or2/queueingEngine';
import { checkMatchesCurrentDailyProblem } from '../../../services/dailyChallengesService';

const PRESETS = [
  {
    id: 'mm1_standard',
    label: 'M/M/1 Single Server (λ=4, μ=5)',
    model: 'M/M/1',
    lambda: 4,
    mu: 5,
    servers: 1,
    capacity: 10,
  },
  {
    id: 'mms_bank',
    label: 'M/M/3 Multi-Server Tellers (λ=10, μ=4, s=3)',
    model: 'M/M/S',
    lambda: 10,
    mu: 4,
    servers: 3,
    capacity: 10,
  },
  {
    id: 'mm1k_finite',
    label: 'M/M/1/K Finite Buffer Blocking (λ=6, μ=5, K=6)',
    model: 'M/M/1/K',
    lambda: 6,
    mu: 5,
    servers: 1,
    capacity: 6,
  },
  {
    id: 'mmsk_er',
    label: 'M/M/2/K Finite Multi-Server (λ=8, μ=4.5, s=2, K=8)',
    model: 'M/M/S/K',
    lambda: 8,
    mu: 4.5,
    servers: 2,
    capacity: 8,
  },
];

const QueueingSimVisual = () => {
  const { formatConfig } = useNumberFormat();
  const [selectedPreset, setSelectedPreset] = useState(PRESETS[0].id);
  const [model, setModel] = useState('M/M/1');
  const [lambda, setLambda] = useState(4);
  const [mu, setMu] = useState(5);
  const [servers, setServers] = useState(1);
  const [capacity, setCapacity] = useState(10);

  const [isRunning, setIsRunning] = useState(true);
  const [speed, setSpeed] = useState(1.5);
  const [simState, setSimState] = useState(() =>
    createQueueingSimState({ model: 'M/M/1', lambda: 4, mu: 5, servers: 1, capacity: 10 })
  );
  const [importError, setImportError] = useState('');

  const rafRef = useRef(null);
  const lastTsRef = useRef(null);

  const resetSim = (nextParams = {}) => {
    const cfg = {
      model: nextParams.model ?? model,
      lambda: Number(nextParams.lambda ?? lambda),
      mu: Number(nextParams.mu ?? mu),
      servers: Number(nextParams.servers ?? servers),
      capacity: Number(nextParams.capacity ?? capacity),
    };
    setSimState(createQueueingSimState(cfg));
    lastTsRef.current = null;
  };

  const applyPreset = (id) => {
    const p = PRESETS.find((item) => item.id === id);
    if (!p) return;
    setSelectedPreset(p.id);
    setModel(p.model);
    setLambda(p.lambda);
    setMu(p.mu);
    setServers(p.servers);
    setCapacity(p.capacity);
    setImportError('');
    resetSim(p);
  };

  const handleRandomize = () => {
    setImportError('');
    const sNext = model === 'M/M/S' || model === 'M/M/S/K' ? Math.floor(Math.random() * 3) + 2 : 1;
    const muNext = Number((Math.random() * 4 + 3).toFixed(1));
    const lamNext = Number((muNext * sNext * (Math.random() * 0.45 + 0.4)).toFixed(1));
    const capNext = Math.max(sNext + 2, Math.floor(Math.random() * 6) + 5);
    setServers(sNext);
    setMu(muNext);
    setLambda(lamNext);
    setCapacity(capNext);
    resetSim({ model, lambda: lamNext, mu: muNext, servers: sNext, capacity: capNext });
  };

  const lockout = useMemo(
    () =>
      checkMatchesCurrentDailyProblem('QT', {
        model,
        lambda: Number(lambda),
        mu: Number(mu),
        servers: Number(servers),
        capacity: Number(capacity),
      }),
    [model, lambda, mu, servers, capacity]
  );

  // Reset sim cleanly when parameters change
  useEffect(() => {
    setSimState(createQueueingSimState({ model, lambda, mu, servers, capacity }));
    lastTsRef.current = null;
  }, [model, lambda, mu, servers, capacity]);

  // Animation loop with strict cleanup & dt clamp
  useEffect(() => {
    if (!isRunning || lockout?.isMatch) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      lastTsRef.current = null;
      return undefined;
    }

    const tick = (ts) => {
      if (lastTsRef.current === null) {
        lastTsRef.current = ts;
      }
      const elapsedSec = Math.min(0.1, Math.max(0, (ts - lastTsRef.current) / 1000));
      lastTsRef.current = ts;
      if (elapsedSec > 0) {
        setSimState((prev) => stepQueueingSim(prev, elapsedSec * speed));
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      lastTsRef.current = null;
    };
  }, [isRunning, speed, lockout]);

  const theoretical = useMemo(() => {
    if (lockout?.isMatch) return { locked: true };
    const isMulti = model === 'M/M/S' || model === 'M/M/S/K';
    const isFiniteCap = model === 'M/M/1/K' || model === 'M/M/S/K';
    return solveQueueing({
      model,
      arrivalRate: Number(lambda),
      serviceRate: Number(mu),
      servers: isMulti ? Number(servers) : 1,
      capacity: isFiniteCap ? Number(capacity) : null,
    });
  }, [lockout, model, lambda, mu, servers, capacity]);

  const liveMetrics = useMemo(() => computeLiveSimMetrics(simState), [simState]);

  const handleImportConfig = (imported) => {
    setImportError('');
    const cfg = imported.kind === 'VISUAL_CONFIG' ? imported.config : imported.payload;
    if (cfg && cfg.lambda !== undefined && cfg.mu !== undefined) {
      const m = String(cfg.modelKey || cfg.model || 'M/M/1').toUpperCase();
      const mapped = m.includes('S/K') || m.includes('C/K') ? 'M/M/S/K' : m.includes('1/K') ? 'M/M/1/K' : m.includes('S') || m.includes('C') ? 'M/M/S' : 'M/M/1';
      setModel(mapped);
      setLambda(Number(cfg.lambda));
      setMu(Number(cfg.mu));
      if (cfg.servers) setServers(Number(cfg.servers));
      if (cfg.capacity) setCapacity(Number(cfg.capacity));
    } else {
      setImportError('JSON file does not contain compatible Queueing parameters.');
    }
  };

  const isMulti = model === 'M/M/S' || model === 'M/M/S/K';
  const isFiniteCap = model === 'M/M/1/K' || model === 'M/M/S/K';
  const offeredRho = Number(lambda) / Math.max(0.01, Number(mu) * (isMulti ? Number(servers) : 1));
  const isUnstable = !isFiniteCap && offeredRho >= 1;

  const renderSvg = () => {
    if (lockout?.isMatch) {
      return (
        <text x="450" y="260" fill="var(--error-text)" textAnchor="middle" fontSize="15" fontWeight="700">
          ACTIVE DAILY CHALLENGE LOCKED — SOLVE IN DAILY CHALLENGE
        </text>
      );
    }

    const srvCount = simState.serversState.length;
    const laneTop = 185;
    const laneBottom = 335;
    const queueEndX = 470;
    const queueStartX = 95;
    const serverX = 560;
    const exitX = 815;

    return (
      <g>
        {/* Arrival Stream Indicator */}
        <SvgMathText text={`Arrivals λ = ${lambda}/t`} x={65} y={135} fill="var(--viz-series-2)" fontSize={12} fontWeight={800} textAnchor="start" />
        <line x1="25" y1="260" x2={queueStartX - 10} y2="260" stroke="var(--viz-series-2)" strokeWidth="2.5" strokeDasharray="6 4" />

        {/* Waiting Queue Lane */}
        <rect x={queueStartX} y={laneTop} width={queueEndX - queueStartX} height={laneBottom - laneTop} rx="10" fill="var(--viz-surface)" stroke="var(--viz-node-border)" strokeWidth="2" />
        <text x={(queueStartX + queueEndX) / 2} y={laneTop - 12} fill="var(--text-dim)" fontSize="11.5" fontWeight="800" textAnchor="middle">
          WAITING QUEUE ({simState.queue.length} {isFiniteCap ? `/ MAX ${Math.max(0, Number(capacity) - srvCount)} WAITING` : 'IN LINE'})
        </text>

        {/* Queued Customer Tokens (right-to-left FIFO) */}
        {simState.queue.slice(0, 14).map((cust, idx) => {
          const row = Math.floor(idx / 7);
          const col = idx % 7;
          const cx = queueEndX - 30 - col * 48;
          const cy = 232 + row * 52;
          return (
            <g key={cust.id}>
              <circle cx={cx} cy={cy} r="16" fill="var(--viz-series-2)" fillOpacity="0.88" stroke="var(--viz-bg)" strokeWidth="1.5" />
              <text x={cx} y={cy + 4} fill="var(--viz-bg)" fontSize="10" fontWeight="800" textAnchor="middle">
                #{cust.id}
              </text>
            </g>
          );
        })}
        {simState.queue.length > 14 && (
          <text x={queueStartX + 24} y={265} fill="var(--viz-warning)" fontSize="12" fontWeight="800">
            +{simState.queue.length - 14}
          </text>
        )}

        {/* Blocked / Balked Customers Lane (for finite K) */}
        {isFiniteCap && (
          <g>
            <line x1={queueStartX + 40} y1={laneBottom} x2={queueStartX + 40} y2={laneBottom + 95} stroke="var(--viz-critical)" strokeWidth="1.8" strokeDasharray="5 4" />
            <text x={queueStartX + 52} y={laneBottom + 86} fill="var(--viz-critical)" fontSize="11" fontWeight="800">
              BLOCKED / LOST: {liveMetrics.blockedCount}
            </text>
            {simState.recentBlocked.map((b, i) => (
              <circle
                key={`blk-${b.id}-${i}`}
                cx={queueStartX + 40}
                cy={laneBottom + 25 + (1 - b.ttl) * 45}
                r="11"
                fill="var(--viz-critical)"
                fillOpacity={Math.max(0.15, b.ttl)}
              />
            ))}
          </g>
        )}

        {/* Parallel Servers */}
        {simState.serversState.map((srv, idx) => {
          const totalH = Math.min(430, srvCount * 76);
          const topY = 260 - totalH / 2 + (totalH / srvCount) * (idx + 0.5);
          const busy = srv.customer !== null;
          const pct = busy ? Math.min(1, Math.max(0, 1 - srv.remainingService / Math.max(0.01, srv.totalService))) : 0;

          return (
            <g key={`srv-${idx}`}>
              {/* Queue -> Server Connector */}
              <line x1={queueEndX} y1="260" x2={serverX} y2={topY} stroke={busy ? 'var(--viz-optimal)' : 'var(--viz-edge-default)'} strokeWidth="2" />

              {/* Server Booth */}
              <rect
                x={serverX}
                y={topY - 26}
                width="138"
                height="52"
                rx="8"
                fill={busy ? 'var(--surface-highlight)' : 'var(--viz-node-bg)'}
                stroke={busy ? 'var(--viz-optimal)' : 'var(--viz-node-border)'}
                strokeWidth={busy ? 2.5 : 1.6}
              />
              <text x={serverX + 12} y={topY - 6} fill="var(--text-main)" fontSize="11" fontWeight="800">
                SRV {idx + 1} {busy ? `(#${srv.customer.id})` : '(IDLE)'}
              </text>

              {/* Progress Bar */}
              <rect x={serverX + 12} y={topY + 6} width="114" height="8" rx="4" fill="var(--viz-bg)" stroke="var(--border-subtle)" strokeWidth="1" />
              {busy && (
                <rect x={serverX + 12} y={topY + 6} width={114 * pct} height="8" rx="4" fill="var(--viz-optimal)" />
              )}

              {/* Server -> Departure Connector */}
              <line x1={serverX + 138} y1={topY} x2={exitX} y2="260" stroke="var(--viz-series-1)" strokeWidth="1.8" strokeDasharray="4 3" />
            </g>
          );
        })}

        {/* Departed Tokens */}
        <text x={exitX} y={135} fill="var(--viz-series-1)" fontSize="12" fontWeight="800" textAnchor="end">
          Served: {liveMetrics.servedCount} (t = {liveMetrics.simTime.toFixed(1)})
        </text>
        {simState.recentDepartures.map((d, idx) => (
          <g key={`dep-${d.id}-${idx}`}>
            <circle
              cx={exitX + (1 - d.ttl) * 55}
              cy={260}
              r="12"
              fill="var(--viz-series-1)"
              fillOpacity={Math.max(0.15, d.ttl)}
            />
          </g>
        ))}

        {/* Unstable Warning Overlay */}
        {isUnstable && (
          <g>
            <rect x="260" y="34" width="380" height="34" rx="6" fill="var(--error-bg)" stroke="var(--error-border)" strokeWidth="1.5" />
            <text x="450" y="55" fill="var(--error-text)" fontSize="12" fontWeight="800" textAnchor="middle">
              UNSTABLE SYSTEM (ρ = {offeredRho.toFixed(2)} ≥ 1): QUEUE GROWS WITHOUT BOUND
            </text>
          </g>
        )}
      </g>
    );
  };

  const metricsStrip = useMemo(() => {
    if (lockout?.isMatch) return [];
    const th = theoretical && !theoretical.error ? theoretical : null;
    return [
      { label: 'Sim ρ', value: `${(liveMetrics.simRho * 100).toFixed(1)}%`, highlight: true },
      { label: 'Theory ρ', value: th ? `${((th.effectiveRho ?? th.rho) * 100).toFixed(1)}%` : '∞' },
      { label: 'Sim L_s', value: formatVizNumber(liveMetrics.simLs, formatConfig) },
      { label: 'Theory L_s', value: th ? formatVizNumber(th.Ls, formatConfig) : '∞' },
      { label: 'Sim L_q', value: formatVizNumber(liveMetrics.simLq, formatConfig) },
      { label: 'Theory L_q', value: th ? formatVizNumber(th.Lq, formatConfig) : '∞' },
      { label: 'Sim W_q', value: formatVizNumber(liveMetrics.simWq, formatConfig) },
      { label: 'Theory W_q', value: th ? formatVizNumber(th.Wq, formatConfig) : '∞' },
      ...(isFiniteCap ? [{ label: 'Theory P_K', value: th ? formatVizNumber(th.pBlock, formatConfig) : '—' }] : []),
    ];
  }, [lockout, theoretical, liveMetrics, formatConfig, isFiniteCap]);

  return (
    <VisualEditorLayout
      controlsTitle="QUEUEING CONTROLS"
      presets={PRESETS}
      selectedPreset={selectedPreset}
      onSelectPreset={applyPreset}
      onRandomize={handleRandomize}
      onReset={() => resetSim()}
      lockoutMsg={lockout?.isMatch ? lockout.message : ''}
      errorMsg={importError}
      controlsContent={
        <>
          <div className="visual-control-group">
            <div className="visual-control-label">SIMULATION PLAYBACK</div>
            <div className="visual-action-row">
              <button
                type="button"
                className={`viz-toolbar-btn ${isRunning ? 'is-active' : ''}`}
                onClick={() => setIsRunning((r) => !r)}
              >
                {isRunning ? 'PAUSE ❚❚' : 'PLAY ▶'}
              </button>
              <button
                type="button"
                className="viz-toolbar-btn"
                onClick={() => {
                  setIsRunning(false);
                  setSimState((prev) => stepQueueingSim(prev, 0.25));
                }}
              >
                STEP +0.25t
              </button>
              <button type="button" className="viz-toolbar-btn" onClick={() => resetSim()}>
                RESTART
              </button>
            </div>
            <label className="visual-control-label" style={{ marginTop: '6px' }}>
              <span>SPEED ({speed}×)</span>
              <input type="range" min={0.5} max={5} step={0.5} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} style={{ width: '58%', accentColor: 'var(--neon)' }} />
            </label>
          </div>

          <div className="visual-control-group">
            <div className="visual-control-label">QUEUEING MODEL</div>
            <select value={model} onChange={(e) => setModel(e.target.value)} className="pill-select" style={{ width: '100%' }}>
              <option value="M/M/1">M/M/1 (Single Server)</option>
              <option value="M/M/S">M/M/s (Multi-Server)</option>
              <option value="M/M/1/K">M/M/1/K (Finite Buffer)</option>
              <option value="M/M/S/K">M/M/s/K (Multi-Server Finite)</option>
            </select>

            <label className="visual-control-label" style={{ marginTop: '6px' }}>
              <span>ARRIVAL RATE λ ({lambda})</span>
              <input type="range" min={0.5} max={20} step={0.5} value={lambda} onChange={(e) => setLambda(Number(e.target.value))} style={{ width: '50%', accentColor: 'var(--neon)' }} />
            </label>
            <label className="visual-control-label">
              <span>SERVICE RATE μ ({mu})</span>
              <input type="range" min={0.5} max={20} step={0.5} value={mu} onChange={(e) => setMu(Number(e.target.value))} style={{ width: '50%', accentColor: 'var(--neon)' }} />
            </label>
            {isMulti && (
              <label className="visual-control-label">
                <span>SERVERS s ({servers})</span>
                <input type="range" min={1} max={6} step={1} value={servers} onChange={(e) => setServers(Number(e.target.value))} style={{ width: '50%', accentColor: 'var(--neon)' }} />
              </label>
            )}
            {isFiniteCap && (
              <label className="visual-control-label">
                <span>CAPACITY K ({capacity})</span>
                <input type="range" min={servers} max={20} step={1} value={capacity} onChange={(e) => setCapacity(Number(e.target.value))} style={{ width: '50%', accentColor: 'var(--neon)' }} />
              </label>
            )}
          </div>
        </>
      }
      canvasContent={
        <DiagramCanvas
          title={`LIVE QUEUEING SIMULATION — ${model}`}
          moduleId="queueing-sim"
          exportPrefix={`pod_queue_sim_${model.replace(/\//g, '_')}`}
          statusBadge={
            lockout?.isMatch
              ? 'LOCKED'
              : isUnstable
                ? `UNSTABLE ρ=${offeredRho.toFixed(2)}`
                : `ρ = ${(offeredRho * 100).toFixed(1)}% · ${isRunning ? 'RUNNING' : 'PAUSED'}`
          }
          statusVariant={lockout?.isMatch ? 'error' : isUnstable ? 'warning' : 'optimal'}
          showGridToggle={false}
          metrics={metricsStrip}
          configData={{ model, lambda, mu, servers, capacity }}
          onImportConfig={handleImportConfig}
          onImportError={setImportError}
          legendItems={[
            { label: 'Queued Customer', color: 'var(--viz-series-2)', circle: true },
            { label: 'Busy Server', color: 'var(--viz-optimal)' },
            { label: 'Departed Customer', color: 'var(--viz-series-1)', circle: true },
            ...(isFiniteCap ? [{ label: 'Blocked / Lost Arrival', color: 'var(--viz-critical)', circle: true }] : []),
          ]}
        >
          {renderSvg}
        </DiagramCanvas>
      }
    />
  );
};

export default QueueingSimVisual;
