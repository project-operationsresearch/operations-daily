import React, { useState, useMemo, useRef } from 'react';
import DiagramCanvas from '../DiagramCanvas';
import VisualEditorLayout from '../VisualEditorLayout';
import SvgMathText from '../SvgMathText';
import { useNumberFormat } from '../../../context/NumberFormatContext';
import { layoutCircularGraph, buildEdgePath } from '../../../services/visual/graphLayoutEngine';
import { formatVizNumber } from '../../../services/visual/chartScaleUtils';
import {
  solveMarkovNStep,
  solveMarkovSteadyState,
  solveAbsorbingMarkov,
} from '../../../services/or2/markovChainEngine';
import { checkMatchesCurrentDailyProblem } from '../../../services/dailyChallengesService';

const PRESETS = [
  {
    id: 'weather_ergodic',
    label: '3-State Ergodic Weather Chain',
    mode: 'STEADY_STATE',
    states: ['Sunny', 'Cloudy', 'Rainy'],
    matrix: [
      [0.7, 0.2, 0.1],
      [0.3, 0.4, 0.3],
      [0.2, 0.3, 0.5],
    ],
    initDist: [1, 0, 0],
  },
  {
    id: 'absorbing_credit',
    label: '4-State Absorbing Credit Chain',
    mode: 'ABSORBING',
    states: ['Paid', 'BadDebt', 'Current', 'Delinq'],
    matrix: [
      [1, 0, 0, 0],
      [0, 1, 0, 0],
      [0.5, 0.05, 0.3, 0.15],
      [0.2, 0.3, 0.3, 0.2],
    ],
    initDist: [0, 0, 1, 0],
  },
];

