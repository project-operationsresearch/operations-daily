import React, { useState, useMemo } from 'react';
import DiagramCanvas from '../DiagramCanvas';
import VisualEditorLayout from '../VisualEditorLayout';
import { useNumberFormat } from '../../../context/NumberFormatContext';
import { computeNiceTicks, createLinearScale, formatVizNumber } from '../../../services/visual/chartScaleUtils';

const PRESETS = [
  {
    id: 'hist_capable',
    label: 'Histogram: Capable Shaft Diameter (mm)',
    mode: 'HISTOGRAM',
    rawValuesText:
      '24.98, 25.01, 25.03, 24.96, 25.00, 25.02, 24.99, 25.04, 24.97, 25.01, 24.99, 25.00, 25.02, 24.95, 25.05, 25.01, 24.98, 25.00, 25.03, 24.97, 25.01, 24.99, 25.02, 25.00, 24.98, 25.01, 24.96, 25.04',
    binRule: 'STURGES',
    manualBins: 6,
    showMeanSigma: true,
    showSpecs: true,
    lsl: 24.85,
    usl: 25.15,
    target: 25.0,
  },
  {
    id: 'hist_shifted',
    label: 'Histogram: Off-Center Fill Weight (g)',
    mode: 'HISTOGRAM',
    rawValuesText:
      '501.2, 502.4, 503.1, 500.8, 502.9, 504.2, 501.7, 503.5, 502.1, 505.4, 501.9, 502.8, 503.6, 500.4, 502.5, 504.8, 501.6, 503.0, 502.3, 506.1, 501.5, 503.2, 502.7, 504.0, 501.8, 503.4, 502.0, 502.6',
    binRule: 'SQRT',
    manualBins: 6,
    showMeanSigma: true,
    showSpecs: true,
    lsl: 495,
    usl: 505,
    target: 500,
  },
  {
    id: 'scatter_stratified',
    label: 'Scatter: Cure Temp vs Strength (3 Shifts)',
    mode: 'SCATTER',
    xLabel: 'Cure Temp (°C)',
    yLabel: 'Tensile Strength (MPa)',
    stratify: true,
    showTrendline: true,
    points: [
      { id: 1, x: 140, y: 42.1, group: 'Shift A' },
      { id: 2, x: 145, y: 44.3, group: 'Shift A' },
      { id: 3, x: 150, y: 45.8, group: 'Shift A' },
      { id: 4, x: 155, y: 48.2, group: 'Shift A' },
      { id: 5, x: 160, y: 50.1, group: 'Shift A' },
      { id: 6, x: 165, y: 51.9, group: 'Shift A' },
      { id: 7, x: 142, y: 40.5, group: 'Shift B' },
      { id: 8, x: 148, y: 43.0, group: 'Shift B' },
      { id: 9, x: 153, y: 44.7, group: 'Shift B' },
      { id: 10, x: 158, y: 46.8, group: 'Shift B' },
      { id: 11, x: 163, y: 48.5, group: 'Shift B' },
      { id: 12, x: 168, y: 50.4, group: 'Shift B' },
      { id: 13, x: 144, y: 44.8, group: 'Shift C' },
      { id: 14, x: 151, y: 47.4, group: 'Shift C' },
      { id: 15, x: 156, y: 49.5, group: 'Shift C' },
      { id: 16, x: 162, y: 51.7, group: 'Shift C' },
      { id: 17, x: 166, y: 53.2, group: 'Shift C' },
      { id: 18, x: 170, y: 54.9, group: 'Shift C' },
    ],
  },
  {
    id: 'scatter_inverse',
    label: 'Scatter: Line Speed vs Defect Rate (2 Lines)',
    mode: 'SCATTER',
    xLabel: 'Line Speed (units/min)',
    yLabel: 'Defect Rate (%)',
    stratify: true,
    showTrendline: true,
    points: [
      { id: 1, x: 30, y: 1.1, group: 'Line 1' },
      { id: 2, x: 35, y: 1.4, group: 'Line 1' },
      { id: 3, x: 40, y: 1.8, group: 'Line 1' },
      { id: 4, x: 45, y: 2.3, group: 'Line 1' },
      { id: 5, x: 50, y: 2.9, group: 'Line 1' },
      { id: 6, x: 55, y: 3.5, group: 'Line 1' },
      { id: 7, x: 60, y: 4.2, group: 'Line 1' },
      { id: 8, x: 65, y: 5.0, group: 'Line 1' },
      { id: 9, x: 32, y: 1.6, group: 'Line 2' },
      { id: 10, x: 38, y: 2.1, group: 'Line 2' },
      { id: 11, x: 44, y: 2.8, group: 'Line 2' },
      { id: 12, x: 48, y: 3.2, group: 'Line 2' },
      { id: 13, x: 54, y: 4.1, group: 'Line 2' },
      { id: 14, x: 58, y: 4.7, group: 'Line 2' },
      { id: 15, x: 62, y: 5.4, group: 'Line 2' },
      { id: 16, x: 68, y: 6.3, group: 'Line 2' },
    ],
  },
];

const GROUP_COLORS = [
  'var(--viz-series-1)',
  'var(--viz-series-2)',
  'var(--viz-series-3)',
  'var(--viz-series-5)',
  'var(--viz-series-6)',
  'var(--viz-series-4)',
];

