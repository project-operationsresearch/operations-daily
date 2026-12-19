import React, { useState, useMemo } from 'react';
import DiagramCanvas from '../DiagramCanvas';
import VisualEditorLayout from '../VisualEditorLayout';

const PRESETS = [
  {
    id: 'sipoc_cnc',
    label: 'SIPOC: CNC Machining Order Fulfillment',
    mode: 'SIPOC',
    problem: 'CNC Precision Machining Order Fulfillment',
    suppliers: ['Raw Bar Stock Mill', 'Tooling Vendor', 'CAD Engineering', 'QC Calibration Lab'],
    inputs: ['4140 Steel Bars', 'Carbide Inserts', 'Work Order & Print', 'Tolerance Specs'],
    process: ['Receive & Verify Order', 'Cut Stock to Length', 'CNC Turn & Mill', 'Deburr & Clean', 'CMM Inspection', 'Pack & Dispatch'],
    outputs: ['Machined Shafts', 'Inspection Certificate', 'Scrap & Swarf Log', 'Shipping Packing List'],
    customers: ['Assembly Plant A', 'Field Service Team', 'OEM Automotive Client'],
    need: 'On-Time, Zero-Defect Shaft Delivery',
    drivers: [],
  },
  {
    id: 'sipoc_hospital',
    label: 'SIPOC: Hospital Outpatient Intake',
    mode: 'SIPOC',
    problem: 'Outpatient Clinic Patient Intake Process',
    suppliers: ['Referring Physicians', 'Patient Portal', 'Health Insurers', 'Lab Records Dept'],
    inputs: ['Referral Order', 'Patient ID & Forms', 'Coverage Verification', 'Prior Test Results'],
    process: ['Check-In & Verify ID', 'Confirm Insurance', 'Triage Vitals Check', 'Assign Exam Room', 'Clinician Consult'],
    outputs: ['Verified EHR Chart', 'Updated Vitals Log', 'Care & Rx Plan', 'Follow-Up Slot'],
    customers: ['Outpatient Patients', 'Attending Physicians', 'Billing Department'],
    need: 'Fast, Safe Outpatient Care',
    drivers: [],
  },
  {
    id: 'ctq_shaft',
    label: 'CTQ Tree: Precision Shaft Delivery',
    mode: 'CTQ_TREE',
    problem: 'Precision Shaft Quality & Delivery CTQ Tree',
    suppliers: [],
    inputs: [],
    process: ['Order', 'Machine', 'Inspect', 'Ship'],
    outputs: [],
    customers: [],
    need: 'Reliable Precision Shafts',
    drivers: [
      {
        id: 'd1',
        label: 'Dimensional Accuracy',
        specs: [
          { id: 's1', label: 'Outer Diameter', target: '25.00 ± 0.03 mm' },
          { id: 's2', label: 'Surface Roughness', target: 'Ra ≤ 0.8 μm' },
        ],
      },
      {
        id: 'd2',
        label: 'Delivery Reliability',
        specs: [
          { id: 's3', label: 'On-Time In-Full', target: 'OTIF ≥ 98.5%' },
          { id: 's4', label: 'Order Lead Time', target: '≤ 5 business days' },
        ],
      },
      {
        id: 'd3',
        label: 'Defect Prevention',
        specs: [
          { id: 's5', label: 'Process Capability', target: 'Cpk ≥ 1.33' },
        ],
      },
    ],
  },
  {
    id: 'ctq_ecom',
    label: 'CTQ Tree: E-Commerce Order Accuracy',
    mode: 'CTQ_TREE',
    problem: 'E-Commerce Fulfillment CTQ Tree',
    suppliers: [],
    inputs: [],
    process: ['Pick', 'Pack', 'Label', 'Ship'],
    outputs: [],
    customers: [],
    need: 'Delighted Online Customers',
    drivers: [
      {
        id: 'd1',
        label: 'Order Accuracy',
        specs: [
          { id: 's1', label: 'Perfect Order Rate', target: '≥ 99.2%' },
          { id: 's2', label: 'Barcode Scan Error', target: '< 200 DPMO' },
        ],
      },
      {
        id: 'd2',
        label: 'Shipping Speed',
        specs: [
          { id: 's3', label: 'Dock-to-Stock / Ship', target: '≤ 4 hours' },
          { id: 's4', label: 'Transit Time', target: '1–2 days (95%)' },
        ],
      },
    ],
  },
];