const MarkovChainVisual = () => {
  const { formatConfig } = useNumberFormat();
  const [selectedPreset, setSelectedPreset] = useState(PRESETS[0].id);
  const [mode, setMode] = useState('STEADY_STATE'); // 'STEADY_STATE' | 'N_STEP' | 'ABSORBING'
  const [states, setStates] = useState(PRESETS[0].states);
  const [matrix, setMatrix] = useState(PRESETS[0].matrix);
  const [initDist, setInitDist] = useState(PRESETS[0].initDist);
  const [nSteps, setNSteps] = useState(4);
  const [dragOverrides, setDragOverrides] = useState({});
  const dragRef = useRef({ id: null, startX: 0, startY: 0, origX: 0, origY: 0 });
  const [tooltip, setTooltip] = useState(null);
  const [importError, setImportError] = useState('');

  const applyPreset = (id) => {
    const p = PRESETS.find((item) => item.id === id);
    if (!p) return;
    setSelectedPreset(p.id);
    setMode(p.mode);
    setStates([...p.states]);
    setMatrix(p.matrix.map((r) => [...r]));
    setInitDist([...p.initDist]);
    setDragOverrides({});
    setImportError('');
  };

  const handleRandomize = () => {
    setImportError('');
    setDragOverrides({});
    const n = states.length;
    const nextMat = Array.from({ length: n }, () => {
      const raw = Array.from({ length: n }, () => Math.floor(Math.random() * 9) + 1);
      const sum = raw.reduce((a, b) => a + b, 0);
      const row = raw.map((v) => Number((v / sum).toFixed(2)));
      const diff = Number((1 - row.reduce((a, b) => a + b, 0)).toFixed(2));
      row[0] = Number((row[0] + diff).toFixed(2));
      return row;
    });
    setMatrix(nextMat);
    setMode('STEADY_STATE');
  };

  const lockout = useMemo(
    () =>
      checkMatchesCurrentDailyProblem('MC', {
        states,
        matrix,
      }),
    [states, matrix]
  );

  const solved = useMemo(() => {
    if (lockout?.isMatch) return { locked: true };
    if (mode === 'N_STEP') {
      return solveMarkovNStep({ states, matrix, steps: nSteps, initialDistribution: initDist });
    }
    if (mode === 'ABSORBING') {
      return solveAbsorbingMarkov({ states, matrix });
    }
    return solveMarkovSteadyState({ states, matrix });
  }, [lockout, mode, states, matrix, nSteps, initDist]);

  const basePos = useMemo(
    () => layoutCircularGraph(states.map((s) => ({ id: s })), 450, 270, 230, 160),
    [states]
  );

  const handleImportConfig = (imported) => {
    setImportError('');
    if (imported.kind === 'VISUAL_CONFIG' && Array.isArray(imported.config?.matrix)) {
      if (imported.config.states) setStates(imported.config.states);
      setMatrix(imported.config.matrix);
      if (imported.config.mode) setMode(imported.config.mode);
      if (imported.config.initDist) setInitDist(imported.config.initDist);
      if (imported.config.nSteps !== undefined) setNSteps(Number(imported.config.nSteps));
      setDragOverrides({});
      return;
    }
    const p = imported.payload;
    if (Array.isArray(p.labels) && Array.isArray(p.matrix)) {
      setStates(p.labels);
      setMatrix(p.matrix.map((row) => row.map((v) => Number(v) || 0)));
      setInitDist(Array.from({ length: p.labels.length }, (_, i) => (i === 0 ? 1 : 0)));
      setDragOverrides({});
    } else {
      setImportError('JSON file does not contain compatible Markov Chain state/matrix data.');
    }
  };

  const getPos = (id) => dragOverrides[id] || basePos[id] || { x: 450, y: 270 };
  const startDrag = (id, ev) => {
    ev.stopPropagation();
    const p = getPos(id);
    dragRef.current = { id, startX: ev.clientX, startY: ev.clientY, origX: p.x, origY: p.y };
  };
  const moveDrag = (ev) => {
    if (!dragRef.current.id) return;
    setDragOverrides((prev) => ({
      ...prev,
      [dragRef.current.id]: {
        x: dragRef.current.origX + (ev.clientX - dragRef.current.startX),
        y: dragRef.current.origY + (ev.clientY - dragRef.current.startY),
      },
    }));
  };
  const stopDrag = () => {
    dragRef.current.id = null;
  };

  const renderSvg = () => {
    if (lockout?.isMatch) {
      return (
        <text x="450" y="270" fill="var(--error-text)" textAnchor="middle" fontSize="15" fontWeight="700">
          ACTIVE DAILY CHALLENGE LOCKED — SOLVE IN DAILY CHALLENGE
        </text>
      );
    }

    const n = states.length;
    const stateBadges =
      mode === 'STEADY_STATE'
        ? solved?.steadyState
        : mode === 'N_STEP'
          ? solved?.finalDistribution
          : null;

    return (
      <g onPointerMove={moveDrag} onPointerUp={stopDrag} onPointerLeave={stopDrag}>
        <defs>
          <marker id="mc-arrow" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto">
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="var(--viz-edge-default)" />
          </marker>
          <marker id="mc-arrow-hi" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="var(--viz-series-1)" />
          </marker>
        </defs>

        {/* Directed Transition Edges */}
        {Array.from({ length: n }, (_, i) =>
          Array.from({ length: n }, (__, j) => {
            const prob = Number(matrix[i]?.[j]) || 0;
            if (prob <= 1e-6) return null;
            const u = states[i];
            const v = states[j];
            const p1 = getPos(u);
            const p2 = getPos(v);
            const isSelf = i === j;
            const hasReverse = !isSelf && (Number(matrix[j]?.[i]) || 0) > 1e-6;
            const angleOut = Math.atan2(p1.y - 270, p1.x - 450);

            const pathObj = buildEdgePath(p1, p2, {
              curved: hasReverse,
              curveOffset: 34,
              startRadius: 30,
              endRadius: 32,
              isSelfLoop: isSelf,
              loopAngle: angleOut,
            });
            if (!pathObj) return null;

            const isHeavy = prob >= 0.45;
            const dxM = p2.x - p1.x;
            const dyM = p2.y - p1.y;
            const lenM = Math.hypot(dxM, dyM) || 1;
            const isDiagonalCross = !isSelf && n >= 4 && lenM > 220;
            const shiftT = isDiagonalCross ? (i < j ? -0.15 : 0.15) : 0;
            const lblX = pathObj.labelX + dxM * shiftT;
            const lblY = pathObj.labelY + dyM * shiftT;

            return (
              <g key={`e-${i}-${j}`}>
                <path
                  d={pathObj.d}
                  fill="none"
                  stroke={isHeavy ? 'var(--viz-series-1)' : 'var(--viz-edge-default)'}
                  strokeWidth={1.2 + prob * 2.4}
                  markerEnd={isHeavy ? 'url(#mc-arrow-hi)' : 'url(#mc-arrow)'}
                />
                <rect
                  x={lblX - 18}
                  y={lblY - 9}
                  width="36"
                  height="18"
                  rx="4"
                  fill="var(--viz-tooltip-bg)"
                  stroke="var(--border-subtle)"
                  strokeWidth="1"
                />
                <text
                  x={lblX}
                  y={lblY + 4}
                  fill={isHeavy ? 'var(--viz-series-1)' : 'var(--text-main)'}
                  fontSize="10.5"
                  fontWeight="700"
                  textAnchor="middle"
                >
                  {formatVizNumber(prob, formatConfig)}
                </text>
              </g>
            );
          })
        )}

        {/* State Nodes */}
        {states.map((st, idx) => {
          const pos = getPos(st);
          const isAbsorbing = Math.abs((Number(matrix[idx]?.[idx]) || 0) - 1) < 1e-6;
          const badgeVal = stateBadges?.[idx];

          return (
            <g
              key={st}
              data-no-pan="true"
              style={{ cursor: 'grab' }}
              onPointerDown={(ev) => startDrag(st, ev)}
              onMouseEnter={() =>
                setTooltip({
                  x: pos.x,
                  y: pos.y - 32,
                  title: `STATE: ${st}`,
                  lines: [
                    isAbsorbing ? 'Absorbing State (P_ii = 1)' : 'Transient / Ergodic State',
                    ...(badgeVal ? [`Probability = ${badgeVal}`] : []),
                    ...(solved?.meanRecurrence?.[idx] ? [`Mean Recurrence m_${idx + 1} = ${solved.meanRecurrence[idx]}`] : []),
                  ],
                })
              }
              onMouseLeave={() => setTooltip(null)}
            >
              <circle
                cx={pos.x}
                cy={pos.y}
                r="30"
                fill="var(--viz-node-bg)"
                stroke={isAbsorbing ? 'var(--viz-optimal)' : 'var(--viz-node-border)'}
                strokeWidth={isAbsorbing ? 3 : 2.2}
              />
              {isAbsorbing && (
                <circle cx={pos.x} cy={pos.y} r="24" fill="none" stroke="var(--viz-optimal)" strokeWidth="1.4" strokeDasharray="3 2" />
              )}
              <text x={pos.x} y={pos.y + 4} fill="var(--text-main)" fontSize="12" fontWeight="800" textAnchor="middle">
                {st.slice(0, 8)}
              </text>
              {badgeVal && (
                <SvgMathText
                  text={`${mode === 'STEADY_STATE' ? 'π*' : `π^(${nSteps})`}=${badgeVal}`}
                  x={pos.x}
                  y={pos.y > 270 && (Number(matrix[idx]?.[idx]) || 0) > 1e-6 ? pos.y - 40 : pos.y + 44}
                  fill="var(--viz-series-2)"
                  fontSize={11}
                  fontWeight={800}
                />
              )}
            </g>
          );
        })}
      </g>
    );
  };

  return (
    <VisualEditorLayout
      controlsTitle="MARKOV CHAIN CONTROLS"
      presets={PRESETS}
      selectedPreset={selectedPreset}
      onSelectPreset={applyPreset}
      onRandomize={handleRandomize}
      onReset={() => applyPreset(selectedPreset)}
      lockoutMsg={lockout?.isMatch ? lockout.message : ''}
      errorMsg={importError || (solved?.error ? solved.error : '')}
      controlsContent={
        <>
          <div className="visual-control-group">
            <div className="visual-control-label">ANALYSIS MODE</div>
            <div className="visual-action-row">
              {[
                { id: 'STEADY_STATE', label: 'STEADY STATE π*' },
                { id: 'N_STEP', label: 'n-STEP P^n' },
                { id: 'ABSORBING', label: 'ABSORBING' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`viz-toolbar-btn ${mode === m.id ? 'is-active' : ''}`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            {mode === 'N_STEP' && (
              <label className="visual-control-label" style={{ marginTop: '6px' }}>
                <span>STEPS (n = {nSteps})</span>
                <input type="range" min={1} max={12} value={nSteps} onChange={(e) => setNSteps(Number(e.target.value))} style={{ width: '58%', accentColor: 'var(--neon)' }} />
              </label>
            )}
          </div>

          <div className="visual-control-group">
            <div className="visual-control-label">
              <span>TRANSITION MATRIX P ({states.length}×{states.length})</span>
              <div style={{ display: 'flex', gap: '4px' }}>
                {states.length < 5 && (
                  <button
                    type="button"
                    className="viz-toolbar-btn"
                    onClick={() => {
                      const nextName = `S${states.length + 1}`;
                      setStates((prev) => [...prev, nextName]);
                      setMatrix((prev) => [...prev.map((r) => [...r, 0]), [...Array(states.length).fill(0), 1]]);
                      setInitDist((prev) => [...prev, 0]);
                    }}
                  >
                    +
                  </button>
                )}
                {states.length > 2 && (
                  <button
                    type="button"
                    className="viz-toolbar-btn"
                    onClick={() => {
                      setStates((prev) => prev.slice(0, -1));
                      setMatrix((prev) => prev.slice(0, -1).map((r) => r.slice(0, -1)));
                      setInitDist((prev) => prev.slice(0, -1));
                    }}
                  >
                    −
                  </button>
                )}
              </div>
            </div>

            <div className="viz-matrix-scroll">
              <div style={{ display: 'grid', gridTemplateColumns: `repeat(${states.length}, minmax(54px, 1fr))`, gap: '4px', minWidth: `${states.length * 58}px` }}>
                {states.map((st, idx) => (
                  <input
                    key={idx}
                    type="text"
                    value={st}
                    onChange={(e) => setStates((prev) => prev.map((s, i) => (i === idx ? e.target.value : s)))}
                    className="pill-input"
                    style={{ fontSize: '0.72rem', textAlign: 'center' }}
                  />
                ))}
              </div>

              {matrix.map((row, rIdx) => (
                <div key={rIdx} style={{ display: 'grid', gridTemplateColumns: `repeat(${states.length}, minmax(54px, 1fr))`, gap: '4px', minWidth: `${states.length * 58}px` }}>
                  {row.map((val, cIdx) => (
                    <input
                      key={cIdx}
                      type="number"
                      step="0.05"
                      min="0"
                      max="1"
                      value={val}
                      onChange={(e) =>
                        setMatrix((prev) =>
                          prev.map((r, ri) => (ri === rIdx ? r.map((v, ci) => (ci === cIdx ? e.target.value : v)) : r))
                        )
                      }
                      className="pill-input"
                      style={{ fontSize: '0.74rem' }}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </>
      }
      canvasContent={
        <DiagramCanvas
          title="MARKOV CHAIN STATE TRANSITION DIGRAPH"
          moduleId="markov-chain"
          exportPrefix="pod_markov_chain"
          statusBadge={
            lockout?.isMatch
              ? 'LOCKED'
              : solved?.error
                ? 'CHECK MATRIX'
                : mode === 'ABSORBING'
                  ? `${solved.absLabels?.length || 0} ABSORBING`
                  : mode === 'N_STEP'
                    ? `STEP n = ${nSteps}`
                    : 'STEADY STATE π*'
          }
          statusVariant={lockout?.isMatch || solved?.error ? 'error' : 'optimal'}
          tooltip={tooltip}
          showGridToggle={false}
          extraToolbar={
            Object.keys(dragOverrides).length > 0 ? (
              <button type="button" className="viz-toolbar-btn" onClick={() => setDragOverrides({})}>
                RESET NODES
              </button>
            ) : null
          }
          metrics={
            !lockout?.isMatch && !solved?.error
              ? mode === 'STEADY_STATE'
                ? (solved.labels || []).map((lbl, i) => ({
                    label: `π*(${lbl})`,
                    value: solved.steadyState?.[i] || '—',
                    highlight: true,
                  }))
                : mode === 'N_STEP'
                  ? (solved.labels || []).map((lbl, i) => ({
                      label: `π^(${nSteps})(${lbl})`,
                      value: solved.finalDistribution?.[i] || '—',
                    }))
                  : (solved.transLabels || []).map((lbl, i) => ({
                      label: `E[steps|${lbl}]`,
                      value: solved.expectedSteps?.[i] || '—',
                      highlight: true,
                    }))
              : []
          }
          configData={{ mode, states, matrix, initDist, nSteps }}
          onImportConfig={handleImportConfig}
          onImportError={setImportError}
          legendItems={[
            { label: 'Dominant Transition (p ≥ 0.45)', color: 'var(--viz-series-1)' },
            { label: 'Absorbing State (Double Ring)', color: 'var(--viz-optimal)', circle: true },
          ]}
        >
          {renderSvg}
        </DiagramCanvas>
      }
    />
  );
};

export default MarkovChainVisual;