function clonePoints(pts) {
  return pts.map((p, i) => ({
    id: p.id ?? i + 1,
    x: Number(p.x) || 0,
    y: Number(p.y) || 0,
    group: String(p.group || 'Group A'),
  }));
}

const QcStatsPlotVisual = () => {
  const { formatConfig } = useNumberFormat();
  const [selectedPreset, setSelectedPreset] = useState(PRESETS[0].id);
  const [mode, setMode] = useState('HISTOGRAM');

  // Histogram state
  const [rawValuesText, setRawValuesText] = useState(PRESETS[0].rawValuesText);
  const [binRule, setBinRule] = useState(PRESETS[0].binRule);
  const [manualBins, setManualBins] = useState(PRESETS[0].manualBins);
  const [showMeanSigma, setShowMeanSigma] = useState(true);
  const [showSpecs, setShowSpecs] = useState(true);
  const [lsl, setLsl] = useState(PRESETS[0].lsl);
  const [usl, setUsl] = useState(PRESETS[0].usl);
  const [target, setTarget] = useState(PRESETS[0].target);

  // Scatter state
  const [xLabel, setXLabel] = useState(PRESETS[2].xLabel);
  const [yLabel, setYLabel] = useState(PRESETS[2].yLabel);
  const [stratify, setStratify] = useState(true);
  const [showTrendline, setShowTrendline] = useState(true);
  const [points, setPoints] = useState(() => clonePoints(PRESETS[2].points));

  const [tooltip, setTooltip] = useState(null);
  const [importError, setImportError] = useState('');

  const applyPreset = (id) => {
    const p = PRESETS.find((item) => item.id === id);
    if (!p) return;
    setSelectedPreset(p.id);
    setMode(p.mode);
    setTooltip(null);
    setImportError('');
    if (p.mode === 'HISTOGRAM') {
      setRawValuesText(p.rawValuesText);
      setBinRule(p.binRule);
      setManualBins(p.manualBins);
      setShowMeanSigma(p.showMeanSigma);
      setShowSpecs(p.showSpecs);
      setLsl(p.lsl);
      setUsl(p.usl);
      setTarget(p.target);
    } else {
      setXLabel(p.xLabel);
      setYLabel(p.yLabel);
      setStratify(p.stratify);
      setShowTrendline(p.showTrendline);
      setPoints(clonePoints(p.points));
    }
  };

  const handleRandomize = () => {
    const pick = PRESETS[Math.floor(Math.random() * PRESETS.length)];
    applyPreset(pick.id);
  };

  const handleModeChange = (nextMode) => {
    setMode(nextMode);
    setTooltip(null);
    const matching = PRESETS.find((p) => p.mode === nextMode);
    if (matching) setSelectedPreset(matching.id);
  };

  const handleImportConfig = (imported) => {
    setImportError('');
    setTooltip(null);
    const cfg = imported?.kind === 'VISUAL_CONFIG' ? imported.config : imported?.payload;
    if (!cfg || typeof cfg !== 'object') {
      setImportError('JSON file does not contain valid Histogram / Scatter settings.');
      return;
    }
    const nextMode = cfg.mode === 'SCATTER' ? 'SCATTER' : 'HISTOGRAM';
    setMode(nextMode);
    if (typeof cfg.rawValuesText === 'string') setRawValuesText(cfg.rawValuesText);
    if (['STURGES', 'SQRT', 'MANUAL'].includes(cfg.binRule)) setBinRule(cfg.binRule);
    if (Number.isFinite(Number(cfg.manualBins))) {
      setManualBins(Math.max(3, Math.min(15, Math.round(Number(cfg.manualBins)))));
    }
    if (typeof cfg.showMeanSigma === 'boolean') setShowMeanSigma(cfg.showMeanSigma);
    if (typeof cfg.showSpecs === 'boolean') setShowSpecs(cfg.showSpecs);
    if (Number.isFinite(Number(cfg.lsl))) setLsl(Number(cfg.lsl));
    if (Number.isFinite(Number(cfg.usl))) setUsl(Number(cfg.usl));
    if (Number.isFinite(Number(cfg.target))) setTarget(Number(cfg.target));
    if (typeof cfg.xLabel === 'string') setXLabel(cfg.xLabel);
    if (typeof cfg.yLabel === 'string') setYLabel(cfg.yLabel);
    if (typeof cfg.stratify === 'boolean') setStratify(cfg.stratify);
    if (typeof cfg.showTrendline === 'boolean') setShowTrendline(cfg.showTrendline);
    if (Array.isArray(cfg.points) && cfg.points.length >= 2) {
      setPoints(clonePoints(cfg.points));
    }
  };

  const histStats = useMemo(() => {
    if (mode !== 'HISTOGRAM') return null;
    const nums = rawValuesText
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map(Number)
      .filter(Number.isFinite);

    if (nums.length < 3) {
      return { error: 'Enter at least 3 valid numeric observations for the Histogram.' };
    }

    const n = nums.length;
    const mean = nums.reduce((a, v) => a + v, 0) / n;
    const variance = nums.reduce((a, v) => a + (v - mean) ** 2, 0) / Math.max(1, n - 1);
    const stdDev = Math.sqrt(variance);

    const k =
      binRule === 'SQRT'
        ? Math.max(3, Math.min(15, Math.ceil(Math.sqrt(n))))
        : binRule === 'MANUAL'
        ? Math.max(3, Math.min(15, Math.round(Number(manualBins) || 6)))
        : Math.max(3, Math.min(15, Math.ceil(1 + Math.log2(n))));

    let minVal = Math.min(...nums);
    let maxVal = Math.max(...nums);
    if (Math.abs(maxVal - minVal) < 1e-9) {
      minVal -= 0.5;
      maxVal += 0.5;
    }
    const binW = (maxVal - minVal) / k;

    const bins = Array.from({ length: k }, (_, i) => ({
      idx: i,
      x0: minVal + i * binW,
      x1: minVal + (i + 1) * binW,
      mid: minVal + (i + 0.5) * binW,
      count: 0,
    }));

    nums.forEach((v) => {
      const idx = Math.min(k - 1, Math.max(0, Math.floor((v - minVal) / binW)));
      bins[idx].count += 1;
    });

    const maxCount = Math.max(1, ...bins.map((b) => b.count));

    const lslNum = Number(lsl);
    const uslNum = Number(usl);
    const targetNum = Number(target);
    const specsValid = showSpecs && Number.isFinite(lslNum) && Number.isFinite(uslNum) && uslNum > lslNum;

    let cp = null;
    let cpk = null;
    let outOfSpecCount = 0;
    if (specsValid) {
      outOfSpecCount = nums.filter((v) => v < lslNum || v > uslNum).length;
      if (stdDev > 1e-12) {
        cp = (uslNum - lslNum) / (6 * stdDev);
        const cpu = (uslNum - mean) / (3 * stdDev);
        const cpl = (mean - lslNum) / (3 * stdDev);
        cpk = Math.min(cpu, cpl);
      }
    }

    return {
      n,
      mean,
      stdDev,
      binCount: k,
      binW,
      bins,
      maxCount,
      minVal,
      maxVal,
      specsValid,
      lslNum,
      uslNum,
      targetNum: Number.isFinite(targetNum) ? targetNum : null,
      cp,
      cpk,
      outOfSpecCount,
    };
  }, [mode, rawValuesText, binRule, manualBins, showSpecs, lsl, usl, target]);

  const scatterStats = useMemo(() => {
    if (mode !== 'SCATTER') return null;
    const valid = points
      .map((p, i) => ({
        id: p.id ?? i + 1,
        x: Number(p.x),
        y: Number(p.y),
        group: String(p.group || 'Default').trim() || 'Default',
      }))
      .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));

    if (valid.length < 3) {
      return { error: 'Enter at least 3 valid (X, Y) points for the Scatter Plot.' };
    }

    const n = valid.length;
    const meanX = valid.reduce((a, p) => a + p.x, 0) / n;
    const meanY = valid.reduce((a, p) => a + p.y, 0) / n;
    let sxx = 0;
    let syy = 0;
    let sxy = 0;
    valid.forEach((p) => {
      const dx = p.x - meanX;
      const dy = p.y - meanY;
      sxx += dx * dx;
      syy += dy * dy;
      sxy += dx * dy;
    });

    const hasSlope = sxx > 1e-12;
    const slope = hasSlope ? sxy / sxx : 0;
    const intercept = meanY - slope * meanX;
    const r = sxx > 1e-12 && syy > 1e-12 ? sxy / Math.sqrt(sxx * syy) : null;
    const r2 = r !== null ? r * r : null;

    const groups = [];
    valid.forEach((p) => {
      if (!groups.includes(p.group)) groups.push(p.group);
    });
    const groupColorMap = {};
    groups.forEach((g, idx) => {
      groupColorMap[g] = GROUP_COLORS[idx % GROUP_COLORS.length];
    });

    return {
      n,
      points: valid,
      meanX,
      meanY,
      hasSlope,
      slope,
      intercept,
      r,
      r2,
      groups,
      groupColorMap,
    };
  }, [mode, points]);

  const showPointTooltip = (e, fallbackX, fallbackY, payload) => {
    const vp = e.currentTarget.closest('.viz-svg-viewport')?.getBoundingClientRect();
    if (vp) {
      setTooltip({ x: e.clientX - vp.left, y: e.clientY - vp.top, ...payload });
    } else {
      setTooltip({ x: fallbackX, y: fallbackY, ...payload });
    }
  };

  const W = 960;
  const H = 560;
  const PAD = { left: 82, right: 44, top: 48, bottom: 72 };
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  const renderSvg = (showGrid) => {
    if (mode === 'HISTOGRAM') {
      if (!histStats || histStats.error) return null;

      let xMin = histStats.minVal;
      let xMax = histStats.maxVal;
      if (histStats.specsValid) {
        xMin = Math.min(xMin, histStats.lslNum);
        xMax = Math.max(xMax, histStats.uslNum);
      }
      const xPad = Math.max(1e-4, (xMax - xMin) * 0.08);
      const xTicks = computeNiceTicks(xMin - xPad, xMax + xPad, 7);
      const sx = createLinearScale(xTicks.domainMin, xTicks.domainMax, PAD.left, PAD.left + plotW);

      let maxExpectedNormal = 0;
      if (showMeanSigma && histStats.stdDev > 1e-12) {
        maxExpectedNormal =
          (histStats.n * histStats.binW) / (histStats.stdDev * Math.sqrt(2 * Math.PI));
      }
      const yMax = Math.max(histStats.maxCount, maxExpectedNormal);
      const yTicks = computeNiceTicks(0, Math.ceil(yMax * 1.15), 6);
      const sy = createLinearScale(0, yTicks.domainMax, PAD.top + plotH, PAD.top);

      // Build Normal Curve overlay points
      const curvePts = [];
      if (showMeanSigma && histStats.stdDev > 1e-12) {
        const steps = 64;
        for (let i = 0; i <= steps; i++) {
          const xVal = xTicks.domainMin + (i / steps) * (xTicks.domainMax - xTicks.domainMin);
          const z = (xVal - histStats.mean) / histStats.stdDev;
          const density = Math.exp(-0.5 * z * z) / (histStats.stdDev * Math.sqrt(2 * Math.PI));
          const expectedFreq = histStats.n * histStats.binW * density;
          curvePts.push(`${sx(xVal).toFixed(1)},${sy(expectedFreq).toFixed(1)}`);
        }
      }

      return (
        <g>
          <rect
            x={PAD.left}
            y={PAD.top}
            width={plotW}
            height={plotH}
            fill="var(--viz-surface)"
            fillOpacity="0.6"
            stroke="var(--border-subtle)"
            strokeWidth="1.2"
          />

          {/* Gridlines & Ticks */}
          {yTicks.ticks
            .filter((t) => t >= 0 && t <= yTicks.domainMax + 1e-6)
            .map((t, i) => {
              const py = sy(t);
              return (
                <g key={`hy-${i}`}>
                  {showGrid && (
                    <line x1={PAD.left} y1={py} x2={PAD.left + plotW} y2={py} stroke="var(--viz-grid-minor)" strokeWidth="1" />
                  )}
                  <text x={PAD.left - 10} y={py + 4} fill="var(--viz-axis)" fontSize="11" fontWeight="700" textAnchor="end">
                    {formatVizNumber(t, formatConfig)}
                  </text>
                </g>
              );
            })}

          {xTicks.ticks.map((t, i) => {
            const px = sx(t);
            return (
              <g key={`hx-${i}`}>
                {showGrid && (
                  <line x1={px} y1={PAD.top} x2={px} y2={PAD.top + plotH} stroke="var(--viz-grid-minor)" strokeWidth="1" />
                )}
                <line x1={px} y1={PAD.top + plotH} x2={px} y2={PAD.top + plotH + 5} stroke="var(--viz-axis)" strokeWidth="1.5" />
                <text x={px} y={PAD.top + plotH + 20} fill="var(--viz-axis)" fontSize="11" fontWeight="700" textAnchor="middle">
                  {formatVizNumber(t, formatConfig)}
                </text>
              </g>
            );
          })}

          <text x={PAD.left + plotW / 2} y={H - 18} fill="var(--viz-axis-label)" fontSize="11.5" fontWeight="800" textAnchor="middle">
            MEASUREMENT VALUE (N = {histStats.n}, {histStats.binCount} BINS)
          </text>
          <text
            x={26}
            y={PAD.top + plotH / 2}
            fill="var(--viz-axis-label)"
            fontSize="11.5"
            fontWeight="800"
            textAnchor="middle"
            transform={`rotate(-90 26 ${PAD.top + plotH / 2})`}
          >
            FREQUENCY
          </text>

          {/* Histogram Bars */}
          {histStats.bins.map((b) => {
            const bx0 = sx(b.x0);
            const bx1 = sx(b.x1);
            const bw = Math.max(4, bx1 - bx0 - 2);
            const by = sy(b.count);
            const bh = Math.max(0, PAD.top + plotH - by);
            const outsideSpec =
              histStats.specsValid && (b.mid < histStats.lslNum || b.mid > histStats.uslNum);
            const barColor = outsideSpec ? 'var(--viz-critical)' : 'var(--viz-series-1)';
            const pct = ((b.count / histStats.n) * 100).toFixed(1);

            return (
              <g
                key={b.idx}
                style={{ cursor: 'pointer' }}
                onMouseEnter={(e) =>
                  showPointTooltip(e, bx0 + bw / 2, by, {
                    title: `BIN ${b.idx + 1}`,
                    lines: [
                      `Range: [${formatVizNumber(b.x0, formatConfig)}, ${formatVizNumber(b.x1, formatConfig)})`,
                      `Count: ${b.count} (${pct}%)`,
                    ],
                  })
                }
                onMouseLeave={() => setTooltip(null)}
              >
                <rect
                  x={bx0 + 1}
                  y={by}
                  width={bw}
                  height={bh}
                  rx="2"
                  fill={barColor}
                  fillOpacity="0.45"
                  stroke={barColor}
                  strokeWidth="1.8"
                />
                {b.count > 0 && (
                  <text
                    x={bx0 + 1 + bw / 2}
                    y={Math.max(PAD.top + 14, by - 5)}
                    fill="var(--text-main)"
                    fontSize="10.5"
                    fontWeight="800"
                    textAnchor="middle"
                  >
                    {b.count}
                  </text>
                )}
              </g>
            );
          })}

          {/* Normal Distribution Curve */}
          {curvePts.length > 1 && (
            <polyline
              points={curvePts.join(' ')}
              fill="none"
              stroke="var(--viz-series-2)"
              strokeWidth="2.4"
              style={{ pointerEvents: 'none' }}
            />
          )}

          {/* Mean & ±1σ Markers */}
          {showMeanSigma && (
            <g style={{ pointerEvents: 'none' }}>
              <line
                x1={sx(histStats.mean)}
                y1={PAD.top}
                x2={sx(histStats.mean)}
                y2={PAD.top + plotH}
                stroke="var(--viz-optimal)"
                strokeWidth="2"
              />
              <text x={sx(histStats.mean)} y={PAD.top + 12} fill="var(--viz-optimal)" fontSize="10.5" fontWeight="800" textAnchor="middle">
                x̄={formatVizNumber(histStats.mean, formatConfig)}
              </text>
              {histStats.stdDev > 1e-12 &&
                [-1, 1].map((sign) => {
                  const mx = sx(histStats.mean + sign * histStats.stdDev);
                  return (
                    <g key={sign}>
                      <line
                        x1={mx}
                        y1={PAD.top + 32}
                        x2={mx}
                        y2={PAD.top + plotH}
                        stroke="var(--viz-series-5)"
                        strokeWidth="1.5"
                        strokeDasharray="4 4"
                      />
                      <text x={mx} y={PAD.top + 27} fill="var(--viz-series-5)" fontSize="10" fontWeight="700" textAnchor="middle">
                        {sign > 0 ? '+1s' : '−1s'}
                      </text>
                    </g>
                  );
                })}
            </g>
          )}

          {/* Specification Limits (LSL / USL / Target) */}
          {histStats.specsValid && (
            <g style={{ pointerEvents: 'none' }}>
              <line
                x1={sx(histStats.lslNum)}
                y1={PAD.top}
                x2={sx(histStats.lslNum)}
                y2={PAD.top + plotH}
                stroke="var(--viz-critical)"
                strokeWidth="2"
                strokeDasharray="6 4"
              />
              <text x={sx(histStats.lslNum) + 4} y={PAD.top + 32} fill="var(--viz-critical)" fontSize="10.5" fontWeight="800">
                LSL {formatVizNumber(histStats.lslNum, formatConfig)}
              </text>

              <line
                x1={sx(histStats.uslNum)}
                y1={PAD.top}
                x2={sx(histStats.uslNum)}
                y2={PAD.top + plotH}
                stroke="var(--viz-critical)"
                strokeWidth="2"
                strokeDasharray="6 4"
              />
              <text
                x={sx(histStats.uslNum) - 4}
                y={PAD.top + 32}
                fill="var(--viz-critical)"
                fontSize="10.5"
                fontWeight="800"
                textAnchor="end"
              >
                USL {formatVizNumber(histStats.uslNum, formatConfig)}
              </text>

              {histStats.targetNum !== null &&
                histStats.targetNum >= xTicks.domainMin &&
                histStats.targetNum <= xTicks.domainMax && (
                  <line
                    x1={sx(histStats.targetNum)}
                    y1={PAD.top}
                    x2={sx(histStats.targetNum)}
                    y2={PAD.top + plotH}
                    stroke="var(--viz-series-3)"
                    strokeWidth="1.6"
                    strokeDasharray="2 4"
                  />
                )}
            </g>
          )}
        </g>
      );
    }

    // SCATTER MODE
    if (!scatterStats || scatterStats.error) return null;

    const xs = scatterStats.points.map((p) => p.x);
    const ys = scatterStats.points.map((p) => p.y);
    const xSpan = Math.max(1e-4, Math.max(...xs) - Math.min(...xs));
    const ySpan = Math.max(1e-4, Math.max(...ys) - Math.min(...ys));
    const xTicks = computeNiceTicks(Math.min(...xs) - xSpan * 0.08, Math.max(...xs) + xSpan * 0.08, 7);
    const yTicks = computeNiceTicks(Math.min(...ys) - ySpan * 0.1, Math.max(...ys) + ySpan * 0.1, 6);

    const sx = createLinearScale(xTicks.domainMin, xTicks.domainMax, PAD.left, PAD.left + plotW);
    const sy = createLinearScale(yTicks.domainMin, yTicks.domainMax, PAD.top + plotH, PAD.top);

    const regY0 = scatterStats.slope * xTicks.domainMin + scatterStats.intercept;
    const regY1 = scatterStats.slope * xTicks.domainMax + scatterStats.intercept;

    return (
      <g>
        <rect
          x={PAD.left}
          y={PAD.top}
          width={plotW}
          height={plotH}
          fill="var(--viz-surface)"
          fillOpacity="0.6"
          stroke="var(--border-subtle)"
          strokeWidth="1.2"
        />

        {yTicks.ticks.map((t, i) => {
          const py = sy(t);
          if (py < PAD.top - 2 || py > PAD.top + plotH + 2) return null;
          return (
            <g key={`sy-${i}`}>
              {showGrid && (
                <line x1={PAD.left} y1={py} x2={PAD.left + plotW} y2={py} stroke="var(--viz-grid-minor)" strokeWidth="1" />
              )}
              <text x={PAD.left - 10} y={py + 4} fill="var(--viz-axis)" fontSize="11" fontWeight="700" textAnchor="end">
                {formatVizNumber(t, formatConfig)}
              </text>
            </g>
          );
        })}

        {xTicks.ticks.map((t, i) => {
          const px = sx(t);
          if (px < PAD.left - 2 || px > PAD.left + plotW + 2) return null;
          return (
            <g key={`sx-${i}`}>
              {showGrid && (
                <line x1={px} y1={PAD.top} x2={px} y2={PAD.top + plotH} stroke="var(--viz-grid-minor)" strokeWidth="1" />
              )}
              <text x={px} y={PAD.top + plotH + 20} fill="var(--viz-axis)" fontSize="11" fontWeight="700" textAnchor="middle">
                {formatVizNumber(t, formatConfig)}
              </text>
            </g>
          );
        })}

        <text x={PAD.left + plotW / 2} y={H - 18} fill="var(--viz-axis-label)" fontSize="11.5" fontWeight="800" textAnchor="middle">
          {String(xLabel || 'X VARIABLE').toUpperCase()}
        </text>
        <text
          x={26}
          y={PAD.top + plotH / 2}
          fill="var(--viz-axis-label)"
          fontSize="11.5"
          fontWeight="800"
          textAnchor="middle"
          transform={`rotate(-90 26 ${PAD.top + plotH / 2})`}
        >
          {String(yLabel || 'Y VARIABLE').toUpperCase()}
        </text>

        {/* OLS Regression Trendline */}
        {showTrendline && scatterStats.hasSlope && (
          <line
            x1={sx(xTicks.domainMin)}
            y1={Math.max(PAD.top, Math.min(PAD.top + plotH, sy(regY0)))}
            x2={sx(xTicks.domainMax)}
            y2={Math.max(PAD.top, Math.min(PAD.top + plotH, sy(regY1)))}
            stroke="var(--viz-optimal)"
            strokeWidth="2.4"
            strokeDasharray="7 4"
          />
        )}

        {/* Stratified Data Points */}
        {scatterStats.points.map((p, i) => {
          const px = sx(p.x);
          const py = sy(p.y);
          const col = stratify ? scatterStats.groupColorMap[p.group] : 'var(--viz-series-2)';
          const yHat = scatterStats.slope * p.x + scatterStats.intercept;
          const resid = p.y - yHat;

          return (
            <circle
              key={p.id || i}
              cx={px}
              cy={py}
              r="6.2"
              fill={col}
              fillOpacity="0.88"
              stroke="var(--viz-bg)"
              strokeWidth="1.8"
              style={{ cursor: 'pointer' }}
              onMouseEnter={(e) =>
                showPointTooltip(e, px, py, {
                  title: stratify ? `${p.group} · Point #${i + 1}` : `Point #${i + 1}`,
                  lines: [
                    `${xLabel || 'X'}: ${formatVizNumber(p.x, formatConfig)}`,
                    `${yLabel || 'Y'}: ${formatVizNumber(p.y, formatConfig)}`,
                    ...(showTrendline && scatterStats.hasSlope
                      ? [`Residual (e): ${formatVizNumber(resid, formatConfig)}`]
                      : []),
                  ],
                })
              }
              onMouseLeave={() => setTooltip(null)}
            />
          );
        })}
      </g>
    );
  };

  const activeError = mode === 'HISTOGRAM' ? histStats?.error : scatterStats?.error;

  const metrics = useMemo(() => {
    if (mode === 'HISTOGRAM') {
      if (!histStats || histStats.error) return [];
      return [
        { label: 'N', value: `${histStats.n}` },
        { label: 'x̄', value: formatVizNumber(histStats.mean, formatConfig), highlight: true },
        { label: 's', value: formatVizNumber(histStats.stdDev, formatConfig) },
        ...(histStats.cp !== null
          ? [
              { label: 'Cp', value: formatVizNumber(histStats.cp, formatConfig) },
              { label: 'Cpk', value: formatVizNumber(histStats.cpk, formatConfig), highlight: true },
            ]
          : []),
      ];
    }
    if (!scatterStats || scatterStats.error) return [];
    const sign = scatterStats.intercept >= 0 ? '+' : '−';
    return [
      { label: 'N', value: `${scatterStats.n}` },
      { label: 'r', value: scatterStats.r !== null ? formatVizNumber(scatterStats.r, formatConfig) : 'N/A', highlight: true },
      { label: 'R²', value: scatterStats.r2 !== null ? formatVizNumber(scatterStats.r2, formatConfig) : 'N/A' },
      ...(scatterStats.hasSlope
        ? [
            {
              label: 'OLS',
              value: `ŷ = ${formatVizNumber(scatterStats.slope, formatConfig)}x ${sign} ${formatVizNumber(
                Math.abs(scatterStats.intercept),
                formatConfig
              )}`,
            },
          ]
        : []),
    ];
  }, [mode, histStats, scatterStats, formatConfig]);

  const statusBadge = activeError
    ? 'INPUT ERROR'
    : mode === 'HISTOGRAM'
    ? histStats?.cpk !== null && histStats?.cpk !== undefined
      ? histStats.cpk >= 1.33
        ? `CAPABLE (Cpk ${histStats.cpk.toFixed(2)})`
        : histStats.cpk >= 1.0
        ? `MARGINAL (Cpk ${histStats.cpk.toFixed(2)})`
        : `INCAPABLE (Cpk ${histStats.cpk.toFixed(2)})`
      : `HISTOGRAM (${histStats?.n || 0} OBS)`
    : scatterStats?.r !== null && scatterStats?.r !== undefined
    ? `${Math.abs(scatterStats.r) >= 0.7 ? 'STRONG' : Math.abs(scatterStats.r) >= 0.4 ? 'MODERATE' : 'WEAK'} (r = ${scatterStats.r.toFixed(3)})`
    : 'SCATTER PLOT';

  const statusVariant = activeError
    ? 'error'
    : mode === 'HISTOGRAM' && histStats?.cpk !== null && histStats?.cpk !== undefined
    ? histStats.cpk >= 1.33
      ? 'optimal'
      : histStats.cpk >= 1.0
      ? 'warning'
      : 'error'
    : 'optimal';

  const legendItems =
    mode === 'HISTOGRAM'
      ? [
          { label: 'In-Spec Bin Frequency', color: 'var(--viz-series-1)' },
          ...(histStats?.specsValid ? [{ label: 'Out-of-Spec Region', color: 'var(--viz-critical)' }] : []),
          ...(showMeanSigma
            ? [
                { label: 'Sample Mean (x̄)', color: 'var(--viz-optimal)' },
                { label: 'Fitted Normal Curve', color: 'var(--viz-series-2)' },
              ]
            : []),
        ]
      : [
          ...(stratify && scatterStats && !scatterStats.error
            ? scatterStats.groups.map((g) => ({
                label: g,
                color: scatterStats.groupColorMap[g],
                circle: true,
              }))
            : [{ label: 'Observations', color: 'var(--viz-series-2)', circle: true }]),
          ...(showTrendline ? [{ label: 'OLS Regression Trendline', color: 'var(--viz-optimal)', dashed: true }] : []),
        ];

  const configData = {
    mode,
    rawValuesText,
    binRule,
    manualBins,
    showMeanSigma,
    showSpecs,
    lsl,
    usl,
    target,
    xLabel,
    yLabel,
    stratify,
    showTrendline,
    points,
  };

  return (
    <VisualEditorLayout
      controlsTitle="HISTOGRAM & SCATTER"
      presets={PRESETS}
      selectedPreset={selectedPreset}
      onSelectPreset={applyPreset}
      onRandomize={handleRandomize}
      onReset={() => applyPreset(selectedPreset)}
      errorMsg={importError || activeError || ''}
      controlsContent={
        <>
          {/* Mode Toggle */}
          <div className="visual-control-group">
            <div className="visual-control-label">ANALYSIS TOOL</div>
            <div className="visual-action-row">
              {[
                { id: 'HISTOGRAM', label: 'HISTOGRAM' },
                { id: 'SCATTER', label: 'SCATTER & STRAT' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleModeChange(opt.id)}
                  className={`pill-button ${mode === opt.id ? 'is-active' : ''}`}
                  style={{ flex: 1, fontSize: '0.76rem', padding: '5px 8px' }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {mode === 'HISTOGRAM' ? (
            <>
              <div className="visual-control-group">
                <label className="visual-control-label" style={{ flexDirection: 'column', alignItems: 'stretch', gap: '4px' }}>
                  <span>RAW OBSERVATIONS (COMMA OR SPACE SEPARATED)</span>
                  <textarea
                    rows={4}
                    value={rawValuesText}
                    onChange={(e) => setRawValuesText(e.target.value)}
                    className="pill-input"
                    style={{ width: '100%', fontSize: '0.76rem', resize: 'vertical', lineHeight: 1.45 }}
                  />
                </label>

                <label className="visual-control-label">
                  <span>BINNING RULE</span>
                  <select
                    value={binRule}
                    onChange={(e) => setBinRule(e.target.value)}
                    className="pill-select"
                    style={{ fontSize: '0.78rem', padding: '3px 8px' }}
                  >
                    <option value="STURGES">Sturges (1 + log₂N)</option>
                    <option value="SQRT">Square-Root (√N)</option>
                    <option value="MANUAL">Manual Count</option>
                  </select>
                </label>

                {binRule === 'MANUAL' && (
                  <label className="visual-control-label">
                    <span>BINS (3–15)</span>
                    <input
                      type="number"
                      min="3"
                      max="15"
                      value={manualBins}
                      onChange={(e) => setManualBins(Math.max(3, Math.min(15, Number(e.target.value) || 6)))}
                      className="pill-input"
                      style={{ width: '74px' }}
                    />
                  </label>
                )}

                <label className="visual-control-label" style={{ justifyContent: 'flex-start', gap: '8px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={showMeanSigma}
                    onChange={(e) => setShowMeanSigma(e.target.checked)}
                  />
                  <span>MEAN / ±1s & NORMAL CURVE</span>
                </label>
              </div>

              <div className="visual-control-group">
                <label className="visual-control-label" style={{ justifyContent: 'flex-start', gap: '8px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={showSpecs}
                    onChange={(e) => setShowSpecs(e.target.checked)}
                  />
                  <span>SPECIFICATION LIMITS (LSL / USL / Cp / Cpk)</span>
                </label>

                {showSpecs && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '6px' }}>
                    <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '0.72rem', color: 'var(--text-dim)' }}>
                      <span>LSL</span>
                      <input
                        type="number"
                        step="any"
                        value={lsl}
                        onChange={(e) => setLsl(Number(e.target.value))}
                        className="pill-input"
                        style={{ width: '100%', padding: '4px 6px' }}
                      />
                    </label>
                    <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '0.72rem', color: 'var(--text-dim)' }}>
                      <span>TARGET</span>
                      <input
                        type="number"
                        step="any"
                        value={target}
                        onChange={(e) => setTarget(Number(e.target.value))}
                        className="pill-input"
                        style={{ width: '100%', padding: '4px 6px' }}
                      />
                    </label>
                    <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '0.72rem', color: 'var(--text-dim)' }}>
                      <span>USL</span>
                      <input
                        type="number"
                        step="any"
                        value={usl}
                        onChange={(e) => setUsl(Number(e.target.value))}
                        className="pill-input"
                        style={{ width: '100%', padding: '4px 6px' }}
                      />
                    </label>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="visual-control-group">
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '6px' }}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '0.72rem', color: 'var(--text-dim)' }}>
                    <span>X AXIS LABEL</span>
                    <input
                      type="text"
                      value={xLabel}
                      onChange={(e) => setXLabel(e.target.value)}
                      className="pill-input"
                      style={{ width: '100%', padding: '4px 6px' }}
                    />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '0.72rem', color: 'var(--text-dim)' }}>
                    <span>Y AXIS LABEL</span>
                    <input
                      type="text"
                      value={yLabel}
                      onChange={(e) => setYLabel(e.target.value)}
                      className="pill-input"
                      style={{ width: '100%', padding: '4px 6px' }}
                    />
                  </label>
                </div>

                <label className="visual-control-label" style={{ justifyContent: 'flex-start', gap: '8px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={stratify}
                    onChange={(e) => setStratify(e.target.checked)}
                  />
                  <span>STRATIFY BY GROUP</span>
                </label>

                <label className="visual-control-label" style={{ justifyContent: 'flex-start', gap: '8px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={showTrendline}
                    onChange={(e) => setShowTrendline(e.target.checked)}
                  />
                  <span>OLS REGRESSION TRENDLINE</span>
                </label>
              </div>

              <div className="visual-control-group">
                <div className="visual-control-label">
                  <span>OBSERVATIONS ({points.length})</span>
                  {points.length < 40 && (
                    <button
                      type="button"
                      onClick={() => {
                        const last = points[points.length - 1];
                        setPoints((prev) => [
                          ...prev,
                          {
                            id: Date.now(),
                            x: (last?.x ?? 10) + 2,
                            y: (last?.y ?? 10) + 1,
                            group: last?.group || 'Shift A',
                          },
                        ]);
                      }}
                      className="pill-button"
                      style={{ fontSize: '0.7rem', padding: '2px 8px' }}
                    >
                      + POINT
                    </button>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', maxHeight: '260px', overflowY: 'auto', paddingRight: '2px' }}>
                  {points.map((pt, idx) => (
                    <div key={pt.id || idx} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <input
                        type="number"
                        step="any"
                        value={pt.x}
                        onChange={(e) => {
                          const xVal = e.target.value === '' ? 0 : Number(e.target.value);
                          setPoints((prev) => prev.map((p, i) => (i === idx ? { ...p, x: xVal } : p)));
                        }}
                        className="pill-input"
                        style={{ width: '64px', fontSize: '0.75rem', padding: '4px 5px' }}
                        aria-label={`Point ${idx + 1} X`}
                      />
                      <input
                        type="number"
                        step="any"
                        value={pt.y}
                        onChange={(e) => {
                          const yVal = e.target.value === '' ? 0 : Number(e.target.value);
                          setPoints((prev) => prev.map((p, i) => (i === idx ? { ...p, y: yVal } : p)));
                        }}
                        className="pill-input"
                        style={{ width: '64px', fontSize: '0.75rem', padding: '4px 5px' }}
                        aria-label={`Point ${idx + 1} Y`}
                      />
                      <input
                        type="text"
                        value={pt.group}
                        onChange={(e) =>
                          setPoints((prev) => prev.map((p, i) => (i === idx ? { ...p, group: e.target.value } : p)))
                        }
                        className="pill-input"
                        style={{ flex: 1, minWidth: '64px', fontSize: '0.75rem', padding: '4px 6px' }}
                        aria-label={`Point ${idx + 1} group`}
                      />
                      {points.length > 3 && (
                        <button
                          type="button"
                          onClick={() => setPoints((prev) => prev.filter((_, i) => i !== idx))}
                          className="row-del-btn"
                          style={{ padding: '2px 6px', fontSize: '0.72rem' }}
                          title="Remove point"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-dim)' }}>
                  Columns: X · Y · Stratification Group
                </div>
              </div>
            </>
          )}
        </>
      }
      canvasContent={
        <DiagramCanvas
          title="HISTOGRAM & SCATTER PLOT"
          moduleId="qc-stats-plot"
          exportPrefix="qc_stats_plot"
          viewBoxWidth={W}
          viewBoxHeight={H}
          statusBadge={statusBadge}
          statusVariant={statusVariant}
          metrics={metrics}
          legendItems={legendItems}
          tooltip={tooltip}
          configData={configData}
          onImportConfig={handleImportConfig}
          onImportError={setImportError}
        >
          {({ showGrid }) => renderSvg(showGrid)}
        </DiagramCanvas>
      }
    />
  );
};

export default QcStatsPlotVisual;
