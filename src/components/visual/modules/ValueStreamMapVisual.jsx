import React, { useState, useMemo } from 'react';
import DiagramCanvas from '../DiagramCanvas';
import VisualEditorLayout from '../VisualEditorLayout';
import { useNumberFormat } from '../../../context/NumberFormatContext';
import { formatVizNumber } from '../../../services/visual/chartScaleUtils';

const PRESETS = [
  {
    id: 'stamping_line',
    label: 'Current State: Bracket Line (4 Steps)',
    supplierName: 'Steel Coil Supplier',
    customerName: 'OEM Assembly Plant',
    inboundFreq: 'Weekly',
    outboundFreq: 'Daily',
    supplierForecastLabel: 'Monthly Forecast',
    supplierOrderLabel: 'Weekly Order',
    infoForecastLabel: '30-Day Forecast',
    infoOrderLabel: 'Daily Order',
    customerDemandPerShift: 450,
    availableSecPerShift: 27000,
    shiftsPerDay: 1,
    showLeanSymbols: false,
    processes: [
      { name: 'Stamping', cycleTimeSec: 38, changeoverMin: 45, uptimePct: 92, yieldPct: 98, operators: 1, invDaysBefore: 4.5, invUnitsBefore: 2025, flowType: 'PUSH' },
      { name: 'Spot Weld', cycleTimeSec: 52, changeoverMin: 20, uptimePct: 96, yieldPct: 99, operators: 2, invDaysBefore: 2.0, invUnitsBefore: 900, flowType: 'PUSH' },
      { name: 'E-Coat & Cure', cycleTimeSec: 64, changeoverMin: 30, uptimePct: 90, yieldPct: 97, operators: 1, invDaysBefore: 3.5, invUnitsBefore: 1575, flowType: 'PULL' },
      { name: 'Final Pack', cycleTimeSec: 40, changeoverMin: 5, uptimePct: 99, yieldPct: 100, operators: 1, invDaysBefore: 1.5, invUnitsBefore: 675, flowType: 'PULL' },
    ],
    finalInvDays: 1.2,
  },
  {
    id: 'lean_future_state',
    label: 'Future State: Cellular Pull (3 Steps)',
    supplierName: 'Precision Bar Stock',
    customerName: 'Regional Hub',
    inboundFreq: 'Daily',
    outboundFreq: 'Daily',
    supplierForecastLabel: '6-Week Forecast',
    supplierOrderLabel: 'Daily Kanban',
    infoForecastLabel: '90/60/30 Forecast',
    infoOrderLabel: 'Daily Order',
    customerDemandPerShift: 400,
    availableSecPerShift: 28800,
    shiftsPerDay: 2,
    showLeanSymbols: true,
    processes: [
      { name: 'CNC Turn', cycleTimeSec: 48, changeoverMin: 10, uptimePct: 97, yieldPct: 99, operators: 1, invDaysBefore: 1.0, invUnitsBefore: 800, flowType: 'PULL' },
      { name: 'Grind & Deburr', cycleTimeSec: 55, changeoverMin: 5, uptimePct: 98, yieldPct: 99, operators: 1, invDaysBefore: 0.5, invUnitsBefore: 400, flowType: 'PULL' },
      { name: 'Test & Ship', cycleTimeSec: 42, changeoverMin: 0, uptimePct: 99, yieldPct: 100, operators: 1, invDaysBefore: 0.4, invUnitsBefore: 320, flowType: 'PULL' },
    ],
    finalInvDays: 0.5,
  },
];

function truncateLabel(text, maxLen = 22) {
  const str = String(text || '');
  return str.length > maxLen ? `${str.slice(0, maxLen - 1)}…` : str;
}

function calcUnits(invDays, demandPerShift, shiftsPerDay) {
  const d = Math.max(0, Number(invDays) || 0);
  const dem = Math.max(1, Number(demandPerShift) || 1);
  const sh = Math.max(1, Number(shiftsPerDay) || 1);
  return Math.round(d * dem * sh);
}

/**
 * Generates classic VSM jagged lightning-bolt SVG polyline coordinates between two endpoints.
 */
function lightningBoltPoints(x1, y1, x2, y2) {
  const mx = (x1 + x2) / 2;
  const dir = x1 > x2 ? 1 : -1;
  return `${x1},${y1} ${mx - dir * 14},${y1 + 6} ${mx + dir * 10},${y2 - 7} ${x2},${y2}`;
}

/**
 * Generates a 12-point starburst polygon path for a Kaizen Burst callout.
 */
function kaizenStarPoints(cx, cy, rOuter = 23, rInner = 14, spikes = 10) {
  const pts = [];
  for (let i = 0; i < spikes * 2; i++) {
    const angle = (i * Math.PI) / spikes - Math.PI / 2;
    const r = i % 2 === 0 ? rOuter : rInner;
    pts.push(`${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`);
  }
  return pts.join(' ');
}

