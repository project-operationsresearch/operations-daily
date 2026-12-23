import React from 'react';
import OR2ResultsShell from '../or2/OR2ResultsShell';
import MathText from '../../common/MathText';
import { FractionValue } from '../SimplexTableau';
import { exportModelToJSON, exportSixSigmaToCSV } from '../../../services/exportService';

const StatusPill = ({ ok, warning = false, text }) => {
  const bg = ok ? 'var(--surface-highlight)' : warning ? 'var(--surface-subtle)' : 'var(--error-bg)';
  const fg = ok ? 'var(--viz-optimal)' : warning ? 'var(--viz-warning)' : 'var(--error-text)';
  const bd = ok ? 'var(--viz-optimal)' : warning ? 'var(--viz-warning)' : 'var(--error-border)';
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '5px 12px',
        borderRadius: '6px',
        fontSize: '0.78rem',
        fontWeight: 800,
        letterSpacing: '0.07em',
        backgroundColor: bg,
        color: fg,
        border: `1px solid ${bd}`,
      }}
    >
      {text}
    </span>
  );
};

const SixSigmaResults = ({ results, onReset }) => {
  return (
    <OR2ResultsShell
      results={results}
      onReset={onReset}
      onExportJSON={() => exportModelToJSON(results, 'six_sigma_doe')}
      onExportCSV={() => exportSixSigmaToCSV(results, 'six_sigma_doe')}
      preserveProseDecimals
      renderStep={(step) => {
        if (step.type === 'GIVEN') {
          if (results.mode === 'HYPOTHESIS_ANOVA') {
            return (
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead>
                    <tr>
                      <th>GROUP / SAMPLE</th>
                      <th>n</th>
                      <th>MEAN (x̄)</th>
                      <th>STD DEV (s)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(step.groups || []).map((g) => (
                      <tr key={g.label}>
                        <td style={{ fontWeight: 700 }}>{g.label}</td>
                        <td>{g.n}</td>
                        <td><FractionValue value={g.mean} /></td>
                        <td><FractionValue value={g.stdDev} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }

          if (results.mode === 'GAGE_RR') {
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div className="solver-table-wrapper">
                  <table className="solver-table-full">
                    <thead>
                      <tr><th>OPERATOR</th><th>MEAN (x̄)</th><th>AVG RANGE (R̄)</th></tr>
                    </thead>
                    <tbody>
                      {(step.operatorSummary || []).map((op) => (
                        <tr key={op.operator}>
                          <td style={{ fontWeight: 700 }}>{op.operator}</td>
                          <td><FractionValue value={op.mean} /></td>
                          <td><FractionValue value={op.avgRange} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' }}>
                  <div className="solver-kpi-card"><span className="solver-kpi-label">R̄̄ (AVG RANGE)</span><span className="solver-kpi-value">{step.rBarBar}</span></div>
                  <div className="solver-kpi-card"><span className="solver-kpi-label"><MathText text="X_{DIFF} (OP SPREAD)" /></span><span className="solver-kpi-value">{step.xDiff}</span></div>
                  <div className="solver-kpi-card"><span className="solver-kpi-label"><MathText text="R_{P} (PART RANGE)" /></span><span className="solver-kpi-value">{step.rPart}</span></div>
                </div>
              </div>
            );
          }

          // DOE GIVEN
          return (
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead>
                  <tr>
                    <th>RUN</th>
                    <th>CODE</th>
                    <th>{step.factorNames?.[0] || 'A'}</th>
                    <th>{step.factorNames?.[1] || 'B'}</th>
                    {step.numFactors === 3 && <th>{step.factorNames?.[2] || 'C'}</th>}
                    {Array.from({ length: step.replicates || 1 }).map((_, rIdx) => (
                      <th key={rIdx}>REP {rIdx + 1}</th>
                    ))}
                    <th>MEAN (ȳ)</th>
                  </tr>
                </thead>
                <tbody>
                  {(step.runs || []).map((r) => (
                    <tr key={r.run}>
                      <td>{r.run}</td>
                      <td style={{ fontWeight: 700 }}>{r.label}</td>
                      <td>{r.A > 0 ? '+1' : '-1'}</td>
                      <td>{r.B > 0 ? '+1' : '-1'}</td>
                      {step.numFactors === 3 && <td>{r.C > 0 ? '+1' : '-1'}</td>}
                      {r.responses.map((y, idx) => (
                        <td key={idx}>{y}</td>
                      ))}
                      <td style={{ fontWeight: 800, backgroundColor: 'var(--surface-highlight)' }}>{r.mean}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (step.type === 'TEST_COMPUTATION') {
          const m = step.metrics;
          return (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))', gap: '10px' }}>
              <div className="solver-kpi-card"><span className="solver-kpi-label">t-STATISTIC</span><span className="solver-kpi-value">{m.tStat}</span></div>
              <div className="solver-kpi-card"><span className="solver-kpi-label">CRITICAL t (α={m.alpha})</span><span className="solver-kpi-value">{m.tCritLabel}</span></div>
              <div className="solver-kpi-card"><span className="solver-kpi-label">p-VALUE</span><span className="solver-kpi-value">{m.pValue}</span></div>
              <div className="solver-kpi-card"><span className="solver-kpi-label">DEGREES OF FREEDOM</span><span className="solver-kpi-value">{m.df}</span></div>
              <div className="solver-kpi-card"><span className="solver-kpi-label">STD ERROR (SE)</span><span className="solver-kpi-value">{m.se}</span></div>
              <div className="solver-kpi-card"><span className="solver-kpi-label">{Math.round((1 - m.alpha) * 100)}% CONF. INTERVAL</span><span className="solver-kpi-value">[{m.ciLow}, {m.ciHigh}]</span></div>
            </div>
          );
        }

        if (step.type === 'ANOVA_TABLE') {
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead>
                    <tr>
                      <th>SOURCE</th>
                      <th>SS</th>
                      <th>df</th>
                      <th>MS</th>
                      <th>F</th>
                      <th>p-VALUE</th>
                      <th><MathText text="F_{crit}" /></th>
                    </tr>
                  </thead>
                  <tbody>
                    {step.rows.map((r) => (
                      <tr key={r.source} style={r.source === 'Between Groups' ? { background: 'var(--surface-highlight)', fontWeight: 700 } : undefined}>
                        <td style={{ fontWeight: 700 }}>{r.source}</td>
                        <td>{r.ss}</td>
                        <td>{r.df}</td>
                        <td>{r.ms}</td>
                        <td style={{ fontWeight: 800 }}>{r.f}</td>
                        <td style={{ fontWeight: 800 }}>{r.pValue}</td>
                        <td>{r.fCrit}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-dim)', fontWeight: 700 }}>
                <MathText text={`Model R² (Variance Explained by Group Factor): ${step.rSquaredPct}%`} />
              </div>
            </div>
          );
        }

        if (step.type === 'GAGE_RR_TABLE') {
          return (
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead>
                  <tr>
                    <th>SOURCE</th>
                    <th>STD DEV (σ)</th>
                    <th>STUDY VAR (6σ)</th>
                    <th>% STUDY VAR</th>
                    {step.hasTolerance && <th>% TOLERANCE</th>}
                  </tr>
                </thead>
                <tbody>
                  {step.components.map((c) => {
                    const isGrr = c.source.includes('Total Gage R&R');
                    return (
                      <tr key={c.source} style={isGrr ? { background: 'var(--surface-highlight)', fontWeight: 800 } : undefined}>
                        <td style={{ fontWeight: 700 }}>{c.source}</td>
                        <td>{c.stdDev}</td>
                        <td>{c.studyVar6s}</td>
                        <td style={{ fontWeight: 800 }}>{c.pctStudyVar}%</td>
                        {step.hasTolerance && <td>{c.pctTolerance !== null ? `${c.pctTolerance}%` : '—'}</td>}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          );
        }

        if (step.type === 'DOE_EFFECTS_TABLE') {
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead>
                    <tr>
                      <th>TERM</th>
                      <th>EFFECT NAME</th>
                      <th>EFFECT</th>
                      <th>CODED COEFF (b)</th>
                      <th>SS</th>
                      <th>% CONTRIB.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {step.effects.map((e) => (
                      <tr key={e.code} style={e.isSignificant ? { background: 'var(--surface-highlight)', fontWeight: 700 } : undefined}>
                        <td style={{ fontWeight: 800 }}>{e.code}</td>
                        <td>{e.label}</td>
                        <td>{e.effect}</td>
                        <td>{e.coeff}</td>
                        <td>{e.ss}</td>
                        <td style={{ fontWeight: 800 }}>{e.pctContribution}%</td>
                      </tr>
                    ))}
                    <tr style={{ backgroundColor: 'var(--surface-subtle)' }}>
                      <td style={{ fontWeight: 700 }}>Error</td>
                      <td>Pure Replicate Error</td>
                      <td>—</td>
                      <td>—</td>
                      <td>{step.ssError}</td>
                      <td>{step.ssErrorPct}%</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          );
        }

        // FINAL_ANSWER
        if (results.mode === 'HYPOTHESIS_ANOVA') {
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <StatusPill ok={!step.reject} warning={step.reject} text={step.verdict} />
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '10px' }}>
                <div className="solver-kpi-card"><span className="solver-kpi-label">{step.statLabel}</span><span className="solver-kpi-value">{step.statValue}</span></div>
                <div className="solver-kpi-card"><span className="solver-kpi-label">CRITICAL VALUE</span><span className="solver-kpi-value">{step.critValue}</span></div>
                <div className="solver-kpi-card"><span className="solver-kpi-label">p-VALUE (α={step.alpha})</span><span className="solver-kpi-value">{step.pValue}</span></div>
                {step.ciText && <div className="solver-kpi-card"><span className="solver-kpi-label">CONFIDENCE INTERVAL</span><span className="solver-kpi-value">{step.ciText}</span></div>}
                {step.rSquaredPct !== undefined && <div className="solver-kpi-card"><span className="solver-kpi-label">R² EXPLAINED</span><span className="solver-kpi-value">{step.rSquaredPct}%</span></div>}
              </div>
            </div>
          );
        }

        if (results.mode === 'GAGE_RR') {
          const isOk = step.pctGRR < 10;
          const isWarn = step.pctGRR >= 10 && step.pctGRR <= 30;
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <StatusPill ok={isOk} warning={isWarn} text={step.aiagVerdict} />
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))', gap: '10px' }}>
                <div className="solver-kpi-card"><span className="solver-kpi-label">%GRR (STUDY VAR)</span><span className="solver-kpi-value">{step.pctGRR}%</span></div>
                {step.pctTolGRR !== null && <div className="solver-kpi-card"><span className="solver-kpi-label">%GRR (TOLERANCE)</span><span className="solver-kpi-value">{step.pctTolGRR}%</span></div>}
                <div className="solver-kpi-card"><span className="solver-kpi-label">DISTINCT CATEGORIES (ndc)</span><span className="solver-kpi-value">{step.ndc} {step.ndc >= 5 ? '✔' : '(≥5 req.)'}</span></div>
                <div className="solver-kpi-card"><span className="solver-kpi-label">GRR / PV / TV</span><span className="solver-kpi-value">{step.grr} / {step.pv} / {step.tv}</span></div>
              </div>
            </div>
          );
        }

        // DOE FINAL_ANSWER
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div className="solver-info-box">
              <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', fontWeight: 700 }}>CODED REGRESSION EQUATION</div>
              <div style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--viz-optimal)', marginTop: '4px' }}>
                {step.regressionEquation}
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: '10px' }}>
              <div className="solver-kpi-card">
                <span className="solver-kpi-label">OPTIMAL RUN ({step.objective})</span>
                <span className="solver-kpi-value">{step.optimalRun?.label} (ȳ = {step.optimalRun?.mean})</span>
              </div>
              <div className="solver-kpi-card">
                <span className="solver-kpi-label">TOP FACTOR / INTERACTION</span>
                <span className="solver-kpi-value">{step.topEffect?.code} ({step.topEffect?.pctContribution}% SS)</span>
              </div>
              {Object.entries(step.optimalSettings || {}).map(([code, lvl], idx) => (
                <div key={code} className="solver-kpi-card">
                  <span className="solver-kpi-label">{step.factorNames?.[idx] || code} ({code})</span>
                  <span className="solver-kpi-value">{lvl}</span>
                </div>
              ))}
            </div>
          </div>
        );
      }}
    />
  );
};

export default SixSigmaResults;
