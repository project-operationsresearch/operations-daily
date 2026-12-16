import React, { useState } from 'react';
import DiagramCanvas from '../DiagramCanvas';
import VisualEditorLayout from '../VisualEditorLayout';

const TEMPLATES = {
  '6M': ['Man (People)', 'Machine', 'Method', 'Material', 'Measurement', 'Mother Nature'],
  '8P': ['Product', 'Price', 'Place', 'Promotion', 'People', 'Process', 'Physical Evidence', 'Productivity'],
  '4S': ['Surroundings', 'Suppliers', 'Systems', 'Skills'],
};

const PRESETS = [
  {
    id: 'mfg_defects',
    label: '6M Manufacturing: High Defect Rate',
    problem: 'High Assembly Defect Rate',
    template: '6M',
    bones: [
      { category: 'Man (People)', causes: [{ text: 'Insufficient training', subs: ['No SOP onboarding'] }, { text: 'Operator fatigue', subs: ['Overtime shifts'] }] },
      { category: 'Machine', causes: [{ text: 'Worn tooling', subs: ['Missed PM schedule'] }, { text: 'Spindle vibration', subs: [] }] },
      { category: 'Method', causes: [{ text: 'Unclear torque spec', subs: [] }, { text: 'Manual inspection', subs: ['Subjective pass/fail'] }] },
      { category: 'Material', causes: [{ text: 'Batch variance', subs: ['Alternate vendor'] }, { text: 'Moisture exposure', subs: [] }] },
      { category: 'Measurement', causes: [{ text: 'Uncalibrated gauges', subs: ['Expired cert'] }] },
      { category: 'Mother Nature', causes: [{ text: 'Shop floor humidity', subs: ['HVAC drift'] }] },
    ],
  },
  {
    id: 'service_delay',
    label: '4S Service: Slow Order Fulfillment',
    problem: 'Late Customer Order Delivery',
    template: '4S',
    bones: [
      { category: 'Surroundings', causes: [{ text: 'Congested staging bay', subs: ['Narrow aisles'] }] },
      { category: 'Suppliers', causes: [{ text: 'Late inbound carriers', subs: ['No SLA penalty'] }] },
      { category: 'Systems', causes: [{ text: 'ERP sync lag', subs: ['Batch nightly run'] }, { text: 'Label printer jam', subs: [] }] },
      { category: 'Skills', causes: [{ text: 'Cross-training gaps', subs: ['Single packer'] }] },
    ],
  },
];

const BONE_COLORS = [
  'var(--viz-series-1)',
  'var(--viz-series-2)',
  'var(--viz-series-3)',
  'var(--viz-series-5)',
  'var(--viz-series-6)',
  'var(--viz-series-4)',
];