const ValueStreamMapVisual = () => {
  const { formatConfig } = useNumberFormat();
  const [selectedPreset, setSelectedPreset] = useState(PRESETS[0].id);
  const [supplierName, setSupplierName] = useState(PRESETS[0].supplierName);
  const [customerName, setCustomerName] = useState(PRESETS[0].customerName);
  const [inboundFreq, setInboundFreq] = useState(PRESETS[0].inboundFreq);
  const [outboundFreq, setOutboundFreq] = useState(PRESETS[0].outboundFreq);
  const [supplierForecastLabel, setSupplierForecastLabel] = useState(PRESETS[0].supplierForecastLabel);
  const [supplierOrderLabel, setSupplierOrderLabel] = useState(PRESETS[0].supplierOrderLabel);
  const [infoForecastLabel, setInfoForecastLabel] = useState(PRESETS[0].infoForecastLabel);
  const [infoOrderLabel, setInfoOrderLabel] = useState(PRESETS[0].infoOrderLabel);
  const [customerDemand, setCustomerDemand] = useState(PRESETS[0].customerDemandPerShift);
  const [availableSec, setAvailableSec] = useState(PRESETS[0].availableSecPerShift);
  const [shiftsPerDay, setShiftsPerDay] = useState(PRESETS[0].shiftsPerDay);
  const [processes, setProcesses] = useState(PRESETS[0].processes);
  const [finalInvDays, setFinalInvDays] = useState(PRESETS[0].finalInvDays);

  const [showZones, setShowZones] = useState(true);
  const [showLeanSymbols, setShowLeanSymbols] = useState(PRESETS[0].showLeanSymbols);
  const [tooltip, setTooltip] = useState(null);
  const [importError, setImportError] = useState('');

  const decimalFormatConfig = useMemo(
    () => ({ ...formatConfig, mode: 'DECIMAL', decimalPlaces: Math.max(1, formatConfig?.decimalPlaces ?? 2) }),
    [formatConfig]
  );

  const applyPreset = (id) => {
    const p = PRESETS.find((item) => item.id === id);
    if (!p) return;
    setSelectedPreset(p.id);
    setSupplierName(p.supplierName);
    setCustomerName(p.customerName);
    setInboundFreq(p.inboundFreq);
    setOutboundFreq(p.outboundFreq);
    setSupplierForecastLabel(p.supplierForecastLabel);
    setSupplierOrderLabel(p.supplierOrderLabel);
    setInfoForecastLabel(p.infoForecastLabel);
    setInfoOrderLabel(p.infoOrderLabel);
    setCustomerDemand(p.customerDemandPerShift);
    setAvailableSec(p.availableSecPerShift);
    setShiftsPerDay(p.shiftsPerDay);
    setShowLeanSymbols(p.showLeanSymbols);
    setProcesses(p.processes.map((pr) => ({ ...pr })));
    setFinalInvDays(p.finalInvDays);
    setTooltip(null);
    setImportError('');
  };

  const handleRandomize = () => {
    setImportError('');
    const rnd = (lo, hi) => Math.floor(Math.random() * (hi - lo + 1)) + lo;
    setProcesses((prev) =>
      prev.map((pr) => {
        const invDaysBefore = Number((Math.random() * 4 + 0.4).toFixed(1));
        return {
          ...pr,
          cycleTimeSec: rnd(25, 78),
          changeoverMin: rnd(5, 45),
          uptimePct: rnd(88, 99),
          yieldPct: rnd(95, 100),
          invDaysBefore,
          invUnitsBefore: calcUnits(invDaysBefore, customerDemand, shiftsPerDay),
        };
      })
    );
  };

  const vsmStats = useMemo(() => {
    const dem = Math.max(0, Number(customerDemand) || 0);
    const avail = Math.max(1, Number(availableSec) || 27000);
    const shifts = Math.max(1, Number(shiftsPerDay) || 1);
    const workingSecPerDay = avail * shifts;

    const takt = dem > 0 ? avail / dem : 0;
    const totalVASec = processes.reduce((s, p) => s + (Number(p.cycleTimeSec) || 0), 0);
    const totalInvDays =
      processes.reduce((s, p) => s + (Number(p.invDaysBefore) || 0), 0) + (Number(finalInvDays) || 0);
    const nvaSec = totalInvDays * workingSecPerDay;
    const totalLeadSec = nvaSec + totalVASec;
    const totalLeadDays = workingSecPerDay > 0 ? totalLeadSec / workingSecPerDay : totalInvDays;
    const pcePct = totalLeadSec > 0 ? (totalVASec / totalLeadSec) * 100 : 0;
    const bottlenecks = processes.filter((p) => takt > 0 && Number(p.cycleTimeSec) > takt).map((p) => p.name);
    const fgUnits = calcUnits(finalInvDays, dem, shifts);

    return {
      takt,
      totalVASec,
      totalInvDays,
      totalLeadDays,
      pcePct,
      bottlenecks,
      fgUnits,
      workingSecPerDay,
    };
  }, [processes, finalInvDays, customerDemand, availableSec, shiftsPerDay]);

  const handleImportConfig = (imported) => {
    setImportError('');
    const cfg = imported.kind === 'VISUAL_CONFIG' ? imported.config : imported.payload;
    if (cfg && Array.isArray(cfg.processes) && cfg.processes.length > 0) {
      if (cfg.supplierName) setSupplierName(cfg.supplierName);
      if (cfg.customerName) setCustomerName(cfg.customerName);
      if (cfg.inboundFreq) setInboundFreq(cfg.inboundFreq);
      if (cfg.outboundFreq) setOutboundFreq(cfg.outboundFreq);
      if (cfg.customerDemand) setCustomerDemand(cfg.customerDemand);
      if (cfg.availableSec) setAvailableSec(cfg.availableSec);
      if (cfg.shiftsPerDay) setShiftsPerDay(cfg.shiftsPerDay);
      if (typeof cfg.showLeanSymbols === 'boolean') setShowLeanSymbols(cfg.showLeanSymbols);

      const dem = cfg.customerDemand || customerDemand;
      const sh = cfg.shiftsPerDay || shiftsPerDay;
      setProcesses(
        cfg.processes.map((pr, idx) => {
          const days = Number(pr.invDaysBefore ?? 1.0);
          return {
            name: pr.name || `Step ${idx + 1}`,
            cycleTimeSec: Number(pr.cycleTimeSec ?? 40),
            changeoverMin: Number(pr.changeoverMin ?? 15),
            uptimePct: Number(pr.uptimePct ?? 95),
            yieldPct: Number(pr.yieldPct ?? 98),
            operators: Number(pr.operators ?? 1),
            invDaysBefore: days,
            invUnitsBefore: Number.isFinite(Number(pr.invUnitsBefore))
              ? Number(pr.invUnitsBefore)
              : calcUnits(days, dem, sh),
            flowType: pr.flowType === 'PULL' ? 'PULL' : 'PUSH',
          };
        })
      );
      if (cfg.finalInvDays !== undefined) setFinalInvDays(cfg.finalInvDays);
    } else {
      setImportError('JSON file does not contain valid Value Stream Map processes.');
    }
  };

  const handleHover = (e, title, lines) => {
    const viewport = e.currentTarget.closest('.viz-svg-viewport');
    if (!viewport) return;
    const rect = viewport.getBoundingClientRect();
    setTooltip({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      title,
      lines,
    });
  };

  const count = processes.length;
  const leftMargin = 145;
  const slotW = 240;
  const lastSlotEnd = leftMargin + count * slotW;
  const W = lastSlotEnd + 255;
  const H = 650;

  const renderTruck = (cx, cy, strokeColor, label, subtext) => (
    <g
      data-no-pan="true"
      style={{ cursor: 'help' }}
      onMouseMove={(e) => handleHover(e, label, subtext)}
      onMouseLeave={() => setTooltip(null)}
    >
      {/* Trailer + Cab */}
      <rect x={cx - 22} y={cy - 13} width="29" height="20" rx="2" fill="var(--viz-node-bg)" stroke={strokeColor} strokeWidth="1.8" />
      <polygon
        points={`${cx + 7},${cy - 7} ${cx + 16},${cy - 7} ${cx + 21},${cy + 1} ${cx + 21},${cy + 7} ${cx + 7},${cy + 7}`}
        fill="var(--viz-surface)"
        stroke={strokeColor}
        strokeWidth="1.8"
      />
      <circle cx={cx - 14} cy={cy + 10} r="4" fill="var(--viz-bg)" stroke={strokeColor} strokeWidth="1.8" />
      <circle cx={cx + 12} cy={cy + 10} r="4" fill="var(--viz-bg)" stroke={strokeColor} strokeWidth="1.8" />
    </g>
  );

  const renderFlowArrow = (x1, x2, y, flowType, leanMode) => {
    const dir = x2 >= x1 ? 1 : -1;
    const len = Math.abs(x2 - x1);
    if (len < 6) return null;

    if (flowType === 'PUSH') {
      // Classic thick striped VSM Push Arrow
      const shaftEnd = x2 - dir * 10;
      const numStripes = Math.max(2, Math.floor(Math.abs(shaftEnd - x1) / 8));
      const step = (shaftEnd - x1) / (numStripes + 0.5);
      return (
        <g>
          <polygon
            points={`${x1},${y - 5} ${shaftEnd},${y - 5} ${shaftEnd},${y - 9} ${x2},${y} ${shaftEnd},${y + 9} ${shaftEnd},${y + 5} ${x1},${y + 5}`}
            fill="var(--viz-surface)"
            stroke="var(--viz-axis)"
            strokeWidth="1.6"
          />
          {Array.from({ length: numStripes }, (_, k) => {
            const sx = x1 + (k + 0.7) * step;
            return (
              <line
                key={k}
                x1={sx}
                y1={y - 4.5}
                x2={sx}
                y2={y + 4.5}
                stroke="var(--viz-axis)"
                strokeWidth="1.8"
              />
            );
          })}
        </g>
      );
    }

    // Pull arrow (accented emerald/series-1) + optional Kanban card indicator
    return (
      <g>
        <line
          x1={x1}
          y1={y}
          x2={x2}
          y2={y}
          stroke="var(--viz-series-1)"
          strokeWidth="2.6"
          markerEnd="url(#vsm-pull)"
        />
        {leanMode && (
          <g transform={`translate(${(x1 + x2) / 2 - 7}, ${y - 16})`}>
            <polygon
              points="0,0 11,0 14,3 14,10 0,10"
              fill="var(--viz-node-bg)"
              stroke="var(--viz-series-1)"
              strokeWidth="1.2"
            />
            <text x="7" y="7.8" fill="var(--viz-series-1)" fontSize="6.8" fontWeight="800" textAnchor="middle">
              K
            </text>
          </g>
        )}
      </g>
    );
  };

  const renderSvg = () => {
    const prodCtrlX = W / 2;
    const suppX = 78;
    const shipLeft = lastSlotEnd + 80;
    const shipW = 86;
    const shipCx = shipLeft + shipW / 2; // lastSlotEnd + 123
    const custX = shipCx;

    const topY = 44;
    const busY = 152;
    const midY = 286;
    const procTopY = midY - 30; // 256
    const ladderTop = 522;
    const ladderBot = 562;

    const firstInvX = leftMargin + 34;
    const fgInvX = lastSlotEnd + 34;
    const firstProcCx = leftMargin + 148;
    const lastProcCx = leftMargin + (count - 1) * slotW + 148;

    // Build continuous sawtooth lead-time ladder path
    const ladderParts = [`M ${firstInvX - 24},${ladderTop}`];
    processes.forEach((proc, idx) => {
      const slotLeft = leftMargin + idx * slotW;
      const procLeft = slotLeft + 86;
      const procRight = slotLeft + 210;
      const stepDownX = procLeft - 10;
      const stepUpX = procRight + 10;
      ladderParts.push(`L ${stepDownX},${ladderTop}`);
      ladderParts.push(`L ${stepDownX},${ladderBot}`);
      ladderParts.push(`L ${stepUpX},${ladderBot}`);
      ladderParts.push(`L ${stepUpX},${ladderTop}`);
    });
    ladderParts.push(`L ${fgInvX + 34},${ladderTop}`);
    const ladderPath = ladderParts.join(' ');

    return (
      <g>
        <defs>
          <marker id="vsm-arrow" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="var(--viz-axis)" />
          </marker>
          <marker id="vsm-pull" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="var(--viz-series-1)" />
          </marker>
          <marker id="vsm-info" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="var(--viz-series-2)" />
          </marker>
        </defs>

        {/* P2: Optional 3-Zone Backdrop Framing */}
        {showZones && (
          <g>
            <rect
              x="16"
              y="14"
              width={W - 32}
              height="170"
              rx="6"
              fill="none"
              stroke="var(--viz-series-2)"
              strokeWidth="1.2"
              strokeDasharray="6 5"
              strokeOpacity="0.4"
            />
            <text x="26" y="28" fill="var(--viz-series-2)" fontSize="9.5" fontWeight="800" letterSpacing="1" opacity="0.8">
              INFORMATION FLOWS
            </text>

            <rect
              x="16"
              y="194"
              width={W - 32}
              height="284"
              rx="6"
              fill="none"
              stroke="var(--viz-axis)"
              strokeWidth="1.2"
              strokeDasharray="6 5"
              strokeOpacity="0.32"
            />
            <text x="104" y="210" fill="var(--viz-axis)" fontSize="9.5" fontWeight="800" letterSpacing="1" opacity="0.72">
              MATERIAL FLOWS
            </text>

            <rect
              x="16"
              y="486"
              width={W - 32}
              height="148"
              rx="6"
              fill="none"
              stroke="var(--viz-warning)"
              strokeWidth="1.2"
              strokeDasharray="6 5"
              strokeOpacity="0.35"
            />
            <text x="26" y="502" fill="var(--viz-warning)" fontSize="9.5" fontWeight="800" letterSpacing="1" opacity="0.8">
              LEAD TIME LADDER
            </text>
          </g>
        )}

        {/* ── ZONE 1: SUPPLIER -> PRODUCTION CONTROL <- CUSTOMER ── */}
        {/* Supplier Factory Icon */}
        <g
          data-no-pan="true"
          style={{ cursor: 'help' }}
          onMouseMove={(e) =>
            handleHover(e, supplierName, [`Inbound Delivery: ${inboundFreq}`, `Forecast: ${supplierForecastLabel}`, `Order: ${supplierOrderLabel}`])
          }
          onMouseLeave={() => setTooltip(null)}
        >
          <polygon
            points={`${suppX - 40},${topY + 36} ${suppX - 40},${topY} ${suppX - 14},${topY + 14} ${suppX - 14},${topY} ${suppX + 13},${topY + 14} ${suppX + 13},${topY} ${suppX + 40},${topY + 14} ${suppX + 40},${topY + 36}`}
            fill="var(--viz-node-bg)"
            stroke="var(--viz-node-border)"
            strokeWidth="2"
          />
          <text x={suppX} y={topY + 52} fill="var(--text-main)" fontSize="10.8" fontWeight="800" textAnchor="middle">
            {truncateLabel(supplierName, 22)}
          </text>
        </g>

        {/* Production Control Box */}
        <g
          data-no-pan="true"
          style={{ cursor: 'help' }}
          onMouseMove={(e) =>
            handleHover(e, 'Production Control (ERP / MRP)', [
              `Customer Takt: ${vsmStats.takt.toFixed(1)} s/unit`,
              `Schedule Mode: ${showLeanSymbols ? 'Heijunka Leveling (OXOX)' : 'MRP Weekly Schedule Bus'}`,
              `Active Shifts: ${shiftsPerDay} (${availableSec}s/shift)`,
            ])
          }
          onMouseLeave={() => setTooltip(null)}
        >
          <rect x={prodCtrlX - 104} y={32} width="208" height="48" rx="5" fill="var(--viz-node-bg)" stroke="var(--viz-series-2)" strokeWidth="2.2" />
          <text x={prodCtrlX} y={52} fill="var(--viz-series-2)" fontSize="11" fontWeight="800" textAnchor="middle">
            PRODUCTION CONTROL
          </text>
          <text x={prodCtrlX} y={69} fill="var(--text-dim)" fontSize="10" textAnchor="middle">
            ERP / MRP System
          </text>
        </g>

        {/* Customer Factory Icon */}
        <g
          data-no-pan="true"
          style={{ cursor: 'help' }}
          onMouseMove={(e) =>
            handleHover(e, customerName, [
              `Demand: ${customerDemand} units/shift (${Number(customerDemand) * Number(shiftsPerDay)}/day)`,
              `Available Time: ${availableSec}s/shift × ${shiftsPerDay} shift(s)`,
              `Takt Time: ${vsmStats.takt.toFixed(2)} sec/unit`,
            ])
          }
          onMouseLeave={() => setTooltip(null)}
        >
          <polygon
            points={`${custX - 40},${topY + 36} ${custX - 40},${topY} ${custX - 14},${topY + 14} ${custX - 14},${topY} ${custX + 13},${topY + 14} ${custX + 13},${topY} ${custX + 40},${topY + 14} ${custX + 40},${topY + 36}`}
            fill="var(--viz-node-bg)"
            stroke="var(--viz-optimal)"
            strokeWidth="2"
          />
          <text x={custX} y={topY + 52} fill="var(--viz-optimal)" fontSize="10.8" fontWeight="800" textAnchor="middle">
            {truncateLabel(customerName, 22)}
          </text>
          <text x={custX} y={topY + 67} fill="var(--text-dim)" fontSize="9.6" textAnchor="middle">
            {customerDemand}/shift · Takt={vsmStats.takt.toFixed(1)}s
          </text>
        </g>

        {/* Electronic Info Flow (Jagged Lightning Bolts with Labels) */}
        <polyline
          points={lightningBoltPoints(custX - 46, 50, prodCtrlX + 110, 44)}
          fill="none"
          stroke="var(--viz-series-2)"
          strokeWidth="1.7"
          markerEnd="url(#vsm-info)"
        />
        <text x={(custX + prodCtrlX) / 2 + 24} y={37} fill="var(--viz-series-2)" fontSize="9.2" fontWeight="700" textAnchor="middle">
          {infoForecastLabel}
        </text>

        <polyline
          points={lightningBoltPoints(custX - 46, 68, prodCtrlX + 110, 62)}
          fill="none"
          stroke="var(--viz-series-2)"
          strokeWidth="1.7"
          markerEnd="url(#vsm-info)"
        />
        <text x={(custX + prodCtrlX) / 2 + 24} y={83} fill="var(--text-dim)" fontSize="9.2" fontWeight="700" textAnchor="middle">
          {infoOrderLabel}
        </text>

        <polyline
          points={lightningBoltPoints(prodCtrlX - 110, 44, suppX + 46, 50)}
          fill="none"
          stroke="var(--viz-series-2)"
          strokeWidth="1.7"
          markerEnd="url(#vsm-info)"
        />
        <text x={(suppX + prodCtrlX) / 2 - 22} y={37} fill="var(--viz-series-2)" fontSize="9.2" fontWeight="700" textAnchor="middle">
          {supplierForecastLabel}
        </text>

        <polyline
          points={lightningBoltPoints(prodCtrlX - 110, 62, suppX + 46, 68)}
          fill="none"
          stroke="var(--viz-series-2)"
          strokeWidth="1.7"
          markerEnd="url(#vsm-info)"
        />
        <text x={(suppX + prodCtrlX) / 2 - 22} y={83} fill="var(--text-dim)" fontSize="9.2" fontWeight="700" textAnchor="middle">
          {supplierOrderLabel}
        </text>

        {/* Manual Schedule / Heijunka Load-Leveling Bus */}
        <line x1={prodCtrlX} y1={80} x2={prodCtrlX} y2={100} stroke="var(--viz-series-2)" strokeWidth="1.6" />
        {showLeanSymbols ? (
          <g>
            <rect x={prodCtrlX - 68} y={100} width="136" height="28" rx="3" fill="var(--viz-surface)" stroke="var(--viz-series-1)" strokeWidth="1.6" />
            <line x1={prodCtrlX - 68} y1={114} x2={prodCtrlX + 68} y2={114} stroke="var(--viz-series-1)" strokeWidth="1" opacity="0.55" />
            <text x={prodCtrlX} y={110.5} fill="var(--viz-series-1)" fontSize="8.8" fontWeight="800" textAnchor="middle">
              HEIJUNKA BOX
            </text>
            <text x={prodCtrlX} y={124.5} fill="var(--text-main)" fontSize="9.2" fontWeight="800" textAnchor="middle" letterSpacing="2">
              O X O X O X
            </text>
          </g>
        ) : (
          <g>
            <rect x={prodCtrlX - 68} y={100} width="136" height="28" rx="3" fill="var(--viz-surface)" stroke="var(--viz-series-2)" strokeWidth="1.5" />
            <text x={prodCtrlX} y={118} fill="var(--text-main)" fontSize="9.5" fontWeight="800" textAnchor="middle">
              WEEKLY SCHEDULE
            </text>
          </g>
        )}
        <line x1={prodCtrlX} y1={128} x2={prodCtrlX} y2={busY} stroke="var(--viz-series-2)" strokeWidth="1.5" />
        <line
          x1={firstProcCx}
          y1={busY}
          x2={lastProcCx}
          y2={busY}
          stroke="var(--viz-series-2)"
          strokeWidth="1.5"
          strokeDasharray={showLeanSymbols ? '5 3' : undefined}
        />

        {/* ── ZONE 2: INBOUND TRUCK & MATERIAL FLOW ── */}
        <line x1={suppX} y1={109} x2={suppX} y2={206} stroke="var(--viz-axis)" strokeWidth="2" markerEnd="url(#vsm-arrow)" />
        {renderTruck(suppX, 224, 'var(--viz-node-border)', `Inbound Receiving (${inboundFreq})`, [
          `From: ${supplierName}`,
          `Delivery Cadence: ${inboundFreq}`,
        ])}
        <text x={suppX} y={252} fill="var(--text-dim)" fontSize="9.8" fontWeight="800" textAnchor="middle">
          {inboundFreq}
        </text>
        <polyline
          points={`${suppX},${258} ${suppX},${midY} ${firstInvX - 22},${midY}`}
          fill="none"
          stroke="var(--viz-axis)"
          strokeWidth="2.2"
          markerEnd="url(#vsm-arrow)"
        />

        {/* Process Slots: Schedule Drop -> Inventory/Supermarket -> Material Flow -> Process + Data Box + Outbound Arrow */}
        {processes.map((proc, idx) => {
          const slotLeft = leftMargin + idx * slotW;
          const invX = slotLeft + 34;
          const procLeft = slotLeft + 86;
          const procW = 124;
          const procRight = procLeft + procW;
          const procCx = procLeft + procW / 2;
          const nextInvX = idx < count - 1 ? leftMargin + (idx + 1) * slotW + 34 : fgInvX;

          const isBottleneck = vsmStats.takt > 0 && Number(proc.cycleTimeSec) > vsmStats.takt;
          const boxStroke = isBottleneck ? 'var(--viz-critical)' : 'var(--viz-node-border)';
          const utilizationPct = vsmStats.takt > 0 ? (Number(proc.cycleTimeSec) / vsmStats.takt) * 100 : 0;
          const shiftCap = Number(proc.cycleTimeSec) > 0 ? Math.floor(Number(availableSec) / Number(proc.cycleTimeSec)) : 0;
          const units = Number.isFinite(Number(proc.invUnitsBefore))
            ? Number(proc.invUnitsBefore)
            : calcUnits(proc.invDaysBefore, customerDemand, shiftsPerDay);

          return (
            <g key={`proc-${idx}`}>
              {/* Orthogonal Info / Schedule Drop */}
              <line
                x1={procCx}
                y1={busY}
                x2={procCx}
                y2={procTopY - 4}
                stroke={showLeanSymbols && proc.flowType === 'PULL' ? 'var(--viz-series-1)' : 'var(--viz-series-2)'}
                strokeWidth="1.4"
                strokeDasharray={showLeanSymbols || proc.flowType === 'PULL' ? '4 4' : undefined}
                markerEnd="url(#vsm-info)"
              />

              {/* Inventory Warning Triangle OR Lean Supermarket Bracket */}
              <g
                data-no-pan="true"
                style={{ cursor: 'help' }}
                onMouseMove={(e) =>
                  handleHover(
                    e,
                    showLeanSymbols && proc.flowType === 'PULL'
                      ? `Supermarket before ${proc.name}`
                      : `WIP Inventory before ${proc.name}`,
                    [
                      `Wait Time (NVA): ${proc.invDaysBefore} days`,
                      `Stock Quantity: ${units.toLocaleString()} units`,
                      `Replenishment Mode: ${proc.flowType}`,
                    ]
                  )
                }
                onMouseLeave={() => setTooltip(null)}
              >
                {showLeanSymbols && proc.flowType === 'PULL' ? (
                  <g>
                    <polyline
                      points={`${invX - 16},${midY - 18} ${invX + 16},${midY - 18} ${invX + 16},${midY + 14} ${invX - 16},${midY + 14}`}
                      fill="var(--warning-bg)"
                      stroke="var(--viz-warning)"
                      strokeWidth="2"
                    />
                    <line x1={invX - 14} y1={midY - 7} x2={invX + 16} y2={midY - 7} stroke="var(--viz-warning)" strokeWidth="1.6" />
                    <line x1={invX - 14} y1={midY + 3} x2={invX + 16} y2={midY + 3} stroke="var(--viz-warning)" strokeWidth="1.6" />
                    <text x={invX} y={midY + 28} fill="var(--viz-warning)" fontSize="9.2" fontWeight="800" textAnchor="middle">
                      SMKT {proc.invDaysBefore}d
                    </text>
                    <text x={invX} y={midY + 41} fill="var(--text-dim)" fontSize="8.8" textAnchor="middle">
                      {units.toLocaleString()} pcs
                    </text>
                  </g>
                ) : (
                  <g>
                    <polygon
                      points={`${invX},${midY - 18} ${invX - 18},${midY + 14} ${invX + 18},${midY + 14}`}
                      fill="var(--warning-bg)"
                      stroke="var(--viz-warning)"
                      strokeWidth="1.9"
                    />
                    <text x={invX} y={midY + 7} fill="var(--viz-warning)" fontSize="11" fontWeight="800" textAnchor="middle">
                      I
                    </text>
                    <text x={invX} y={midY + 28} fill="var(--viz-warning)" fontSize="9.4" fontWeight="800" textAnchor="middle">
                      {proc.invDaysBefore}d
                    </text>
                    <text x={invX} y={midY + 41} fill="var(--text-dim)" fontSize="8.8" textAnchor="middle">
                      {units.toLocaleString()} pcs
                    </text>
                  </g>
                )}
              </g>

              {/* Material Arrow: Inventory -> Process (Always Positive x2 - x1 = 28px) */}
              {proc.flowType === 'PULL' ? (
                <g>
                  <line
                    x1={invX + 20}
                    y1={midY}
                    x2={procLeft - 4}
                    y2={midY}
                    stroke="var(--viz-series-1)"
                    strokeWidth="2.4"
                    markerEnd="url(#vsm-pull)"
                  />
                </g>
              ) : (
                <line
                  x1={invX + 20}
                  y1={midY}
                  x2={procLeft - 4}
                  y2={midY}
                  stroke="var(--viz-axis)"
                  strokeWidth="2.1"
                  markerEnd="url(#vsm-arrow)"
                />
              )}

              {/* Process Box (Header + Operator Icon Body) & Separated Gridded Data Box */}
              <g
                data-no-pan="true"
                style={{ cursor: 'help' }}
                onMouseMove={(e) =>
                  handleHover(e, `Process: ${proc.name}`, [
                    `Cycle Time: ${proc.cycleTimeSec}s vs Takt ${vsmStats.takt.toFixed(1)}s (${utilizationPct.toFixed(1)}% util)`,
                    `Shift Capacity: ${shiftCap} units/shift`,
                    `Changeover: ${proc.changeoverMin} min · Uptime: ${proc.uptimePct}% · Yield: ${proc.yieldPct ?? 98}%`,
                    `Operators: ${proc.operators} · Flow: ${proc.flowType}`,
                  ])
                }
                onMouseLeave={() => setTooltip(null)}
              >
                {/* Process Outer Box */}
                <rect
                  x={procLeft}
                  y={procTopY}
                  width={procW}
                  height={58}
                  rx="4"
                  fill={isBottleneck ? 'var(--error-bg)' : 'var(--viz-node-bg)'}
                  stroke={boxStroke}
                  strokeWidth={isBottleneck ? 2.4 : 2}
                />
                {/* Process Title Header Band */}
                <rect
                  x={procLeft}
                  y={procTopY}
                  width={procW}
                  height={22}
                  rx="3"
                  fill={isBottleneck ? 'rgba(239, 68, 68, 0.22)' : 'var(--surface-highlight)'}
                />
                <line x1={procLeft} y1={procTopY + 22} x2={procRight} y2={procTopY + 22} stroke={boxStroke} strokeWidth="1.3" />
                <text
                  x={procCx}
                  y={procTopY + 15}
                  fill={isBottleneck ? 'var(--viz-critical)' : 'var(--text-main)'}
                  fontSize="10.8"
                  fontWeight="800"
                  textAnchor="middle"
                >
                  {truncateLabel(proc.name, 16)}
                </text>

                {/* Standard VSM Circular Operator Icon inside Process Body */}
                <g transform={`translate(${procLeft + 18}, ${procTopY + 39})`}>
                  <path
                    d="M -10,11 C -10,3 10,3 10,11 Z"
                    fill="none"
                    stroke={isBottleneck ? 'var(--viz-critical)' : 'var(--text-main)'}
                    strokeWidth="1.6"
                  />
                  <circle
                    cx="0"
                    cy="-2"
                    r="5.2"
                    fill="var(--viz-bg)"
                    stroke={isBottleneck ? 'var(--viz-critical)' : 'var(--text-main)'}
                    strokeWidth="1.6"
                  />
                </g>
                <text x={procLeft + 34} y={procTopY + 44} fill="var(--text-main)" fontSize="10" fontWeight="800">
                  ×{proc.operators} Op{Number(proc.operators) > 1 ? 's' : ''}
                </text>
                <text
                  x={procRight - 8}
                  y={procTopY + 44}
                  fill={proc.flowType === 'PULL' ? 'var(--viz-series-1)' : 'var(--text-dim)'}
                  fontSize="9"
                  fontWeight="800"
                  textAnchor="end"
                >
                  {proc.flowType}
                </text>

                {/* Gridded Data Box Directly Below Process Box */}
                <rect x={procLeft} y={320} width={procW} height={92} rx="2" fill="var(--viz-surface)" stroke={boxStroke} strokeWidth="1.5" />
                {[338, 356, 374, 392].map((lineY) => (
                  <line
                    key={lineY}
                    x1={procLeft}
                    y1={lineY}
                    x2={procRight}
                    y2={lineY}
                    stroke={boxStroke}
                    strokeWidth="0.9"
                    strokeOpacity="0.45"
                  />
                ))}
                <text x={procLeft + 7} y={333} fill={isBottleneck ? 'var(--viz-critical)' : 'var(--text-main)'} fontSize="9.8" fontWeight="800">
                  C/T: {proc.cycleTimeSec}s {isBottleneck ? '▲' : ''}
                </text>
                <text x={procLeft + 7} y={351} fill="var(--text-dim)" fontSize="9.6">
                  C/O: {proc.changeoverMin} min
                </text>
                <text x={procLeft + 7} y={369} fill="var(--text-dim)" fontSize="9.6">
                  Uptime: {proc.uptimePct}%
                </text>
                <text x={procLeft + 7} y={387} fill="var(--text-dim)" fontSize="9.6">
                  Yield: {proc.yieldPct ?? 98}%
                </text>
                <text x={procLeft + 7} y={405} fill="var(--text-dim)" fontSize="9.2">
                  {shiftsPerDay} Sh · {availableSec}s
                </text>
              </g>

              {/* Kaizen Burst Callout on Bottleneck Station */}
              {isBottleneck && (
                <g
                  data-no-pan="true"
                  style={{ cursor: 'help' }}
                  onMouseMove={(e) =>
                    handleHover(e, `Kaizen Opportunity: ${proc.name}`, [
                      `C/T (${proc.cycleTimeSec}s) exceeds Takt (${vsmStats.takt.toFixed(1)}s) by ${(Number(proc.cycleTimeSec) - vsmStats.takt).toFixed(1)}s`,
                      `Target: Reduce cycle time / SMED changeover (${proc.changeoverMin} min) or add parallel station`,
                    ])
                  }
                  onMouseLeave={() => setTooltip(null)}
                >
                  <polygon
                    points={kaizenStarPoints(procRight - 4, procTopY - 4, 22, 13.5, 10)}
                    fill="var(--warning-bg)"
                    stroke="var(--viz-warning)"
                    strokeWidth="1.6"
                  />
                  <text x={procRight - 4} y={procTopY - 1.5} fill="var(--viz-warning)" fontSize="6.8" fontWeight="800" textAnchor="middle">
                    KAIZEN
                  </text>
                </g>
              )}

              {/* Material Flow Arrow: Process -> Next Inventory (or Final FG Inventory) */}
              {renderFlowArrow(procRight + 4, nextInvX - 22, midY, proc.flowType, showLeanSymbols)}

              {/* Lead-Time Ladder NVA Wait & VA Processing Labels */}
              <text x={invX} y={ladderTop - 9} fill="var(--viz-warning)" fontSize="10" fontWeight="800" textAnchor="middle">
                {proc.invDaysBefore} d
              </text>
              <text x={procCx} y={ladderBot - 14} fill="var(--viz-series-1)" fontSize="10.5" fontWeight="800" textAnchor="middle">
                {proc.cycleTimeSec} s
              </text>
            </g>
          );
        })}

        {/* Final FG Inventory Triangle + Shipping Box + Outbound Truck */}
        <g>
          <g
            data-no-pan="true"
            style={{ cursor: 'help' }}
            onMouseMove={(e) =>
              handleHover(e, 'Finished Goods Warehouse', [
                `FG Inventory Wait: ${finalInvDays} days`,
                `Finished Units: ${vsmStats.fgUnits.toLocaleString()} pcs`,
              ])
            }
            onMouseLeave={() => setTooltip(null)}
          >
            <polygon
              points={`${fgInvX},${midY - 18} ${fgInvX - 18},${midY + 14} ${fgInvX + 18},${midY + 14}`}
              fill="var(--warning-bg)"
              stroke="var(--viz-warning)"
              strokeWidth="1.9"
            />
            <text x={fgInvX} y={midY + 7} fill="var(--viz-warning)" fontSize="11" fontWeight="800" textAnchor="middle">
              I
            </text>
            <text x={fgInvX} y={midY + 28} fill="var(--viz-warning)" fontSize="9.4" fontWeight="800" textAnchor="middle">
              {finalInvDays}d
            </text>
            <text x={fgInvX} y={midY + 41} fill="var(--text-dim)" fontSize="8.8" textAnchor="middle">
              {vsmStats.fgUnits.toLocaleString()} pcs
            </text>
          </g>

          {/* FG Inventory -> Shipping Box */}
          <line x1={fgInvX + 20} y1={midY} x2={shipLeft - 4} y2={midY} stroke="var(--viz-axis)" strokeWidth="2.2" markerEnd="url(#vsm-arrow)" />

          {/* Dedicated Shipping Box */}
          <rect x={shipLeft} y={midY - 26} width={shipW} height={52} rx="4" fill="var(--viz-node-bg)" stroke="var(--viz-optimal)" strokeWidth="1.9" />
          <rect x={shipLeft} y={midY - 26} width={shipW} height={20} rx="3" fill="var(--surface-highlight)" />
          <line x1={shipLeft} y1={midY - 6} x2={shipLeft + shipW} y2={midY - 6} stroke="var(--viz-optimal)" strokeWidth="1.2" />
          <text x={shipCx} y={midY - 12} fill="var(--viz-optimal)" fontSize="10" fontWeight="800" textAnchor="middle">
            SHIPPING
          </text>
          <text x={shipCx} y={midY + 12} fill="var(--text-main)" fontSize="9.5" fontWeight="700" textAnchor="middle">
            Dock · {outboundFreq}
          </text>

          {/* Outbound Arrow through Truck up to Customer */}
          <line x1={shipCx} y1={midY - 28} x2={shipCx} y2={239} stroke="var(--viz-axis)" strokeWidth="2" markerEnd="url(#vsm-arrow)" />
          {renderTruck(shipCx, 222, 'var(--viz-optimal)', `Outbound Shipping (${outboundFreq})`, [
            `To: ${customerName}`,
            `Shipment Cadence: ${outboundFreq}`,
          ])}
          <text x={shipCx + 36} y={226} fill="var(--text-dim)" fontSize="9.6" fontWeight="800" textAnchor="start">
            {outboundFreq}
          </text>
          <line x1={shipCx} y1={206} x2={custX} y2={126} stroke="var(--viz-axis)" strokeWidth="2" markerEnd="url(#vsm-arrow)" />
        </g>

        {/* ── ZONE 3: CONTINUOUS LEAD TIME SAWTOOTH LADDER + TOTALS BOX ── */}
        <path d={ladderPath} fill="none" stroke="var(--viz-axis)" strokeWidth="2.4" strokeLinejoin="miter" />
        <text x={fgInvX} y={ladderTop - 9} fill="var(--viz-warning)" fontSize="10" fontWeight="800" textAnchor="middle">
          {finalInvDays} d
        </text>

        {/* Right-Hand Lead-Time / Processing-Time Totals Table */}
        <g>
          <rect x={lastSlotEnd + 78} y={ladderTop - 4} width="154" height="46" rx="3" fill="var(--viz-surface)" stroke="var(--viz-axis)" strokeWidth="1.6" />
          <line x1={lastSlotEnd + 78} y1={ladderTop + 19} x2={lastSlotEnd + 232} y2={ladderTop + 19} stroke="var(--viz-axis)" strokeWidth="1" strokeOpacity="0.5" />
          <text x={lastSlotEnd + 86} y={ladderTop + 12} fill="var(--viz-warning)" fontSize="9.8" fontWeight="800">
            NVA Lead Time: {vsmStats.totalInvDays.toFixed(1)} d
          </text>
          <text x={lastSlotEnd + 86} y={ladderTop + 34} fill="var(--viz-series-1)" fontSize="9.8" fontWeight="800">
            Process Time (VA): {vsmStats.totalVASec} s
          </text>
        </g>

        {/* Bottom Centered Summary Callout Pill */}
        <rect x={W / 2 - 260} y={580} width="520" height="42" rx="6" fill="var(--viz-surface)" stroke="var(--viz-optimal)" strokeWidth="1.8" />
        <text x={W / 2} y={597} fill="var(--text-main)" fontSize="10.8" fontWeight="800" textAnchor="middle">
          TOTAL LEAD TIME = {vsmStats.totalLeadDays.toFixed(2)} DAYS (NVA {vsmStats.totalInvDays.toFixed(1)}d + VA {vsmStats.totalVASec}s)
        </text>
        <text x={W / 2} y={613} fill="var(--viz-optimal)" fontSize="10.4" fontWeight="800" textAnchor="middle">
          PCE = {vsmStats.pcePct.toFixed(3)}% · TAKT = {vsmStats.takt.toFixed(1)}s/unit · {shiftsPerDay} SHIFT/DAY
        </text>
      </g>
    );
  };

  return (
    <VisualEditorLayout
      controlsTitle="VSM PARAMETERS"
      presets={PRESETS}
      selectedPreset={selectedPreset}
      onSelectPreset={applyPreset}
      onRandomize={handleRandomize}
      onReset={() => applyPreset(selectedPreset)}
      errorMsg={importError}
      controlsContent={
        <>
          <div className="visual-control-group">
            <div className="visual-control-label">SUPPLY CHAIN &amp; SHIFT DEMAND</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 90px', gap: '6px' }}>
              <label style={{ fontSize: '0.7rem' }}>
                SUPPLIER
                <input
                  type="text"
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                  className="pill-input"
                  style={{ width: '100%' }}
                />
              </label>
              <label style={{ fontSize: '0.7rem' }}>
                INBOUND
                <input
                  type="text"
                  value={inboundFreq}
                  onChange={(e) => setInboundFreq(e.target.value)}
                  className="pill-input"
                  style={{ width: '100%' }}
                />
              </label>
              <label style={{ fontSize: '0.7rem' }}>
                CUSTOMER
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="pill-input"
                  style={{ width: '100%' }}
                />
              </label>
              <label style={{ fontSize: '0.7rem' }}>
                OUTBOUND
                <input
                  type="text"
                  value={outboundFreq}
                  onChange={(e) => setOutboundFreq(e.target.value)}
                  className="pill-input"
                  style={{ width: '100%' }}
                />
              </label>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', marginTop: '2px' }}>
              <label style={{ fontSize: '0.7rem' }}>
                DEMAND / SHIFT
                <input
                  type="number"
                  min="1"
                  value={customerDemand}
                  onChange={(e) => setCustomerDemand(e.target.value)}
                  className="pill-input"
                  style={{ width: '100%' }}
                />
              </label>
              <label style={{ fontSize: '0.7rem' }}>
                AVAIL SEC / SHIFT
                <input
                  type="number"
                  min="1"
                  value={availableSec}
                  onChange={(e) => setAvailableSec(e.target.value)}
                  className="pill-input"
                  style={{ width: '100%' }}
                />
              </label>
              <label style={{ fontSize: '0.7rem' }}>
                SHIFTS / DAY
                <input
                  type="number"
                  min="1"
                  max="4"
                  value={shiftsPerDay}
                  onChange={(e) => setShiftsPerDay(Math.max(1, Number(e.target.value) || 1))}
                  className="pill-input"
                  style={{ width: '100%' }}
                />
              </label>
              <label style={{ fontSize: '0.7rem' }}>
                FINAL FG INV (DAYS)
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={finalInvDays}
                  onChange={(e) => setFinalInvDays(e.target.value)}
                  className="pill-input"
                  style={{ width: '100%' }}
                />
              </label>
            </div>
          </div>

          <div className="visual-control-group">
            <div className="visual-control-label">
              <span>PROCESS STEPS ({processes.length})</span>
              {processes.length < 6 && (
                <button
                  type="button"
                  className="viz-toolbar-btn"
                  onClick={() =>
                    setProcesses((prev) => [
                      ...prev,
                      {
                        name: `Step ${prev.length + 1}`,
                        cycleTimeSec: 35,
                        changeoverMin: 15,
                        uptimePct: 95,
                        yieldPct: 98,
                        operators: 1,
                        invDaysBefore: 1.0,
                        invUnitsBefore: calcUnits(1.0, customerDemand, shiftsPerDay),
                        flowType: 'PULL',
                      },
                    ])
                  }
                >
                  + STEP
                </button>
              )}
            </div>
            {processes.map((proc, idx) => (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px',
                  borderTop: idx > 0 ? '1px solid var(--border-subtle)' : 'none',
                  paddingTop: idx > 0 ? '6px' : 0,
                }}
              >
                <div style={{ display: 'flex', gap: '4px' }}>
                  <input
                    type="text"
                    value={proc.name}
                    onChange={(e) =>
                      setProcesses((prev) => prev.map((p, i) => (i === idx ? { ...p, name: e.target.value } : p)))
                    }
                    className="pill-input"
                    style={{ flex: 1, fontSize: '0.74rem', fontWeight: 700 }}
                  />
                  <select
                    value={proc.flowType}
                    onChange={(e) =>
                      setProcesses((prev) => prev.map((p, i) => (i === idx ? { ...p, flowType: e.target.value } : p)))
                    }
                    className="retro-select"
                    style={{ fontSize: '0.7rem' }}
                  >
                    <option value="PUSH">PUSH</option>
                    <option value="PULL">PULL</option>
                  </select>
                  <button
                    type="button"
                    className="viz-toolbar-btn"
                    disabled={processes.length <= 2}
                    onClick={() => setProcesses((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    ×
                  </button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '4px' }}>
                  <label style={{ fontSize: '0.67rem' }}>
                    C/T (s)
                    <input
                      type="number"
                      min="1"
                      value={proc.cycleTimeSec}
                      onChange={(e) =>
                        setProcesses((prev) =>
                          prev.map((p, i) => (i === idx ? { ...p, cycleTimeSec: Number(e.target.value) || 0 } : p))
                        )
                      }
                      className="pill-input"
                      style={{ width: '100%' }}
                    />
                  </label>
                  <label style={{ fontSize: '0.67rem' }}>
                    C/O (m)
                    <input
                      type="number"
                      min="0"
                      value={proc.changeoverMin}
                      onChange={(e) =>
                        setProcesses((prev) =>
                          prev.map((p, i) => (i === idx ? { ...p, changeoverMin: Number(e.target.value) || 0 } : p))
                        )
                      }
                      className="pill-input"
                      style={{ width: '100%' }}
                    />
                  </label>
                  <label style={{ fontSize: '0.67rem' }}>
                    INV (d)
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={proc.invDaysBefore}
                      onChange={(e) => {
                        const days = Number(e.target.value) || 0;
                        setProcesses((prev) =>
                          prev.map((p, i) =>
                            i === idx
                              ? {
                                  ...p,
                                  invDaysBefore: days,
                                  invUnitsBefore: calcUnits(days, customerDemand, shiftsPerDay),
                                }
                              : p
                          )
                        );
                      }}
                      className="pill-input"
                      style={{ width: '100%' }}
                    />
                  </label>
                  <label style={{ fontSize: '0.67rem' }}>
                    UPTIME %
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={proc.uptimePct}
                      onChange={(e) =>
                        setProcesses((prev) =>
                          prev.map((p, i) => (i === idx ? { ...p, uptimePct: Math.min(100, Math.max(1, Number(e.target.value) || 1)) } : p))
                        )
                      }
                      className="pill-input"
                      style={{ width: '100%' }}
                    />
                  </label>
                  <label style={{ fontSize: '0.67rem' }}>
                    YIELD %
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={proc.yieldPct ?? 98}
                      onChange={(e) =>
                        setProcesses((prev) =>
                          prev.map((p, i) => (i === idx ? { ...p, yieldPct: Math.min(100, Math.max(1, Number(e.target.value) || 1)) } : p))
                        )
                      }
                      className="pill-input"
                      style={{ width: '100%' }}
                    />
                  </label>
                  <label style={{ fontSize: '0.67rem' }}>
                    OPS
                    <input
                      type="number"
                      min="1"
                      max="50"
                      value={proc.operators}
                      onChange={(e) =>
                        setProcesses((prev) =>
                          prev.map((p, i) => (i === idx ? { ...p, operators: Math.max(1, Number(e.target.value) || 1) } : p))
                        )
                      }
                      className="pill-input"
                      style={{ width: '100%' }}
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
        </>
      }
      canvasContent={
        <DiagramCanvas
          title="VALUE STREAM MAP (VSM)"
          moduleId="vsm"
          exportPrefix="pod_vsm"
          viewBoxWidth={W}
          viewBoxHeight={H}
          statusBadge={
            vsmStats.bottlenecks.length > 0
              ? `BOTTLENECK: ${vsmStats.bottlenecks.join(', ')}`
              : `TAKT OK (${vsmStats.takt.toFixed(1)}s)`
          }
          statusVariant={vsmStats.bottlenecks.length > 0 ? 'warning' : 'optimal'}
          showGridToggle={false}
          tooltip={tooltip}
          extraToolbar={
            <>
              <button
                type="button"
                className={`viz-toolbar-btn ${showZones ? 'is-active' : ''}`}
                onClick={() => setShowZones((v) => !v)}
                title="Toggle Info / Material / Ladder Zone Frames"
              >
                ZONES
              </button>
              <button
                type="button"
                className={`viz-toolbar-btn ${showLeanSymbols ? 'is-active' : ''}`}
                onClick={() => setShowLeanSymbols((v) => !v)}
                title="Toggle Lean Supermarket / Heijunka (OXOX) / Kanban Mode"
              >
                LEAN / KANBAN
              </button>
            </>
          }
          metrics={[
            { label: 'Takt Time', value: `${formatVizNumber(vsmStats.takt, decimalFormatConfig)} s`, highlight: true },
            { label: 'Total VA Time', value: `${formatVizNumber(vsmStats.totalVASec, decimalFormatConfig)} s` },
            { label: 'NVA Wait', value: `${vsmStats.totalInvDays.toFixed(1)} d` },
            { label: 'Total Lead Time', value: `${vsmStats.totalLeadDays.toFixed(2)} d` },
            { label: 'PCE %', value: `${vsmStats.pcePct.toFixed(3)}%`, highlight: true },
          ]}
          configData={{
            supplierName,
            customerName,
            inboundFreq,
            outboundFreq,
            customerDemand,
            availableSec,
            shiftsPerDay,
            showLeanSymbols,
            processes,
            finalInvDays,
          }}
          onImportConfig={handleImportConfig}
          onImportError={setImportError}
          legendItems={[
            { label: 'Value-Added / Pull', color: 'var(--viz-series-1)' },
            { label: 'Bottleneck / Kaizen (C/T > Takt)', color: 'var(--viz-critical)' },
            { label: 'Inventory Wait (NVA)', color: 'var(--viz-warning)' },
            { label: 'Electronic / Schedule Info', color: 'var(--viz-series-2)' },
          ]}
        >
          {renderSvg}
        </DiagramCanvas>
      }
    />
  );
};

export default ValueStreamMapVisual;
