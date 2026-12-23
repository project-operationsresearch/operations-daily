import React, { useState, useMemo } from 'react';
import DiagramCanvas from '../DiagramCanvas';
import VisualEditorLayout from '../VisualEditorLayout';

const PRESETS = [
  {
    id: 'oee_press_line',
    label: 'OEE Waterfall: Stamping Press Line',
    mode: 'OEE_WATERFALL',
    subView: 'SMED',
    problem: 'Stamping Press Line — Shift OEE Breakdown',
    oee: {
      calendarTime: 480,
      plannedDowntime: 40,
      breakdowns: 30,
      setupChangeover: 25,
      speedLoss: 45,
      defectLoss: 18,
      startupLoss: 12,
    },
    smed: {
      plannedShiftMin: 480,
      changeoversPerShift: 4,
      beforeInternal: 52,
      beforeExternal: 10,
      afterInternal: 17,
      afterExternal: 28,
    },
    fiveS: {
      sort: 4,
      setInOrder: 3.5,
      shine: 4.5,
      standardize: 3,
      sustain: 2.5,
      target: 4,
    },
  },
  {
    id: 'smed_die_swap',
    label: 'SMED Changeover: Die Swap Reduction (67%)',
    mode: 'SMED_5S',
    subView: 'SMED',
    problem: 'SMED Die Swap Internal Setup Reduction',
    oee: {
      calendarTime: 480,
      plannedDowntime: 30,
      breakdowns: 20,
      setupChangeover: 20,
      speedLoss: 30,
      defectLoss: 12,
      startupLoss: 8,
    },
    smed: {
      plannedShiftMin: 480,
      changeoversPerShift: 4,
      beforeInternal: 52,
      beforeExternal: 10,
      afterInternal: 17,
      afterExternal: 28,
    },
    fiveS: {
      sort: 4,
      setInOrder: 3.5,
      shine: 4.5,
      standardize: 3,
      sustain: 2.5,
      target: 4,
    },
  },
  {
    id: 'five_s_audit',
    label: '5S Audit Radar: Assembly Cell A',
    mode: 'SMED_5S',
    subView: 'FIVE_S',
    problem: 'Assembly Cell A — 5S Workplace Audit',
    oee: {
      calendarTime: 480,
      plannedDowntime: 30,
      breakdowns: 20,
      setupChangeover: 20,
      speedLoss: 30,
      defectLoss: 12,
      startupLoss: 8,
    },
    smed: {
      plannedShiftMin: 480,
      changeoversPerShift: 4,
      beforeInternal: 52,
      beforeExternal: 10,
      afterInternal: 17,
      afterExternal: 28,
    },
    fiveS: {
      sort: 4.5,
      setInOrder: 4.0,
      shine: 4.5,
      standardize: 3.2,
      sustain: 2.8,
      target: 4.0,
    },
  },
];

const FIVE_S_LABELS = [
  { key: 'sort', label: '1. Sort (Seiri)' },
  { key: 'setInOrder', label: '2. Set in Order (Seiton)' },
  { key: 'shine', label: '3. Shine (Seiso)' },
  { key: 'standardize', label: '4. Standardize (Seiketsu)' },
  { key: 'sustain', label: '5. Sustain (Shitsuke)' },
];