const FishboneVisual = () => {
  const [selectedPreset, setSelectedPreset] = useState(PRESETS[0].id);
  const [problem, setProblem] = useState(PRESETS[0].problem);
  const [bones, setBones] = useState(PRESETS[0].bones);
  const [importError, setImportError] = useState('');

  const applyPreset = (id) => {
    const p = PRESETS.find((item) => item.id === id);
    if (!p) return;
    setSelectedPreset(p.id);
    setProblem(p.problem);
    setBones(p.bones.map((b) => ({ ...b, causes: b.causes.map((c) => ({ ...c, subs: [...(c.subs || [])] })) })));
    setImportError('');
  };

  const applyTemplate = (tplKey) => {
    const cats = TEMPLATES[tplKey] || [];
    setBones(
      cats.map((category, idx) => ({
        category,
        causes: bones[idx]?.causes || [{ text: 'Primary Cause', subs: ['Sub-cause'] }],
      }))
    );
  };

  const handleRandomize = () => {
    const pick = PRESETS[Math.floor(Math.random() * PRESETS.length)];
    applyPreset(pick.id);
  };

  const handleImportConfig = (imported) => {
    setImportError('');
    const cfg = imported.kind === 'VISUAL_CONFIG' ? imported.config : imported.payload;
    if (cfg && typeof cfg.problem === 'string' && Array.isArray(cfg.bones)) {
      setProblem(cfg.problem);
      setBones(cfg.bones);
    } else {
      setImportError('JSON file does not contain valid Fishbone problem & category bones.');
    }
  };

  const W = 1280;
  const H = 640;
  const spineY = 320;
  const spineLeft = 210;
  const spineRight = 1050;
  const headX = 1050;

  const clipText = (txt, maxLen) => {
    const s = String(txt || '').trim();
    return s.length > maxLen ? `${s.slice(0, Math.max(1, maxLen - 1)).trimEnd()}…` : s;
  };

  const topBones = bones.filter((_, i) => i % 2 === 0);
  const botBones = bones.filter((_, i) => i % 2 === 1);

  const renderRibGroup = (bone, idx, isTop, totalInSide) => {
    const col = BONE_COLORS[idx % BONE_COLORS.length];
    const spacing = (spineRight - spineLeft - 85) / Math.max(1, totalInSide);
    const joinX = spineLeft + 95 + idx * spacing;
    const tipX = joinX - 64;
    const tipY = isTop ? 76 : H - 76;

    return (
      <g key={`${isTop ? 'T' : 'B'}-${idx}`}>
        {/* Main diagonal rib */}
        <line x1={tipX} y1={tipY} x2={joinX} y2={spineY} stroke={col} strokeWidth="3" strokeLinecap="round" />

        {/* Category Box */}
        <rect
          x={tipX - 70}
          y={isTop ? tipY - 32 : tipY + 6}
          width="140"
          height="26"
          rx="5"
          fill="var(--viz-node-bg)"
          stroke={col}
          strokeWidth="2"
        />
        <text
          x={tipX}
          y={isTop ? tipY - 15 : tipY + 23}
          fill={col}
          fontSize="11.5"
          fontWeight="800"
          textAnchor="middle"
        >
          {clipText(bone.category, 18)}
        </text>

        {/* Primary Horizontal Cause Twigs */}
        {(bone.causes || []).slice(0, 3).map((cause, cIdx) => {
          const t = (cIdx + 1) / (Math.min(3, bone.causes.length) + 1);
          const ry = tipY + (spineY - tipY) * t;
          const rx = tipX + (joinX - tipX) * t;
          const branchLeftX = rx - 62;

          return (
            <g key={`c-${cIdx}`}>
              <line x1={branchLeftX} y1={ry} x2={rx} y2={ry} stroke={col} strokeWidth="1.8" />
              <text
                x={branchLeftX - 6}
                y={ry + 4}
                fill="var(--text-main)"
                fontSize="10.2"
                fontWeight="700"
                textAnchor="end"
              >
                {clipText(cause.text, 22)}
              </text>

              {/* Sub-causes */}
              {(cause.subs || []).slice(0, 2).map((sub, sIdx) => {
                const sx = branchLeftX + 18 + sIdx * 28;
                const syEnd = isTop ? ry - 16 : ry + 16;
                return (
                  <g key={`s-${sIdx}`}>
                    <line x1={sx - 8} y1={syEnd} x2={sx} y2={ry} stroke={col} strokeWidth="1.2" strokeOpacity="0.8" />
                    <text
                      x={sx - 11}
                      y={isTop ? syEnd - 4 : syEnd + 11}
                      fill="var(--text-dim)"
                      fontSize="8.8"
                      textAnchor="end"
                    >
                      {clipText(sub, 19)}
                    </text>
                  </g>
                );
              })}
            </g>
          );
        })}
      </g>
    );
  };

  const renderSvg = () => (
    <g>
      {/* Main Horizontal Spine */}
      <line x1={spineLeft} y1={spineY} x2={spineRight} y2={spineY} stroke="var(--viz-axis)" strokeWidth="4.5" strokeLinecap="round" />
      <polygon points={`${spineRight},${spineY - 8} ${spineRight + 14},${spineY} ${spineRight},${spineY + 8}`} fill="var(--viz-axis)" />

      {/* Fish Head (Effect / Problem) */}
      <rect
        x={headX + 12}
        y={spineY - 58}
        width="186"
        height="116"
        rx="12"
        fill="var(--error-bg)"
        stroke="var(--viz-critical)"
        strokeWidth="3"
      />
      <text x={headX + 105} y={spineY - 32} fill="var(--error-text)" fontSize="10" fontWeight="800" textAnchor="middle" letterSpacing="1.5">
        EFFECT / PROBLEM
      </text>
      {problem
        .split(/\s+/)
        .reduce(
          (lines, word) => {
            const cur = lines[lines.length - 1];
            if ((cur + ' ' + word).trim().length <= 18) {
              lines[lines.length - 1] = (cur + ' ' + word).trim();
            } else {
              lines.push(word);
            }
            return lines;
          },
          ['']
        )
        .slice(0, 4)
        .map((line, i) => (
          <text
            key={i}
            x={headX + 105}
            y={spineY - 6 + i * 18}
            fill="var(--text-main)"
            fontSize="13"
            fontWeight="800"
            textAnchor="middle"
          >
            {line}
          </text>
        ))}

      {/* Top & Bottom Ribs */}
      {topBones.map((b, i) => renderRibGroup(b, i, true, topBones.length))}
      {botBones.map((b, i) => renderRibGroup(b, i, false, botBones.length))}
    </g>
  );

  return (
    <VisualEditorLayout
      controlsTitle="FISHBONE CONTROLS"
      presets={PRESETS}
      selectedPreset={selectedPreset}
      onSelectPreset={applyPreset}
      onRandomize={handleRandomize}
      onReset={() => applyPreset(selectedPreset)}
      errorMsg={importError}
      controlsContent={
        <>
          <div className="visual-control-group">
            <div className="visual-control-label">PROBLEM / EFFECT STATEMENT</div>
            <input
              type="text"
              value={problem}
              onChange={(e) => setProblem(e.target.value)}
              className="pill-input"
              style={{ width: '100%' }}
            />
            <div className="visual-control-label" style={{ marginTop: '6px' }}>CATEGORY TEMPLATE</div>
            <div className="visual-action-row">
              {Object.keys(TEMPLATES).map((tpl) => (
                <button key={tpl} type="button" className="viz-toolbar-btn" onClick={() => applyTemplate(tpl)}>
                  {tpl}
                </button>
              ))}
              {bones.length < 8 && (
                <button
                  type="button"
                  className="viz-toolbar-btn"
                  onClick={() => setBones((prev) => [...prev, { category: `Category ${prev.length + 1}`, causes: [{ text: 'Cause', subs: [] }] }])}
                >
                  + BONE
                </button>
              )}
            </div>
          </div>

          {bones.map((b, bIdx) => (
            <div key={bIdx} className="visual-control-group">
              <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                <input
                  type="text"
                  value={b.category}
                  onChange={(e) =>
                    setBones((prev) => prev.map((item, i) => (i === bIdx ? { ...item, category: e.target.value } : item)))
                  }
                  className="pill-input"
                  style={{ flex: 1, fontWeight: 700 }}
                />
                <button
                  type="button"
                  className="viz-toolbar-btn"
                  onClick={() =>
                    setBones((prev) =>
                      prev.map((item, i) =>
                        i === bIdx ? { ...item, causes: [...item.causes, { text: 'New Cause', subs: [] }] } : item
                      )
                    )
                  }
                >
                  + CAUSE
                </button>
                <button
                  type="button"
                  className="viz-toolbar-btn"
                  disabled={bones.length <= 2}
                  onClick={() => setBones((prev) => prev.filter((_, i) => i !== bIdx))}
                >
                  ×
                </button>
              </div>
              {b.causes.map((c, cIdx) => (
                <div key={cIdx} style={{ display: 'flex', flexDirection: 'column', gap: '3px', paddingLeft: '8px' }}>
                  <div style={{ display: 'flex', gap: '4px' }}>
                    <input
                      type="text"
                      value={c.text}
                      onChange={(e) =>
                        setBones((prev) =>
                          prev.map((item, i) =>
                            i === bIdx
                              ? { ...item, causes: item.causes.map((cs, ci) => (ci === cIdx ? { ...cs, text: e.target.value } : cs)) }
                              : item
                          )
                        )
                      }
                      className="pill-input"
                      style={{ flex: 1, fontSize: '0.75rem' }}
                    />
                    <button
                      type="button"
                      className="viz-toolbar-btn"
                      onClick={() =>
                        setBones((prev) =>
                          prev.map((item, i) =>
                            i === bIdx
                              ? { ...item, causes: item.causes.filter((_, ci) => ci !== cIdx) }
                              : item
                          )
                        )
                      }
                    >
                      ×
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ))}
        </>
      }
      canvasContent={
        <DiagramCanvas
          title="ISHIKAWA FISHBONE (CAUSE & EFFECT) DIAGRAM"
          moduleId="fishbone"
          exportPrefix="pod_fishbone"
          viewBoxWidth={W}
          viewBoxHeight={H}
          statusBadge={`${bones.length} CATEGORIES`}
          statusVariant="optimal"
          showGridToggle={false}
          configData={{ problem, bones }}
          onImportConfig={handleImportConfig}
          onImportError={setImportError}
          legendItems={[
            { label: 'Effect / Problem Head', color: 'var(--viz-critical)' },
            { label: 'Cause Category Ribs', color: 'var(--viz-series-1)' },
          ]}
        >
          {renderSvg}
        </DiagramCanvas>
      }
    />
  );
};

export default FishboneVisual;
