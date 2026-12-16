import React, { useState, useMemo } from 'react';
import DiagramCanvas from '../DiagramCanvas';
import VisualEditorLayout from '../VisualEditorLayout';
import SvgMathText from '../SvgMathText';
import { useNumberFormat } from '../../../context/NumberFormatContext';
import { formatVizNumber } from '../../../services/visual/chartScaleUtils';
import { checkMatchesCurrentDailyProblem } from '../../../services/dailyChallengesService';

const PRESETS = [
  {
    id: 'capacity_expansion',
    label: 'Plant Expansion (Risk EMV Tree)',
    mode: 'RISK',
    alpha: 0.6,
    states: [
      { name: 'High Demand', prob: 0.45 },
      { name: 'Moderate', prob: 0.35 },
      { name: 'Low Demand', prob: 0.2 },
    ],
    alternatives: [
      { name: 'Build Large Plant', payoffs: [220, 90, -40] },
      { name: 'Expand Medium', payoffs: [140, 110, 20] },
      { name: 'Subcontract', payoffs: [80, 65, 50] },
    ],
  },
  {
    id: 'uncertainty_hurwicz',
    label: 'Market Entry (Hurwicz α Sensitivity)',
    mode: 'UNCERTAINTY',
    alpha: 0.65,
    states: [
      { name: 'Boom', prob: 0.34 },
      { name: 'Steady', prob: 0.33 },
      { name: 'Recession', prob: 0.33 },
    ],
    alternatives: [
      { name: 'Aggressive Launch', payoffs: [300, 100, -120] },
      { name: 'Balanced Rollout', payoffs: [180, 130, 10] },
      { name: 'Status Quo', payoffs: [70, 70, 60] },
    ],
  },
];