function wrapText(str, maxChars = 18) {
  const words = String(str || '').split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) cur = w;
    else if (cur.length + 1 + w.length <= maxChars) cur += ` ${w}`;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 3);
}

const SipocCtqVisual = () => {
  const [selectedPreset, setSelectedPreset] = useState(PRESETS[0].id);
  const [mode, setMode] = useState(PRESETS[0].mode);
  const [problem, setProblem] = useState(PRESETS[0].problem);

  // SIPOC state
  const [suppliers, setSuppliers] = useState([...PRESETS[0].suppliers]);
  const [inputs, setInputs] = useState([...PRESETS[0].inputs]);
  const [processSteps, setProcessSteps] = useState([...PRESETS[0].process]);
  const [outputs, setOutputs] = useState([...PRESETS[0].outputs]);
  const [customers, setCustomers] = useState([...PRESETS[0].customers]);

  // CTQ Tree state
  const [need, setNeed] = useState(PRESETS[2].need);
  const [drivers, setDrivers] = useState(() =>
    PRESETS[2].drivers.map((d) => ({ ...d, specs: d.specs.map((s) => ({ ...s })) }))
  );

  const [tooltip, setTooltip] = useState(null);
  const [importError, setImportError] = useState('');

  const applyPreset = (id) => {
    const p = PRESETS.find((it) => it.id === id);
    if (!p) return;
    setSelectedPreset(p.id);
    setMode(p.mode);
    setProblem(p.problem);
    if (p.mode === 'SIPOC') {
      setSuppliers([...p.suppliers]);
      setInputs([...p.inputs]);
      setProcessSteps([...p.process]);
      setOutputs([...p.outputs]);
      setCustomers([...p.customers]);
    } else {
      setNeed(p.need);
      setDrivers(p.drivers.map((d) => ({ ...d, specs: d.specs.map((s) => ({ ...s })) })));
    }
    setTooltip(null);
    setImportError('');
  };

  const handleImportConfig = (imported) => {
    setImportError('');
    setTooltip(null);
    const cfg = imported?.kind === 'VISUAL_CONFIG' ? imported.config : imported?.payload;
    if (!cfg || typeof cfg !== 'object') {
      setImportError('JSON file does not contain valid SIPOC / CTQ data.');
      return;
    }
    if (cfg.mode === 'SIPOC' || cfg.mode === 'CTQ_TREE') setMode(cfg.mode);
    if (typeof cfg.problem === 'string' && cfg.problem.trim()) setProblem(cfg.problem);
    if (Array.isArray(cfg.suppliers)) setSuppliers([...cfg.suppliers]);
    if (Array.isArray(cfg.inputs)) setInputs([...cfg.inputs]);
    if (Array.isArray(cfg.process)) setProcessSteps([...cfg.process]);
    if (Array.isArray(cfg.outputs)) setOutputs([...cfg.outputs]);
    if (Array.isArray(cfg.customers)) setCustomers([...cfg.customers]);
    if (typeof cfg.need === 'string') setNeed(cfg.need);
    if (Array.isArray(cfg.drivers) && cfg.drivers.length > 0) {
      setDrivers(cfg.drivers.map((d) => ({ ...d, specs: (d.specs || []).map((s) => ({ ...s })) })));
    }
    setSelectedPreset('');
  };

  const sipocDims = useMemo(() => {
    const maxLen = Math.max(suppliers.length, inputs.length, processSteps.length, outputs.length, customers.length, 3);
    const W = 980;
    const H = Math.max(460, 148 + maxLen * 64 + 34);
    return { W, H };
  }, [suppliers.length, inputs.length, processSteps.length, outputs.length, customers.length]);

  const ctqLayout = useMemo(() => {
    const specRows = [];
    drivers.forEach((d) => {
      const specs = d.specs && d.specs.length > 0 ? d.specs : [{ id: `${d.id}_empty`, label: 'Add CTQ Spec', target: 'TBD' }];
      const startIdx = specRows.length;
      specs.forEach((s) => specRows.push({ driverId: d.id, ...s }));
      const endIdx = specRows.length - 1;
      d._midIdx = (startIdx + endIdx) / 2;
    });
    const W = 960;
    const rowH = 66;
    const topY = 86;
    const H = Math.max(460, topY + specRows.length * rowH + 40);
    return { W, H, rowH, topY, specRows };
  }, [drivers]);

  const renderSipocSvg = (showGrid) => {
    const { W, H } = sipocDims;
    const cols = [
      { key: 'S', title: 'SUPPLIERS', color: 'var(--viz-series-1)', items: suppliers },
      { key: 'I', title: 'INPUTS', color: 'var(--viz-series-2)', items: inputs },
      { key: 'P', title: 'PROCESS STEPS', color: 'var(--viz-optimal)', items: processSteps, numbered: true },
      { key: 'O', title: 'OUTPUTS', color: 'var(--viz-series-5)', items: outputs },
      { key: 'C', title: 'CUSTOMERS', color: 'var(--viz-warning)', items: customers },
    ];
    const gap = 14;
    const marginX = 24;
    const colW = (W - marginX * 2 - gap * 4) / 5;
    const headerY = 74;
    const headerH = 44;

    return (
      <g>
        {showGrid && (
          <g opacity="0.14">
            {Array.from({ length: Math.ceil(W / 40) }).map((_, i) => (
              <line key={`sgx-${i}`} x1={i * 40} y1="0" x2={i * 40} y2={H} stroke="var(--viz-grid-major)" strokeWidth="1" />
            ))}
          </g>
        )}
        <text x={W / 2} y="34" fill="var(--text-main)" fontFamily="Orbitron, monospace" fontSize="15.5" fontWeight="800" textAnchor="middle">
          {problem.toUpperCase()}
        </text>
        <text x={W / 2} y="53" fill="var(--text-muted)" fontSize="10.5" fontWeight="700" textAnchor="middle">
          SIPOC PROCESS MAP · SIX SIGMA DEFINE PHASE
        </text>

        {cols.map((col, cIdx) => {
          const cx = marginX + cIdx * (colW + gap);
          return (
            <g key={col.key}>
              <rect x={cx} y={headerY} width={colW} height={headerH} rx="6" fill="var(--viz-surface)" stroke={col.color} strokeWidth="2" />
              <text x={cx + colW / 2} y={headerY + 27} fill={col.color} fontSize="11.2" fontWeight="800" textAnchor="middle" letterSpacing="0.8">
                {col.title}
              </text>

              {col.items.map((item, i) => {
                const iy = headerY + headerH + 14 + i * 62;
                const lines = wrapText(item, 19);
                return (
                  <g
                    key={`${col.key}-${i}`}
                    style={{ cursor: 'pointer' }}
                    onMouseMove={(e) =>
                      setTooltip({
                        x: e.clientX,
                        y: e.clientY,
                        title: `${col.title} ${col.numbered ? `#${i + 1}` : ''}`,
                        lines: [item],
                      })
                    }
                    onMouseLeave={() => setTooltip(null)}
                  >
                    <rect x={cx} y={iy} width={colW} height="48" rx="6" fill="var(--viz-node-bg)" stroke={col.numbered ? col.color : 'var(--border-subtle)'} strokeWidth={col.numbered ? '1.6' : '1.1'} />
                    {lines.map((ln, lIdx) => (
                      <text
                        key={lIdx}
                        x={cx + colW / 2}
                        y={iy + 24 + (lIdx - (lines.length - 1) / 2) * 13}
                        fill="var(--text-main)"
                        fontSize="10.5"
                        fontWeight={col.numbered ? '800' : '700'}
                        textAnchor="middle"
                      >
                        {col.numbered && lIdx === 0 ? `${i + 1}. ${ln}` : ln}
                      </text>
                    ))}
                    {col.numbered && i < col.items.length - 1 && (
                      <path
                        d={`M ${cx + colW / 2} ${iy + 48} L ${cx + colW / 2} ${iy + 61} M ${cx + colW / 2 - 4} ${iy + 56} L ${cx + colW / 2} ${iy + 61} L ${cx + colW / 2 + 4} ${iy + 56}`}
                        stroke={col.color}
                        strokeWidth="1.6"
                        fill="none"
                      />
                    )}
                  </g>
                );
              })}

              {cIdx < cols.length - 1 && (
                <path
                  d={`M ${cx + colW + 2} ${headerY + headerH / 2} L ${cx + colW + gap - 2} ${headerY + headerH / 2}`}
                  stroke="var(--text-dim)"
                  strokeWidth="2"
                />
              )}
            </g>
          );
        })}
      </g>
    );
  };

  const renderCtqSvg = (showGrid) => {
    const { W, H, rowH, topY, specRows } = ctqLayout;
    const needX = 36;
    const needW = 210;
    const needH = 74;
    const needY = (topY + (specRows.length - 1) * rowH + 50) / 2 - needH / 2 + 20;

    const drvX = 330;
    const drvW = 230;
    const drvH = 54;

    const spcX = 640;
    const spcW = 284;
    const spcH = 52;

    const needLines = wrapText(need, 22);

    return (
      <g>
        {showGrid && (
          <g opacity="0.14">
            {Array.from({ length: Math.ceil(W / 40) }).map((_, i) => (
              <line key={`cgx-${i}`} x1={i * 40} y1="0" x2={i * 40} y2={H} stroke="var(--viz-grid-major)" strokeWidth="1" />
            ))}
          </g>
        )}
        <text x={W / 2} y="34" fill="var(--text-main)" fontFamily="Orbitron, monospace" fontSize="15.5" fontWeight="800" textAnchor="middle">
          {problem.toUpperCase()}
        </text>
        <text x={W / 2} y="53" fill="var(--text-muted)" fontSize="10.5" fontWeight="700" textAnchor="middle">
          CRITICAL-TO-QUALITY (CTQ) TREE · NEED → DRIVERS → MEASURABLE SPECS
        </text>

        {/* Tier Column Headers */}
        <text x={needX + needW / 2} y="76" fill="var(--viz-optimal)" fontSize="10.5" fontWeight="800" textAnchor="middle" letterSpacing="0.8">CUSTOMER NEED</text>
        <text x={drvX + drvW / 2} y="76" fill="var(--viz-series-2)" fontSize="10.5" fontWeight="800" textAnchor="middle" letterSpacing="0.8">QUALITY DRIVERS</text>
        <text x={spcX + spcW / 2} y="76" fill="var(--viz-series-5)" fontSize="10.5" fontWeight="800" textAnchor="middle" letterSpacing="0.8">MEASURABLE CTQ SPECS</text>

        {/* Connectors: Need -> Drivers */}
        {drivers.map((d) => {
          const dy = topY + d._midIdx * rowH + spcH / 2 + 10;
          return (
            <path
              key={`nd-${d.id}`}
              d={`M ${needX + needW} ${needY + needH / 2} C ${needX + needW + 40} ${needY + needH / 2}, ${drvX - 40} ${dy}, ${drvX} ${dy}`}
              fill="none"
              stroke="var(--viz-optimal)"
              strokeOpacity="0.65"
              strokeWidth="2"
            />
          );
        })}

        {/* Connectors: Drivers -> Specs */}
        {specRows.map((s, sIdx) => {
          const drv = drivers.find((d) => d.id === s.driverId);
          if (!drv) return null;
          const dy = topY + drv._midIdx * rowH + spcH / 2 + 10;
          const sy = topY + sIdx * rowH + spcH / 2 + 10;
          return (
            <path
              key={`ds-${s.id}`}
              d={`M ${drvX + drvW} ${dy} C ${drvX + drvW + 38} ${dy}, ${spcX - 38} ${sy}, ${spcX} ${sy}`}
              fill="none"
              stroke="var(--viz-series-2)"
              strokeOpacity="0.7"
              strokeWidth="1.8"
            />
          );
        })}

        {/* Need Node */}
        <rect x={needX} y={needY} width={needW} height={needH} rx="8" fill="var(--viz-surface)" stroke="var(--viz-optimal)" strokeWidth="2.4" />
        {needLines.map((ln, idx) => (
          <text key={idx} x={needX + needW / 2} y={needY + needH / 2 + 4 + (idx - (needLines.length - 1) / 2) * 14} fill="var(--text-main)" fontSize="11.5" fontWeight="800" textAnchor="middle">
            {ln}
          </text>
        ))}

        {/* Driver Nodes */}
        {drivers.map((d) => {
          const dy = topY + d._midIdx * rowH + spcH / 2 + 10 - drvH / 2;
          const lines = wrapText(d.label, 24);
          return (
            <g key={d.id}>
              <rect x={drvX} y={dy} width={drvW} height={drvH} rx="7" fill="var(--viz-node-bg)" stroke="var(--viz-series-2)" strokeWidth="1.8" />
              {lines.map((ln, idx) => (
                <text key={idx} x={drvX + drvW / 2} y={dy + drvH / 2 + 4 + (idx - (lines.length - 1) / 2) * 13} fill="var(--text-main)" fontSize="11" fontWeight="800" textAnchor="middle">
                  {ln}
                </text>
              ))}
            </g>
          );
        })}

        {/* CTQ Spec Nodes */}
        {specRows.map((s, sIdx) => {
          const sy = topY + sIdx * rowH + 10;
          return (
            <g
              key={s.id}
              style={{ cursor: 'pointer' }}
              onMouseMove={(e) =>
                setTooltip({
                  x: e.clientX,
                  y: e.clientY,
                  title: s.label,
                  lines: [`Target / Spec: ${s.target}`],
                })
              }
              onMouseLeave={() => setTooltip(null)}
            >
              <rect x={spcX} y={sy} width={spcW} height={spcH} rx="7" fill="var(--viz-node-bg)" stroke="var(--viz-series-5)" strokeWidth="1.6" />
              <text x={spcX + 12} y={sy + 21} fill="var(--text-main)" fontSize="10.8" fontWeight="800">
                {s.label}
              </text>
              <text x={spcX + 12} y={sy + 39} fill="var(--viz-optimal)" fontSize="10.2" fontWeight="800">
                SPEC: {s.target}
              </text>
            </g>
          );
        })}
      </g>
    );
  };

  const renderListEditor = (label, list, setter, max = 7) => (
    <div className="visual-control-group">
      <div className="visual-control-label">
        <span>{label} ({list.length}/{max})</span>
        {list.length < max && (
          <button
            type="button"
            onClick={() => setter((prev) => [...prev, `New Item ${prev.length + 1}`])}
            className="pill-button"
            style={{ fontSize: '0.68rem', padding: '2px 7px' }}
          >
            + ADD
          </button>
        )}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '110px', overflowY: 'auto' }}>
        {list.map((item, idx) => (
          <div key={idx} style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
            <input
              type="text"
              value={item}
              onChange={(e) => setter((prev) => prev.map((it, i) => (i === idx ? e.target.value : it)))}
              className="pill-input"
              style={{ flex: 1, fontSize: '0.73rem', padding: '3px 6px' }}
            />
            {list.length > 1 && (
              <button
                type="button"
                onClick={() => setter((prev) => prev.filter((_, i) => i !== idx))}
                className="row-del-btn"
                style={{ padding: '2px 5px', fontSize: '0.68rem' }}
              >
                ✕
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );

  const configData = {
    mode,
    problem,
    suppliers,
    inputs,
    process: processSteps,
    outputs,
    customers,
    need,
    drivers: drivers.map(({ id, label, specs }) => ({ id, label, specs })),
  };

  const metrics =
    mode === 'SIPOC'
      ? [
          { label: 'STEPS', value: `${processSteps.length}`, highlight: true },
          { label: 'INPUTS', value: `${inputs.length}` },
          { label: 'OUTPUTS', value: `${outputs.length}` },
        ]
      : [
          { label: 'DRIVERS', value: `${drivers.length}` },
          { label: 'CTQ SPECS', value: `${ctqLayout.specRows.length}`, highlight: true },
        ];

  const legendItems =
    mode === 'SIPOC'
      ? [
          { label: 'Suppliers', color: 'var(--viz-series-1)' },
          { label: 'Inputs', color: 'var(--viz-series-2)' },
          { label: 'Process Steps', color: 'var(--viz-optimal)' },
          { label: 'Outputs', color: 'var(--viz-series-5)' },
          { label: 'Customers', color: 'var(--viz-warning)' },
        ]
      : [
          { label: 'Customer Need', color: 'var(--viz-optimal)' },
          { label: 'Quality Drivers', color: 'var(--viz-series-2)' },
          { label: 'Measurable CTQ Specs', color: 'var(--viz-series-5)' },
        ];

  return (
    <VisualEditorLayout
      controlsTitle="SIPOC & CTQ CONTROLS"
      presets={PRESETS}
      selectedPreset={selectedPreset}
      onSelectPreset={applyPreset}
      onRandomize={() => {
        const pool = PRESETS.filter((p) => p.mode === mode);
        if (pool.length > 0) applyPreset(pool[Math.floor(Math.random() * pool.length)].id);
      }}
      onReset={() => applyPreset(selectedPreset || PRESETS[0].id)}
      errorMsg={importError}
      controlsContent={
        <>
          <div className="visual-control-group">
            <span className="visual-control-label">DIAGRAM MODE</span>
            <div className="visual-action-row" style={{ gap: '6px' }}>
              <button
                type="button"
                className={`pill-button ${mode === 'SIPOC' ? 'is-active' : ''}`}
                onClick={() => applyPreset(PRESETS[0].id)}
                style={{ flex: 1, fontSize: '0.72rem', padding: '5px 8px' }}
              >
                SIPOC MAP
              </button>
              <button
                type="button"
                className={`pill-button ${mode === 'CTQ_TREE' ? 'is-active' : ''}`}
                onClick={() => applyPreset(PRESETS[2].id)}
                style={{ flex: 1, fontSize: '0.72rem', padding: '5px 8px' }}
              >
                CTQ TREE
              </button>
            </div>
            <label className="visual-control-label" style={{ flexDirection: 'column', alignItems: 'stretch', gap: '4px', marginTop: '6px' }}>
              <span>TITLE</span>
              <input type="text" value={problem} onChange={(e) => setProblem(e.target.value)} className="pill-input" style={{ width: '100%' }} />
            </label>
          </div>

          {mode === 'SIPOC' ? (
            <>
              {renderListEditor('SUPPLIERS', suppliers, setSuppliers, 6)}
              {renderListEditor('INPUTS', inputs, setInputs, 6)}
              {renderListEditor('PROCESS STEPS', processSteps, setProcessSteps, 7)}
              {renderListEditor('OUTPUTS', outputs, setOutputs, 6)}
              {renderListEditor('CUSTOMERS', customers, setCustomers, 6)}
            </>
          ) : (
            <>
              <div className="visual-control-group">
                <label className="visual-control-label" style={{ flexDirection: 'column', alignItems: 'stretch', gap: '4px' }}>
                  <span>CUSTOMER NEED</span>
                  <input type="text" value={need} onChange={(e) => setNeed(e.target.value)} className="pill-input" style={{ width: '100%' }} />
                </label>
              </div>
              <div className="visual-control-group">
                <div className="visual-control-label">
                  <span>QUALITY DRIVERS ({drivers.length}/5)</span>
                  {drivers.length < 5 && (
                    <button
                      type="button"
                      onClick={() =>
                        setDrivers((p) => [
                          ...p,
                          { id: `d_${Date.now()}`, label: `Driver ${p.length + 1}`, specs: [{ id: `s_${Date.now()}`, label: 'CTQ Metric', target: '≥ 95%' }] },
                        ])
                      }
                      className="pill-button"
                      style={{ fontSize: '0.68rem', padding: '2px 7px' }}
                    >
                      + DRIVER
                    </button>
                  )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '300px', overflowY: 'auto' }}>
                  {drivers.map((d) => (
                    <div key={d.id} style={{ border: '1px solid var(--border-subtle)', borderRadius: '6px', padding: '6px', background: 'var(--surface-subtle)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                        <input
                          type="text"
                          value={d.label}
                          onChange={(e) => setDrivers((p) => p.map((it) => (it.id === d.id ? { ...it, label: e.target.value } : it)))}
                          className="pill-input"
                          style={{ flex: 1, fontSize: '0.73rem', padding: '3px 6px', fontWeight: 700 }}
                        />
                        {drivers.length > 1 && (
                          <button type="button" onClick={() => setDrivers((p) => p.filter((it) => it.id !== d.id))} className="row-del-btn" style={{ padding: '2px 5px', fontSize: '0.68rem' }}>
                            ✕
                          </button>
                        )}
                      </div>
                      {(d.specs || []).map((s) => (
                        <div key={s.id} style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                          <input
                            type="text"
                            value={s.label}
                            onChange={(e) =>
                              setDrivers((p) =>
                                p.map((it) =>
                                  it.id === d.id
                                    ? { ...it, specs: it.specs.map((sp) => (sp.id === s.id ? { ...sp, label: e.target.value } : sp)) }
                                    : it
                                )
                              )
                            }
                            className="pill-input"
                            style={{ flex: 1, fontSize: '0.7rem', padding: '2px 5px' }}
                            placeholder="Spec Name"
                          />
                          <input
                            type="text"
                            value={s.target}
                            onChange={(e) =>
                              setDrivers((p) =>
                                p.map((it) =>
                                  it.id === d.id
                                    ? { ...it, specs: it.specs.map((sp) => (sp.id === s.id ? { ...sp, target: e.target.value } : sp)) }
                                    : it
                                )
                              )
                            }
                            className="pill-input"
                            style={{ width: '92px', fontSize: '0.7rem', padding: '2px 5px' }}
                            placeholder="Target"
                          />
                        </div>
                      ))}
                      {(d.specs || []).length < 3 && (
                        <button
                          type="button"
                          onClick={() =>
                            setDrivers((p) =>
                              p.map((it) =>
                                it.id === d.id
                                  ? { ...it, specs: [...it.specs, { id: `s_${Date.now()}`, label: 'New Spec', target: 'TBD' }] }
                                  : it
                              )
                            )
                          }
                          className="pill-button"
                          style={{ fontSize: '0.64rem', padding: '2px 6px', alignSelf: 'flex-start' }}
                        >
                          + SPEC
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </>
      }
      canvasContent={
        <DiagramCanvas
          title={mode === 'SIPOC' ? 'SIPOC PROCESS MAP' : 'CTQ TREE DIAGRAM'}
          moduleId="sipoc-ctq"
          exportPrefix={mode === 'SIPOC' ? 'sipoc_map' : 'ctq_tree'}
          viewBoxWidth={mode === 'SIPOC' ? sipocDims.W : ctqLayout.W}
          viewBoxHeight={mode === 'SIPOC' ? sipocDims.H : ctqLayout.H}
          statusBadge={mode === 'SIPOC' ? `${processSteps.length} STEPS` : `${ctqLayout.specRows.length} CTQ SPECS`}
          statusVariant="optimal"
          metrics={metrics}
          legendItems={legendItems}
          tooltip={tooltip}
          configData={configData}
          onImportConfig={handleImportConfig}
          onImportError={setImportError}
        >
          {({ showGrid }) => (mode === 'SIPOC' ? renderSipocSvg(showGrid) : renderCtqSvg(showGrid))}
        </DiagramCanvas>
      }
    />
  );
};

export default SipocCtqVisual;