const TpmOeeVisual = () => {
  const [selectedPreset, setSelectedPreset] = useState(PRESETS[0].id);
  const [mode, setMode] = useState(PRESETS[0].mode);
  const [subView, setSubView] = useState(PRESETS[0].subView);
  const [problem, setProblem] = useState(PRESETS[0].problem);
  const [oee, setOee] = useState({ ...PRESETS[0].oee });
  const [smed, setSmed] = useState({ ...PRESETS[0].smed });
  const [fiveS, setFiveS] = useState({ ...PRESETS[0].fiveS });
  const [tooltip, setTooltip] = useState(null);
  const [importError, setImportError] = useState('');

  const applyPreset = (id) => {
    const p = PRESETS.find((it) => it.id === id);
    if (!p) return;
    setSelectedPreset(p.id);
    setMode(p.mode);
    setSubView(p.subView);
    setProblem(p.problem);
    setOee({ ...p.oee });
    setSmed({ ...p.smed });
    setFiveS({ ...p.fiveS });
    setTooltip(null);
    setImportError('');
  };

  const handleImportConfig = (imported) => {
    setImportError('');
    setTooltip(null);
    const cfg = imported?.kind === 'VISUAL_CONFIG' ? imported.config : imported?.payload;
    if (!cfg || typeof cfg !== 'object') {
      setImportError('JSON file does not contain valid TPM / OEE data.');
      return;
    }
    if (cfg.mode === 'OEE_WATERFALL' || cfg.mode === 'SMED_5S') setMode(cfg.mode);
    if (cfg.subView === 'SMED' || cfg.subView === 'FIVE_S') setSubView(cfg.subView);
    if (typeof cfg.problem === 'string' && cfg.problem.trim()) setProblem(cfg.problem);
    if (cfg.oee && typeof cfg.oee === 'object') setOee({ ...cfg.oee });
    if (cfg.smed && typeof cfg.smed === 'object') setSmed({ ...cfg.smed });
    if (cfg.fiveS && typeof cfg.fiveS === 'object') setFiveS({ ...cfg.fiveS });
    setSelectedPreset('');
  };

  const oeeCalc = useMemo(() => {
    const cal = Math.max(1, Number(oee.calendarTime) || 480);
    const plannedStop = Math.max(0, Number(oee.plannedDowntime) || 0);
    const plannedProd = Math.max(1, cal - plannedStop);
    const bd = Math.max(0, Number(oee.breakdowns) || 0);
    const su = Math.max(0, Number(oee.setupChangeover) || 0);
    const opTime = Math.max(0, plannedProd - bd - su);
    const spd = Math.max(0, Number(oee.speedLoss) || 0);
    const netOp = Math.max(0, opTime - spd);
    const def = Math.max(0, Number(oee.defectLoss) || 0);
    const start = Math.max(0, Number(oee.startupLoss) || 0);
    const valOp = Math.max(0, netOp - def - start);

    const avail = opTime / plannedProd;
    const perf = opTime > 0 ? netOp / opTime : 0;
    const qual = netOp > 0 ? valOp / netOp : 0;
    const oeePct = avail * perf * qual * 100;
    const teepPct = (valOp / cal) * 100;

    return {
      cal,
      plannedStop,
      plannedProd,
      bd,
      su,
      opTime,
      spd,
      netOp,
      def,
      start,
      valOp,
      availPct: avail * 100,
      perfPct: perf * 100,
      qualPct: qual * 100,
      oeePct,
      teepPct,
    };
  }, [oee]);

  const smedCalc = useMemo(() => {
    const bInt = Math.max(0, Number(smed.beforeInternal) || 0);
    const bExt = Math.max(0, Number(smed.beforeExternal) || 0);
    const aInt = Math.max(0, Number(smed.afterInternal) || 0);
    const aExt = Math.max(0, Number(smed.afterExternal) || 0);
    const shift = Math.max(1, Number(smed.plannedShiftMin) || 480);
    const co = Math.max(0, Number(smed.changeoversPerShift) || 1);
    const redMin = bInt - aInt;
    const redPct = bInt > 0 ? (redMin / bInt) * 100 : 0;
    const availGain = ((redMin * co) / shift) * 100;
    return { bInt, bExt, aInt, aExt, redMin, redPct, availGain, bTot: bInt + bExt, aTot: aInt + aExt };
  }, [smed]);

  const fiveSCalc = useMemo(() => {
    const vals = FIVE_S_LABELS.map((f) => Math.min(5, Math.max(1, Number(fiveS[f.key]) || 1)));
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
    const pct = (avg / 5) * 100;
    return { vals, avg, pct, target: Math.min(5, Math.max(1, Number(fiveS.target) || 4)) };
  }, [fiveS]);

  const W = 960;
  const H = 560;

  const renderWaterfallSvg = (showGrid) => {
    const bars = [
      { label: 'Calendar\nTime', top: oeeCalc.cal, h: oeeCalc.cal, color: 'var(--viz-series-1)', kind: 'total' },
      { label: 'Planned\nStop', top: oeeCalc.cal, h: oeeCalc.plannedStop, color: 'var(--text-muted)', kind: 'loss' },
      { label: 'Planned\nProd.', top: oeeCalc.plannedProd, h: oeeCalc.plannedProd, color: 'var(--viz-series-2)', kind: 'sub' },
      { label: 'Break-\ndowns', top: oeeCalc.plannedProd, h: oeeCalc.bd, color: 'var(--viz-critical)', kind: 'loss' },
      { label: 'Setup &\nChange.', top: oeeCalc.plannedProd - oeeCalc.bd, h: oeeCalc.su, color: 'var(--viz-critical)', kind: 'loss' },
      { label: 'Operating\nTime', top: oeeCalc.opTime, h: oeeCalc.opTime, color: 'var(--viz-series-2)', kind: 'sub' },
      { label: 'Speed &\nStops', top: oeeCalc.opTime, h: oeeCalc.spd, color: 'var(--viz-warning)', kind: 'loss' },
      { label: 'Net Op.\nTime', top: oeeCalc.netOp, h: oeeCalc.netOp, color: 'var(--viz-series-5)', kind: 'sub' },
      { label: 'Defects &\nStartup', top: oeeCalc.netOp, h: oeeCalc.def + oeeCalc.start, color: 'var(--viz-critical)', kind: 'loss' },
      { label: 'Valuable\nOp. Time', top: oeeCalc.valOp, h: oeeCalc.valOp, color: 'var(--viz-optimal)', kind: 'final' },
    ];

    const chartLeft = 68;
    const chartRight = W - 40;
    const chartTop = 122;
    const chartH = 342;
    const baseY = chartTop + chartH;
    const stepW = (chartRight - chartLeft) / bars.length;
    const barW = stepW * 0.68;
    const sy = (val) => baseY - (val / oeeCalc.cal) * chartH;

    return (
      <g>
        {showGrid && (
          <g opacity="0.14">
            {[0.25, 0.5, 0.75, 1].map((t) => (
              <line key={t} x1={chartLeft} y1={sy(oeeCalc.cal * t)} x2={chartRight} y2={sy(oeeCalc.cal * t)} stroke="var(--viz-grid-major)" strokeWidth="1" />
            ))}
          </g>
        )}
        <text x={W / 2} y="34" fill="var(--text-main)" fontFamily="Orbitron, monospace" fontSize="15.5" fontWeight="800" textAnchor="middle">
          {problem.toUpperCase()}
        </text>
        <text x={W / 2} y="53" fill="var(--text-muted)" fontSize="10.5" fontWeight="700" textAnchor="middle">
          TPM SIX BIG LOSSES WATERFALL · OEE = AVAILABILITY × PERFORMANCE × QUALITY
        </text>

        {/* KPI Badges Row */}
        {[
          { lbl: 'AVAILABILITY', val: `${oeeCalc.availPct.toFixed(1)}%`, col: 'var(--viz-series-2)' },
          { lbl: 'PERFORMANCE', val: `${oeeCalc.perfPct.toFixed(1)}%`, col: 'var(--viz-warning)' },
          { lbl: 'QUALITY', val: `${oeeCalc.qualPct.toFixed(1)}%`, col: 'var(--viz-series-5)' },
          { lbl: 'OEE', val: `${oeeCalc.oeePct.toFixed(1)}%`, col: 'var(--viz-optimal)' },
          { lbl: 'TEEP', val: `${oeeCalc.teepPct.toFixed(1)}%`, col: 'var(--viz-series-1)' },
        ].map((k, idx) => {
          const bw = 152;
          const bx = (W - (5 * bw + 4 * 14)) / 2 + idx * (bw + 14);
          return (
            <g key={k.lbl}>
              <rect x={bx} y="68" width={bw} height="40" rx="6" fill="var(--viz-surface)" stroke={k.col} strokeWidth="1.6" />
              <text x={bx + bw / 2} y="83" fill="var(--text-muted)" fontSize="8.8" fontWeight="800" textAnchor="middle">{k.lbl}</text>
              <text x={bx + bw / 2} y="101" fill={k.col} fontSize="13.5" fontWeight="800" textAnchor="middle">{k.val}</text>
            </g>
          );
        })}

        <line x1={chartLeft} y1={baseY} x2={chartRight} y2={baseY} stroke="var(--border-subtle)" strokeWidth="1.5" />
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <text key={`yl-${t}`} x={chartLeft - 8} y={sy(oeeCalc.cal * t) + 4} fill="var(--text-muted)" fontSize="9.5" textAnchor="end">
            {Math.round(oeeCalc.cal * t)}m
          </text>
        ))}

        {bars.map((b, i) => {
          const bx = chartLeft + i * stepW + (stepW - barW) / 2;
          const yTop = sy(b.top);
          const yBot = b.kind === 'loss' ? sy(Math.max(0, b.top - b.h)) : baseY;
          const bh = Math.max(2, yBot - yTop);
          const lines = b.label.split('\n');
          return (
            <g
              key={i}
              style={{ cursor: 'pointer' }}
              onMouseMove={(e) =>
                setTooltip({
                  x: e.clientX,
                  y: e.clientY,
                  title: b.label.replace(/\n/g, ' '),
                  lines: [`Duration: ${b.h.toFixed(1)} min`, `Share of Calendar: ${((b.h / oeeCalc.cal) * 100).toFixed(1)}%`],
                })
              }
              onMouseLeave={() => setTooltip(null)}
            >
              <rect x={bx} y={yTop} width={barW} height={bh} rx="4" fill={b.color} fillOpacity={b.kind === 'loss' ? '0.82' : '0.88'} stroke={b.color} strokeWidth="1" />
              <text x={bx + barW / 2} y={yTop - 6} fill="var(--text-main)" fontSize="10" fontWeight="800" textAnchor="middle">
                {b.kind === 'loss' ? `-${Math.round(b.h)}` : Math.round(b.h)}m
              </text>
              {lines.map((ln, lIdx) => (
                <text key={lIdx} x={bx + barW / 2} y={baseY + 18 + lIdx * 13} fill="var(--text-dim)" fontSize="9.5" fontWeight="700" textAnchor="middle">
                  {ln}
                </text>
              ))}
            </g>
          );
        })}
      </g>
    );
  };

  const renderSmedSvg = (showGrid) => {
    const maxVal = Math.max(smedCalc.bTot, smedCalc.aTot, 10) * 1.15;
    const baseY = 468;
    const chartH = 310;
    const sy = (v) => (v / maxVal) * chartH;

    const cols = [
      { label: 'BEFORE SMED', internal: smedCalc.bInt, external: smedCalc.bExt, x: 240 },
      { label: 'AFTER SMED', internal: smedCalc.aInt, external: smedCalc.aExt, x: 560 },
    ];
    const barW = 160;

    return (
      <g>
        {showGrid && (
          <g opacity="0.14">
            {[0.25, 0.5, 0.75, 1].map((t) => (
              <line key={t} x1="140" y1={baseY - t * chartH} x2="820" y2={baseY - t * chartH} stroke="var(--viz-grid-major)" />
            ))}
          </g>
        )}
        <text x={W / 2} y="34" fill="var(--text-main)" fontFamily="Orbitron, monospace" fontSize="15.5" fontWeight="800" textAnchor="middle">
          {problem.toUpperCase()}
        </text>
        <text x={W / 2} y="53" fill="var(--text-muted)" fontSize="10.5" fontWeight="700" textAnchor="middle">
          SMED BEFORE vs. AFTER CHANGEOVER · INTERNAL (STOPPED) vs. EXTERNAL (RUNNING)
        </text>

        <rect x="260" y="72" width="440" height="44" rx="8" fill="var(--viz-surface)" stroke="var(--viz-optimal)" strokeWidth="1.8" />
        <text x={W / 2} y="99" fill="var(--viz-optimal)" fontSize="13" fontWeight="800" textAnchor="middle">
          INTERNAL SAVED: {smedCalc.redMin.toFixed(1)} min ({smedCalc.redPct.toFixed(1)}%) · +{smedCalc.availGain.toFixed(1)}% AVAIL.
        </text>

        <line x1="140" y1={baseY} x2="820" y2={baseY} stroke="var(--border-subtle)" strokeWidth="1.6" />
        {cols.map((c) => {
          const intH = sy(c.internal);
          const extH = sy(c.external);
          return (
            <g key={c.label}>
              <rect x={c.x} y={baseY - intH} width={barW} height={Math.max(0, intH)} fill="var(--viz-critical)" fillOpacity="0.86" rx="3" />
              {intH > 22 && (
                <g>
                  <rect
                    x={c.x + barW / 2 - 48}
                    y={baseY - intH / 2 - 11}
                    width="96"
                    height="22"
                    rx="4"
                    fill="var(--viz-bg)"
                    fillOpacity="0.86"
                    stroke="var(--viz-critical)"
                    strokeWidth="0.8"
                  />
                  <text x={c.x + barW / 2} y={baseY - intH / 2 + 4} fill="var(--text-main)" fontSize="11.5" fontWeight="800" textAnchor="middle">
                    INT: {c.internal}m
                  </text>
                </g>
              )}
              <rect x={c.x} y={baseY - intH - extH} width={barW} height={Math.max(0, extH)} fill="var(--viz-optimal)" fillOpacity="0.82" rx="3" />
              {extH > 22 && (
                <g>
                  <rect
                    x={c.x + barW / 2 - 48}
                    y={baseY - intH - extH / 2 - 11}
                    width="96"
                    height="22"
                    rx="4"
                    fill="var(--viz-bg)"
                    fillOpacity="0.86"
                    stroke="var(--viz-optimal)"
                    strokeWidth="0.8"
                  />
                  <text x={c.x + barW / 2} y={baseY - intH - extH / 2 + 4} fill="var(--text-main)" fontSize="11" fontWeight="800" textAnchor="middle">
                    EXT: {c.external}m
                  </text>
                </g>
              )}
              <text x={c.x + barW / 2} y={baseY - intH - extH - 10} fill="var(--text-main)" fontSize="11.5" fontWeight="800" textAnchor="middle">
                Total: {c.internal + c.external} min
              </text>
              <text x={c.x + barW / 2} y={baseY + 26} fill="var(--text-dim)" fontSize="12" fontWeight="800" textAnchor="middle">
                {c.label}
              </text>
            </g>
          );
        })}
      </g>
    );
  };

  const renderFiveSRadarSvg = () => {
    const cx = W / 2;
    const cy = 302;
    const maxR = 178;
    const angleFor = (i) => -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    const pt = (i, score) => {
      const r = (score / 5) * maxR;
      const a = angleFor(i);
      return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    };

    const scorePts = fiveSCalc.vals.map((v, i) => pt(i, v).join(',')).join(' ');
    const targetPts = FIVE_S_LABELS.map((_, i) => pt(i, fiveSCalc.target).join(',')).join(' ');

    return (
      <g>
        <text x={W / 2} y="34" fill="var(--text-main)" fontFamily="Orbitron, monospace" fontSize="15.5" fontWeight="800" textAnchor="middle">
          {problem.toUpperCase()}
        </text>
        <text x={W / 2} y="53" fill="var(--text-muted)" fontSize="10.5" fontWeight="700" textAnchor="middle">
          5S WORKPLACE AUDIT RADAR · OVERALL SCORE: {fiveSCalc.avg.toFixed(2)} / 5.00 ({fiveSCalc.pct.toFixed(1)}%)
        </text>

        {/* Rings */}
        {[1, 2, 3, 4, 5].map((lvl) => (
          <polygon
            key={lvl}
            points={FIVE_S_LABELS.map((_, i) => pt(i, lvl).join(',')).join(' ')}
            fill="none"
            stroke="var(--border-subtle)"
            strokeWidth="1"
          />
        ))}
        {/* Axes & Labels */}
        {FIVE_S_LABELS.map((f, i) => {
          const [x, y] = pt(i, 5);
          const [lx, ly] = pt(i, 5.95);
          return (
            <g key={f.key}>
              <line x1={cx} y1={cy} x2={x} y2={y} stroke="var(--border-subtle)" strokeWidth="1" />
              <text x={lx} y={ly} fill="var(--text-main)" fontSize="11.2" fontWeight="800" textAnchor="middle">
                {f.label}
              </text>
              <text x={lx} y={ly + 15} fill="var(--viz-series-2)" fontSize="10.5" fontWeight="800" textAnchor="middle">
                {fiveSCalc.vals[i].toFixed(1)} / 5
              </text>
            </g>
          );
        })}

        {/* Target Polygon */}
        <polygon points={targetPts} fill="none" stroke="var(--viz-warning)" strokeWidth="2" strokeDasharray="6 4" />
        {/* Actual Score Polygon */}
        <polygon points={scorePts} fill="var(--viz-optimal)" fillOpacity="0.32" stroke="var(--viz-optimal)" strokeWidth="2.4" />
        {fiveSCalc.vals.map((v, i) => {
          const [px, py] = pt(i, v);
          return <circle key={i} cx={px} cy={py} r="5" fill="var(--viz-optimal)" stroke="var(--viz-bg)" strokeWidth="1.5" />;
        })}
      </g>
    );
  };

  const configData = { mode, subView, problem, oee, smed, fiveS };

  const metrics =
    mode === 'OEE_WATERFALL'
      ? [
          { label: 'OEE', value: `${oeeCalc.oeePct.toFixed(1)}%`, highlight: true },
          { label: 'TEEP', value: `${oeeCalc.teepPct.toFixed(1)}%` },
          { label: 'A × P × Q', value: `${oeeCalc.availPct.toFixed(0)}·${oeeCalc.perfPct.toFixed(0)}·${oeeCalc.qualPct.toFixed(0)}%` },
        ]
      : subView === 'SMED'
        ? [
            { label: 'INT SAVED', value: `${smedCalc.redMin.toFixed(1)}m (${smedCalc.redPct.toFixed(0)}%)`, highlight: true },
            { label: 'AVAIL GAIN', value: `+${smedCalc.availGain.toFixed(1)}%` },
          ]
        : [
            { label: '5S AVG', value: `${fiveSCalc.avg.toFixed(2)} / 5`, highlight: true },
            { label: '5S RATING', value: `${fiveSCalc.pct.toFixed(1)}%` },
          ];

  const legendItems =
    mode === 'OEE_WATERFALL'
      ? [
          { label: 'Valuable Time / OEE', color: 'var(--viz-optimal)' },
          { label: 'Downtime / Quality Losses', color: 'var(--viz-critical)' },
          { label: 'Speed / Performance Loss', color: 'var(--viz-warning)' },
        ]
      : subView === 'SMED'
        ? [
            { label: 'Internal Setup (Stopped)', color: 'var(--viz-critical)' },
            { label: 'External Setup (Running)', color: 'var(--viz-optimal)' },
          ]
        : [
            { label: 'Actual 5S Audit', color: 'var(--viz-optimal)' },
            { label: 'Target Level', color: 'var(--viz-warning)', dashed: true },
          ];

  return (
    <VisualEditorLayout
      controlsTitle="TPM OEE & 5S / SMED"
      presets={PRESETS}
      selectedPreset={selectedPreset}
      onSelectPreset={applyPreset}
      onRandomize={() => applyPreset(PRESETS[Math.floor(Math.random() * PRESETS.length)].id)}
      onReset={() => applyPreset(selectedPreset || PRESETS[0].id)}
      errorMsg={importError}
      controlsContent={
        <>
          <div className="visual-control-group">
            <span className="visual-control-label">DIAGRAM MODE</span>
            <div className="visual-action-row" style={{ gap: '6px' }}>
              <button
                type="button"
                className={`pill-button ${mode === 'OEE_WATERFALL' ? 'is-active' : ''}`}
                onClick={() => setMode('OEE_WATERFALL')}
                style={{ flex: 1, fontSize: '0.7rem', padding: '5px 6px' }}
              >
                OEE WATERFALL
              </button>
              <button
                type="button"
                className={`pill-button ${mode === 'SMED_5S' ? 'is-active' : ''}`}
                onClick={() => setMode('SMED_5S')}
                style={{ flex: 1, fontSize: '0.7rem', padding: '5px 6px' }}
              >
                SMED / 5S
              </button>
            </div>
            {mode === 'SMED_5S' && (
              <div className="visual-action-row" style={{ gap: '6px', marginTop: '6px' }}>
                <button
                  type="button"
                  className={`pill-button ${subView === 'SMED' ? 'is-active' : ''}`}
                  onClick={() => setSubView('SMED')}
                  style={{ flex: 1, fontSize: '0.7rem', padding: '4px 6px' }}
                >
                  SMED BAR
                </button>
                <button
                  type="button"
                  className={`pill-button ${subView === 'FIVE_S' ? 'is-active' : ''}`}
                  onClick={() => setSubView('FIVE_S')}
                  style={{ flex: 1, fontSize: '0.7rem', padding: '4px 6px' }}
                >
                  5S RADAR
                </button>
              </div>
            )}
            <label className="visual-control-label" style={{ flexDirection: 'column', alignItems: 'stretch', gap: '4px', marginTop: '6px' }}>
              <span>TITLE</span>
              <input type="text" value={problem} onChange={(e) => setProblem(e.target.value)} className="pill-input" style={{ width: '100%' }} />
            </label>
          </div>

          {mode === 'OEE_WATERFALL' && (
            <div className="visual-control-group">
              <span className="visual-control-label">TIME &amp; LOSSES (MIN)</span>
              {[
                ['calendarTime', 'Calendar Time'],
                ['plannedDowntime', 'Planned Downtime'],
                ['breakdowns', 'Breakdowns'],
                ['setupChangeover', 'Setup / Changeover'],
                ['speedLoss', 'Speed / Minor Stops'],
                ['defectLoss', 'Defects / Rework'],
                ['startupLoss', 'Startup Rejects'],
              ].map(([k, lbl]) => (
                <label key={k} className="visual-control-label" style={{ fontSize: '0.72rem' }}>
                  <span>{lbl}</span>
                  <input
                    type="number"
                    min="0"
                    value={oee[k]}
                    onChange={(e) => setOee((p) => ({ ...p, [k]: Math.max(0, Number(e.target.value) || 0) }))}
                    className="pill-input"
                    style={{ width: '74px', textAlign: 'center', fontSize: '0.74rem', padding: '3px 5px' }}
                  />
                </label>
              ))}
            </div>
          )}

          {mode === 'SMED_5S' && subView === 'SMED' && (
            <div className="visual-control-group">
              <span className="visual-control-label">SMED PARAMETERS (MIN)</span>
              {[
                ['plannedShiftMin', 'Planned Shift'],
                ['changeoversPerShift', 'Changeovers / Shift'],
                ['beforeInternal', 'Before Internal'],
                ['beforeExternal', 'Before External'],
                ['afterInternal', 'After Internal'],
                ['afterExternal', 'After External'],
              ].map(([k, lbl]) => (
                <label key={k} className="visual-control-label" style={{ fontSize: '0.72rem' }}>
                  <span>{lbl}</span>
                  <input
                    type="number"
                    min="0"
                    value={smed[k]}
                    onChange={(e) => setSmed((p) => ({ ...p, [k]: Math.max(0, Number(e.target.value) || 0) }))}
                    className="pill-input"
                    style={{ width: '74px', textAlign: 'center', fontSize: '0.74rem', padding: '3px 5px' }}
                  />
                </label>
              ))}
            </div>
          )}

          {mode === 'SMED_5S' && subView === 'FIVE_S' && (
            <div className="visual-control-group">
              <span className="visual-control-label">5S AUDIT SCORES (1–5)</span>
              {[...FIVE_S_LABELS, { key: 'target', label: 'Target Level' }].map((f) => (
                <label key={f.key} className="visual-control-label" style={{ fontSize: '0.72rem' }}>
                  <span>{f.label}</span>
                  <input
                    type="number"
                    min="1"
                    max="5"
                    step="0.5"
                    value={fiveS[f.key]}
                    onChange={(e) => setFiveS((p) => ({ ...p, [f.key]: Math.min(5, Math.max(1, Number(e.target.value) || 1)) }))}
                    className="pill-input"
                    style={{ width: '68px', textAlign: 'center', fontSize: '0.74rem', padding: '3px 5px' }}
                  />
                </label>
              ))}
            </div>
          )}
        </>
      }
      canvasContent={
        <DiagramCanvas
          title={mode === 'OEE_WATERFALL' ? 'TPM OEE WATERFALL' : subView === 'SMED' ? 'SMED CHANGEOVER BAR' : '5S AUDIT RADAR'}
          moduleId="tpm-oee"
          exportPrefix={mode === 'OEE_WATERFALL' ? 'tpm_oee_waterfall' : subView === 'SMED' ? 'smed_comparison' : 'five_s_radar'}
          viewBoxWidth={W}
          viewBoxHeight={H}
          statusBadge={
            mode === 'OEE_WATERFALL'
              ? `OEE ${oeeCalc.oeePct.toFixed(1)}%`
              : subView === 'SMED'
                ? `-${smedCalc.redPct.toFixed(0)}% INT`
                : `5S ${fiveSCalc.pct.toFixed(0)}%`
          }
          statusVariant="optimal"
          metrics={metrics}
          legendItems={legendItems}
          tooltip={tooltip}
          configData={configData}
          onImportConfig={handleImportConfig}
          onImportError={setImportError}
        >
          {({ showGrid }) =>
            mode === 'OEE_WATERFALL'
              ? renderWaterfallSvg(showGrid)
              : subView === 'SMED'
                ? renderSmedSvg(showGrid)
                : renderFiveSRadarSvg()
          }
        </DiagramCanvas>
      }
    />
  );
};

export default TpmOeeVisual;