const DecisionTreeVisual = () => {
  const { formatConfig } = useNumberFormat();
  const [selectedPreset, setSelectedPreset] = useState(PRESETS[0].id);
  const [mode, setMode] = useState('RISK'); // 'RISK' | 'UNCERTAINTY'
  const [alpha, setAlpha] = useState(0.6);
  const [states, setStates] = useState(PRESETS[0].states);
  const [alternatives, setAlternatives] = useState(PRESETS[0].alternatives);
  const [tooltip, setTooltip] = useState(null);
  const [importError, setImportError] = useState('');

  const applyPreset = (id) => {
    const p = PRESETS.find((item) => item.id === id);
    if (!p) return;
    setSelectedPreset(p.id);
    setMode(p.mode);
    setAlpha(p.alpha);
    setStates(p.states.map((s) => ({ ...s })));
    setAlternatives(p.alternatives.map((a) => ({ ...a, payoffs: [...a.payoffs] })));
    setImportError('');
  };

  const handleRandomize = () => {
    setImportError('');
    const rnd = (lo, hi) => Math.floor(Math.random() * (hi - lo + 1)) + lo;
    const p1 = rnd(20, 50) / 100;
    const p2 = rnd(20, Math.round((1 - p1) * 100) - 10) / 100;
    const p3 = Number((1 - p1 - p2).toFixed(2));
    setStates([
      { name: 'High', prob: p1 },
      { name: 'Medium', prob: p2 },
      { name: 'Low', prob: p3 },
    ]);
    setAlternatives(
      alternatives.map((a) => ({
        ...a,
        payoffs: [rnd(100, 260), rnd(40, 130), rnd(-80, 50)],
      }))
    );
  };

  const lockout = useMemo(
    () =>
      checkMatchesCurrentDailyProblem('DT', {
        environment: mode,
        alternatives: alternatives.map((a) => a.name),
        states: states.map((s) => s.name),
        probabilities: states.map((s) => Number(s.prob)),
        payoffMatrix: alternatives.map((a) => a.payoffs.map(Number)),
        alpha,
      }),
    [mode, alternatives, states, alpha]
  );

  const probSum = useMemo(() => states.reduce((s, st) => s + (Number(st.prob) || 0), 0), [states]);
  const probValid = mode === 'UNCERTAINTY' || Math.abs(probSum - 1) <= 0.02;

  const evalData = useMemo(() => {
    if (lockout?.isMatch) return { locked: true };
    const altScores = alternatives.map((alt) => {
      const nums = alt.payoffs.map((v) => Number(v) || 0);
      const emv = nums.reduce((s, v, idx) => s + v * (Number(states[idx]?.prob) || 0), 0);
      const maxP = Math.max(...nums);
      const minP = Math.min(...nums);
      const hurwicz = alpha * maxP + (1 - alpha) * minP;
      const laplace = nums.reduce((s, v) => s + v, 0) / Math.max(1, nums.length);
      const score = mode === 'RISK' ? emv : hurwicz;
      return {
        name: alt.name,
        payoffs: nums,
        emv,
        hurwicz,
        laplace,
        maxP,
        minP,
        score,
      };
    });
    const bestScore = Math.max(...altScores.map((a) => a.score));
    const bestAlt = altScores.find((a) => Math.abs(a.score - bestScore) < 1e-9) || altScores[0];
    return { altScores, bestScore, bestAlt };
  }, [lockout, alternatives, states, alpha, mode]);

  const handleImportConfig = (imported) => {
    setImportError('');
    if (imported.kind === 'VISUAL_CONFIG' && imported.config?.alternatives && imported.config?.states) {
      if (imported.config.mode) setMode(imported.config.mode);
      if (imported.config.alpha !== undefined) setAlpha(Number(imported.config.alpha));
      setStates(imported.config.states);
      setAlternatives(imported.config.alternatives);
      return;
    }
    const p = imported.payload;
    if (Array.isArray(p.payoffMatrix) && Array.isArray(p.altLabels) && Array.isArray(p.stateLabels)) {
      const probs = Array.isArray(p.probabilities)
        ? p.probabilities
        : Array.from({ length: p.stateLabels.length }, () => Number((1 / p.stateLabels.length).toFixed(3)));
      setStates(p.stateLabels.map((name, i) => ({ name, prob: Number(probs[i] ?? 0) })));
      setAlternatives(p.altLabels.map((name, i) => ({ name, payoffs: p.payoffMatrix[i] || [] })));
    } else {
      setImportError('JSON file does not contain compatible Decision Tree / Decision Theory data.');
    }
  };

  const numAlts = alternatives.length;
  const numStates = states.length;
  const leafCount = numAlts * numStates;
  const W = 940;
  const H = Math.max(540, 105 + leafCount * 52);

  const renderSvg = () => {
    if (lockout?.isMatch) {
      return (
        <text x={W / 2} y={H / 2} fill="var(--error-text)" textAnchor="middle" fontSize="15" fontWeight="700">
          ACTIVE DAILY CHALLENGE LOCKED — SOLVE IN DAILY CHALLENGE
        </text>
      );
    }

    const rootX = 95;
    const rootY = H / 2;
    const chanceX = 410;
    const leafX = 780;

    return (
      <g>
        {/* Root Decision Node (Square) */}
        {evalData.altScores.map((alt, aIdx) => {
          const groupSpan = H - 80;
          const slotH = groupSpan / numAlts;
          const cy = 40 + aIdx * slotH + slotH / 2;
          const isBest = Math.abs(alt.score - evalData.bestScore) < 1e-9;
          const branchColor = isBest ? 'var(--viz-optimal)' : 'var(--viz-edge-default)';

          return (
            <g key={`alt-${aIdx}`}>
              {/* Decision -> Chance edge */}
              <path
                d={`M ${rootX + 16} ${rootY} C ${rootX + 120} ${rootY}, ${chanceX - 140} ${cy}, ${chanceX - 18} ${cy}`}
                fill="none"
                stroke={branchColor}
                strokeWidth={isBest ? 3 : 1.8}
              />

              {/* Pruning double-slash on non-optimal branches */}
              {!isBest && (
                <g>
                  <line x1={(rootX + chanceX) / 2 - 42} y1={(rootY + cy) / 2 - 12} x2={(rootX + chanceX) / 2 - 34} y2={(rootY + cy) / 2 + 12} stroke="var(--viz-critical)" strokeWidth="2.5" />
                  <line x1={(rootX + chanceX) / 2 - 34} y1={(rootY + cy) / 2 - 12} x2={(rootX + chanceX) / 2 - 26} y2={(rootY + cy) / 2 + 12} stroke="var(--viz-critical)" strokeWidth="2.5" />
                </g>
              )}

              {/* Alternative branch label */}
              <text
                x={(rootX + chanceX) / 2 - 22}
                y={cy < rootY ? (rootY + cy) / 2 - 38 : cy > rootY ? (rootY + cy) / 2 + 36 : rootY - 18}
                fill={isBest ? 'var(--viz-optimal)' : 'var(--text-main)'}
                fontSize="12"
                fontWeight="800"
                textAnchor="middle"
              >
                {alt.name}
              </text>

              {/* Chance -> Terminal leaves */}
              {states.map((st, sIdx) => {
                const subSpan = slotH * 0.82;
                const ly = cy - subSpan / 2 + (numStates > 1 ? (sIdx * subSpan) / (numStates - 1) : 0);
                const payoff = alt.payoffs[sIdx] ?? 0;

                return (
                  <g key={`leaf-${aIdx}-${sIdx}`}>
                    <path
                      d={`M ${chanceX + 18} ${cy} C ${chanceX + 110} ${cy}, ${leafX - 130} ${ly}, ${leafX - 16} ${ly}`}
                      fill="none"
                      stroke={isBest ? 'var(--viz-series-1)' : 'var(--viz-edge-default)'}
                      strokeWidth={isBest ? 2 : 1.4}
                    />
                    <text
                      x={(chanceX + leafX) / 2}
                      y={ly - 8}
                      fill="var(--text-dim)"
                      fontSize="11"
                      textAnchor="middle"
                    >
                      {st.name} {mode === 'RISK' ? `(p=${formatVizNumber(st.prob, formatConfig)})` : ''}
                    </text>

                    {/* Terminal Triangle Node */}
                    <polygon
                      points={`${leafX - 12},${ly} ${leafX + 10},${ly - 10} ${leafX + 10},${ly + 10}`}
                      fill="var(--viz-node-bg)"
                      stroke={payoff < 0 ? 'var(--viz-critical)' : 'var(--viz-series-1)'}
                      strokeWidth="2"
                    />
                    <text
                      x={leafX + 20}
                      y={ly + 4}
                      fill={payoff < 0 ? 'var(--viz-critical)' : 'var(--text-main)'}
                      fontSize="12"
                      fontWeight="800"
                      textAnchor="start"
                    >
                      {formatVizNumber(payoff, formatConfig)}
                    </text>
                  </g>
                );
              })}

              {/* Chance Node (Circle) */}
              <g
                onMouseEnter={() =>
                  setTooltip({
                    x: chanceX,
                    y: cy - 20,
                    title: alt.name,
                    lines: [
                      `EMV = ${formatVizNumber(alt.emv, formatConfig)}`,
                      `Hurwicz (α=${alpha}) = ${formatVizNumber(alt.hurwicz, formatConfig)}`,
                      `Laplace = ${formatVizNumber(alt.laplace, formatConfig)}`,
                    ],
                  })
                }
                onMouseLeave={() => setTooltip(null)}
              >
                <circle
                  cx={chanceX}
                  cy={cy}
                  r="18"
                  fill="var(--viz-node-bg)"
                  stroke={isBest ? 'var(--viz-optimal)' : 'var(--viz-series-2)'}
                  strokeWidth={isBest ? 2.8 : 2}
                />
                <text x={chanceX} y={cy + 4} fill="var(--text-main)" fontSize="11" fontWeight="800" textAnchor="middle">
                  ○
                </text>
                <SvgMathText
                  text={`${mode === 'RISK' ? 'EMV' : 'H(α)'}=${formatVizNumber(alt.score, formatConfig)}`}
                  x={chanceX}
                  y={cy - 28}
                  fill={isBest ? 'var(--viz-optimal)' : 'var(--viz-series-2)'}
                  fontSize={11.5}
                  fontWeight={800}
                />
              </g>
            </g>
          );
        })}

        {/* Root Decision Square */}
        <g>
          <rect
            x={rootX - 18}
            y={rootY - 18}
            width="36"
            height="36"
            rx="4"
            fill="var(--viz-node-bg)"
            stroke="var(--viz-optimal)"
            strokeWidth="3"
          />
          <text x={rootX} y={rootY + 5} fill="var(--viz-optimal)" fontSize="14" fontWeight="800" textAnchor="middle">
            D₁
          </text>
          <SvgMathText
            text={`BEST=${formatVizNumber(evalData.bestScore, formatConfig)}`}
            x={rootX}
            y={rootY - 30}
            fill="var(--viz-optimal)"
            fontSize={12}
            fontWeight={800}
          />
        </g>
      </g>
    );
  };

  return (
    <VisualEditorLayout
      controlsTitle="DECISION TREE CONTROLS"
      presets={PRESETS}
      selectedPreset={selectedPreset}
      onSelectPreset={applyPreset}
      onRandomize={handleRandomize}
      onReset={() => applyPreset(selectedPreset)}
      lockoutMsg={lockout?.isMatch ? lockout.message : ''}
      errorMsg={importError || (!probValid ? `State probabilities sum to ${probSum.toFixed(3)} (must equal 1.00).` : '')}
      controlsContent={
        <>
          <div className="visual-control-group">
            <div className="visual-control-label">CRITERION MODE</div>
            <div className="visual-action-row">
              <button type="button" onClick={() => setMode('RISK')} className={`viz-toolbar-btn ${mode === 'RISK' ? 'is-active' : ''}`}>
                RISK (EMV)
              </button>
              <button type="button" onClick={() => setMode('UNCERTAINTY')} className={`viz-toolbar-btn ${mode === 'UNCERTAINTY' ? 'is-active' : ''}`}>
                HURWICZ (α)
              </button>
            </div>
            {mode === 'UNCERTAINTY' && (
              <label className="visual-control-label" style={{ marginTop: '6px' }}>
                <span>OPTIMISM α ({alpha.toFixed(2)})</span>
                <input type="range" min={0} max={1} step={0.05} value={alpha} onChange={(e) => setAlpha(Number(e.target.value))} style={{ width: '52%', accentColor: 'var(--neon)' }} />
              </label>
            )}
          </div>

          <div className="visual-control-group">
            <div className="visual-control-label">
              <span>STATES OF NATURE ({states.length})</span>
              {states.length < 4 && (
                <button
                  type="button"
                  className="viz-toolbar-btn"
                  onClick={() => {
                    setStates((prev) => [...prev, { name: `State ${prev.length + 1}`, prob: 0 }]);
                    setAlternatives((prev) => prev.map((a) => ({ ...a, payoffs: [...a.payoffs, 50] })));
                  }}
                >
                  + STATE
                </button>
              )}
            </div>
            {states.map((st, idx) => (
              <div key={idx} style={{ display: 'grid', gridTemplateColumns: mode === 'RISK' ? 'minmax(0, 1fr) 68px 24px' : 'minmax(0, 1fr) 24px', gap: '4px', alignItems: 'center' }}>
                <input
                  type="text"
                  value={st.name}
                  onChange={(e) => setStates((prev) => prev.map((s, i) => (i === idx ? { ...s, name: e.target.value } : s)))}
                  className="pill-input"
                />
                {mode === 'RISK' && (
                  <input
                    type="number"
                    step="0.05"
                    min="0"
                    max="1"
                    value={st.prob}
                    onChange={(e) => setStates((prev) => prev.map((s, i) => (i === idx ? { ...s, prob: e.target.value } : s)))}
                    className="pill-input"
                  />
                )}
                <button
                  type="button"
                  className="viz-toolbar-btn"
                  disabled={states.length <= 2}
                  onClick={() => {
                    setStates((prev) => prev.filter((_, i) => i !== idx));
                    setAlternatives((prev) => prev.map((a) => ({ ...a, payoffs: a.payoffs.filter((_, i) => i !== idx) })));
                  }}
                  style={{ padding: '3px 5px' }}
                >
                  ×
                </button>
              </div>
            ))}
          </div>

          <div className="visual-control-group">
            <div className="visual-control-label">
              <span>ALTERNATIVES &amp; PAYOFFS</span>
              {alternatives.length < 5 && (
                <button
                  type="button"
                  className="viz-toolbar-btn"
                  onClick={() =>
                    setAlternatives((prev) => [
                      ...prev,
                      { name: `Option ${prev.length + 1}`, payoffs: states.map(() => 60) },
                    ])
                  }
                >
                  + ALT
                </button>
              )}
            </div>
            {alternatives.map((alt, aIdx) => (
              <div key={aIdx} style={{ display: 'flex', flexDirection: 'column', gap: '4px', borderTop: aIdx > 0 ? '1px solid var(--border-subtle)' : 'none', paddingTop: aIdx > 0 ? '6px' : 0 }}>
                <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                  <input
                    type="text"
                    value={alt.name}
                    onChange={(e) => setAlternatives((prev) => prev.map((a, i) => (i === aIdx ? { ...a, name: e.target.value } : a)))}
                    className="pill-input"
                    style={{ flex: 1 }}
                  />
                  <button
                    type="button"
                    className="viz-toolbar-btn"
                    disabled={alternatives.length <= 2}
                    onClick={() => setAlternatives((prev) => prev.filter((_, i) => i !== aIdx))}
                    style={{ padding: '3px 6px' }}
                  >
                    ×
                  </button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: `repeat(${states.length}, minmax(0, 1fr))`, gap: '4px' }}>
                  {states.map((st, sIdx) => (
                    <input
                      key={sIdx}
                      type="number"
                      step="any"
                      value={alt.payoffs[sIdx] ?? 0}
                      title={st.name}
                      onChange={(e) =>
                        setAlternatives((prev) =>
                          prev.map((a, i) => {
                            if (i !== aIdx) return a;
                            const np = [...a.payoffs];
                            np[sIdx] = e.target.value;
                            return { ...a, payoffs: np };
                          })
                        )
                      }
                      className="pill-input"
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </>
      }
      canvasContent={
        <DiagramCanvas
          title="DECISION TREE ROLLBACK DIAGRAM"
          moduleId="decision-tree"
          exportPrefix="pod_decision_tree"
          viewBoxWidth={W}
          viewBoxHeight={H}
          statusBadge={
            lockout?.isMatch
              ? 'LOCKED'
              : !probValid
                ? 'CHECK Σp = 1'
                : `OPTIMAL: ${evalData.bestAlt?.name}`
          }
          statusVariant={lockout?.isMatch || !probValid ? 'error' : 'optimal'}
          tooltip={tooltip}
          showGridToggle={false}
          metrics={
            !lockout?.isMatch
              ? [
                  { label: 'Recommended', value: evalData.bestAlt?.name || '—', highlight: true },
                  {
                    label: mode === 'RISK' ? 'Best EMV' : `Best Hurwicz (α=${alpha})`,
                    value: formatVizNumber(evalData.bestScore, formatConfig),
                    highlight: true,
                  },
                ]
              : []
          }
          configData={{ mode, alpha, states, alternatives }}
          onImportConfig={handleImportConfig}
          onImportError={setImportError}
          legendItems={[
            { label: '□ Decision Node', color: 'var(--viz-optimal)' },
            { label: '○ Chance Node', color: 'var(--viz-series-2)', circle: true },
            { label: '△ Terminal Payoff', color: 'var(--viz-series-1)' },
            { label: '// Pruned Branch', color: 'var(--viz-critical)' },
          ]}
        >
          {renderSvg}
        </DiagramCanvas>
      }
    />
  );
};

export default DecisionTreeVisual;
