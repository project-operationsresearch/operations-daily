import React from 'react';
import OR2ResultsShell from './OR2ResultsShell';
import MathText from '../../common/MathText';
import { FractionValue } from '../SimplexTableau';
import { exportModelToJSON, exportAhpToCSV } from '../../../services/exportService';

const ConsistencyBadge = ({ analysis, label }) => {
  if (!analysis) return null;
  const isPair = analysis.n <= 2;
  const ok = analysis.isConsistent;
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '6px',
        padding: '6px 12px',
        borderRadius: '6px',
        fontSize: '0.78rem',
        fontWeight: 800,
        letterSpacing: '0.07em',
        backgroundColor: ok ? 'var(--surface-highlight)' : 'var(--error-bg)',
        color: ok ? 'var(--viz-optimal)' : 'var(--error-text)',
        border: `1px solid ${ok ? 'var(--viz-optimal)' : 'var(--error-border)'}`,
      }}
    >
      {label && <span>{label}:</span>}
      <span>
        CR = {analysis.cr.toFixed(4)} {isPair ? '(n ≤ 2, RI = 0)' : ok ? '< 0.10' : '≥ 0.10'}
      </span>
      <span>{ok ? '✔ CONSISTENT' : '⚠ INCONSISTENT — REVISE JUDGMENTS'}</span>
    </div>
  );
};

const PairwiseDisplayTable = ({ analysis, caption }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
    {caption && (
      <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-dim)', letterSpacing: '0.08em' }}>
        <MathText text={caption} />
      </div>
    )}
    <div className="solver-table-wrapper">
      <table className="solver-table-full">
        <thead>
          <tr>
            <th>ITEM</th>
            {analysis.labels.map((lbl, j) => (
              <th key={j}>{lbl}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {analysis.matrix.map((row, i) => (
            <tr key={i}>
              <td style={{ fontWeight: 700 }}>{analysis.labels[i]}</td>
              {row.map((val, j) => (
                <td
                  key={j}
                  style={
                    i === j
                      ? { backgroundColor: 'var(--surface-highlight)', fontWeight: 700 }
                      : undefined
                  }
                >
                  <FractionValue value={val} />
                </td>
              ))}
            </tr>
          ))}
          <tr style={{ backgroundColor: 'var(--surface-subtle)', fontWeight: 800 }}>
            <td>
              <MathText text="COL SUM (Σ a_ij)" />
            </td>
            {analysis.colSums.map((sum, j) => (
              <td key={j}>
                <FractionValue value={sum} />
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  </div>
);

const AhpResults = ({ results, onReset }) => {
  return (
    <OR2ResultsShell
      results={results}
      onReset={onReset}
      onExportJSON={() => exportModelToJSON(results, 'ahp_analysis')}
      onExportCSV={() => exportAhpToCSV(results, 'ahp_analysis')}
      preserveProseDecimals
      renderStep={(step) => {
        if (step.type === 'GIVEN') {
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="solver-info-box" style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div>
                  <strong>GOAL:</strong> {step.goal}
                </div>
                <div>
                  <strong>SCOPE:</strong>{' '}
                  {step.scope === 'FULL_HIERARCHY'
                    ? `FULL 3-LEVEL HIERARCHY (${step.criteriaAnalysis.n} criteria × ${step.alternativeAnalyses[0]?.n || 0} alternatives)`
                    : `CRITERIA WEIGHTS ONLY (${step.criteriaAnalysis.n} criteria)`}
                </div>
              </div>

              <PairwiseDisplayTable
                analysis={step.criteriaAnalysis}
                caption="CRITERIA PAIRWISE COMPARISON MATRIX (A) — reciprocal entries a_ji = 1 / a_ij"
              />

              {step.scope === 'FULL_HIERARCHY' &&
                step.alternativeAnalyses.map((aa) => (
                  <PairwiseDisplayTable
                    key={aa.criterionIndex}
                    analysis={aa}
                    caption={`ALTERNATIVES UNDER "${aa.criterionLabel.toUpperCase()}"`}
                  />
                ))}
            </div>
          );
        }

        if (step.type === 'CRITERIA_NORMALIZATION') {
          const a = step.analysis;
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <PairwiseDisplayTable analysis={a} caption="MATRIX (A) WITH COLUMN SUMS" />

              <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-dim)', letterSpacing: '0.08em' }}>
                <MathText text="NORMALIZED MATRIX (N: n_ij = a_ij / Σ_k a_kj) & PRIORITY VECTOR (w_i)" />
              </div>
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead>
                    <tr>
                      <th>CRITERION</th>
                      {a.labels.map((lbl, j) => (
                        <th key={j}>{lbl}</th>
                      ))}
                      <th>
                        <MathText text="PRIORITY w_i" />
                      </th>
                      <th>% SHARE</th>
                      <th>GEO MEAN CHECK</th>
                    </tr>
                  </thead>
                  <tbody>
                    {a.normalizedMatrix.map((row, i) => (
                      <tr key={i}>
                        <td style={{ fontWeight: 700 }}>{a.labels[i]}</td>
                        {row.map((val, j) => (
                          <td key={j}>
                            <FractionValue value={val} />
                          </td>
                        ))}
                        <td style={{ fontWeight: 800, backgroundColor: 'var(--surface-highlight)' }}>
                          <FractionValue value={a.weights[i]} />
                        </td>
                        <td style={{ fontWeight: 700 }}>{(a.weights[i] * 100).toFixed(2)}%</td>
                        <td>
                          <FractionValue value={a.geoWeights[i]} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        }

        if (step.type === 'CRITERIA_CONSISTENCY') {
          const a = step.analysis;
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead>
                    <tr>
                      <th>CRITERION</th>
                      <th>
                        <MathText text="WEIGHT w_i" />
                      </th>
                      <th>
                        <MathText text="WEIGHTED SUM (Aw)_i" />
                      </th>
                      <th>
                        <MathText text="CONSISTENCY (Aw)_i / w_i" />
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {a.labels.map((lbl, i) => (
                      <tr key={i}>
                        <td style={{ fontWeight: 700 }}>{lbl}</td>
                        <td>
                          <FractionValue value={a.weights[i]} />
                        </td>
                        <td>
                          <FractionValue value={a.weightedSum[i]} />
                        </td>
                        <td style={{ fontWeight: 700 }}>
                          <FractionValue value={a.consistencyVector[i]} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div
                className="solver-info-box"
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                  gap: '10px',
                }}
              >
                <div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)', fontWeight: 700 }}>
                    <MathText text="PRINCIPAL EIGENVALUE (λ_max)" />
                  </div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 800 }}>
                    <FractionValue value={a.lambdaMax} /> ({a.lambdaMax.toFixed(4)})
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)', fontWeight: 700 }}>
                    <MathText text="CONSISTENCY INDEX (CI)" />
                  </div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 800 }}>{a.ci.toFixed(4)}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)', fontWeight: 700 }}>
                    <MathText text={`RANDOM INDEX (RI, n=${a.n})`} />
                  </div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 800 }}>{a.ri.toFixed(2)}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-dim)', fontWeight: 700 }}>
                    <MathText text="CONSISTENCY RATIO (CR)" />
                  </div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 800 }}>{a.cr.toFixed(4)}</div>
                </div>
              </div>

              <div>
                <ConsistencyBadge analysis={a} label="CRITERIA MATRIX" />
              </div>

              <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', letterSpacing: '0.04em' }}>
                <MathText text="Formula: CI = (λ_max − n) / (n − 1)  ;  CR = CI / RI.  Saaty accepts pairwise judgments when CR < 0.10 (automatically consistent for n ≤ 2 where RI = 0)." />
              </div>
            </div>
          );
        }

        if (step.type === 'ALT_MATRICES') {
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {step.alternativeAnalyses.map((aa) => (
                <div
                  key={aa.criterionIndex}
                  style={{
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '8px',
                    padding: '12px',
                    backgroundColor: 'var(--surface-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '8px',
                    }}
                  >
                    <div style={{ fontWeight: 800, fontSize: '0.86rem', letterSpacing: '0.08em' }}>
                      CRITERION: {aa.criterionLabel.toUpperCase()} (w = {(aa.criterionWeight * 100).toFixed(2)}%)
                    </div>
                    <ConsistencyBadge analysis={aa} />
                  </div>

                  <div className="solver-table-wrapper">
                    <table className="solver-table-full">
                      <thead>
                        <tr>
                          <th>ALTERNATIVE</th>
                          {aa.labels.map((lbl, j) => (
                            <th key={j}>{lbl}</th>
                          ))}
                          <th>LOCAL PRIORITY</th>
                          <th>%</th>
                          <th>
                            <MathText text="λ_max" />
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {aa.labels.map((lbl, i) => (
                          <tr key={i}>
                            <td style={{ fontWeight: 700 }}>{lbl}</td>
                            {aa.matrix[i].map((val, j) => (
                              <td key={j}>
                                <FractionValue value={val} />
                              </td>
                            ))}
                            <td style={{ fontWeight: 800, backgroundColor: 'var(--surface-highlight)' }}>
                              <FractionValue value={aa.weights[i]} />
                            </td>
                            <td style={{ fontWeight: 700 }}>{(aa.weights[i] * 100).toFixed(2)}%</td>
                            <td>{i === 0 ? aa.lambdaMax.toFixed(4) : '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          );
        }

        if (step.type === 'FINAL_WEIGHTS') {
          const a = step.analysis;
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div
                className="solver-info-box"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '10px',
                }}
              >
                <div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', fontWeight: 700 }}>
                    HIGHEST PRIORITY CRITERION
                  </div>
                  <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--viz-optimal)' }}>
                    #1 {step.optimalCriterion.label} — {(step.optimalCriterion.weight * 100).toFixed(2)}%
                  </div>
                </div>
                <ConsistencyBadge analysis={a} label="CRITERIA" />
              </div>

              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead>
                    <tr>
                      <th>RANK</th>
                      <th>CRITERION</th>
                      <th>
                        <MathText text="PRIORITY WEIGHT w_i" />
                      </th>
                      <th>PERCENT SHARE</th>
                      <th>GEO MEAN CHECK</th>
                      <th>RELATIVE BAR</th>
                    </tr>
                  </thead>
                  <tbody>
                    {a.ranked.map((row) => {
                      const isTop = row.rank === 1;
                      return (
                        <tr
                          key={row.index}
                          style={isTop ? { backgroundColor: 'var(--surface-highlight)', fontWeight: 800 } : undefined}
                        >
                          <td>#{row.rank}</td>
                          <td style={{ fontWeight: 700 }}>{row.label}</td>
                          <td>
                            <FractionValue value={row.weight} />
                          </td>
                          <td>{row.pct.toFixed(2)}%</td>
                          <td>
                            <FractionValue value={row.geoWeight} />
                          </td>
                          <td style={{ minWidth: '140px' }}>
                            <div
                              style={{
                                width: '100%',
                                height: '12px',
                                backgroundColor: 'var(--surface-subtle)',
                                border: '1px solid var(--border-subtle)',
                                borderRadius: '4px',
                                overflow: 'hidden',
                              }}
                            >
                              <div
                                style={{
                                  width: `${Math.min(100, Math.max(2, row.pct))}%`,
                                  height: '100%',
                                  backgroundColor: isTop ? 'var(--viz-optimal)' : 'var(--viz-series-2)',
                                }}
                              />
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          );
        }

        if (step.type === 'SYNTHESIS') {
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div
                className="solver-info-box"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '10px',
                }}
              >
                <div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-dim)', fontWeight: 700 }}>
                    OPTIMAL ALTERNATIVE
                  </div>
                  <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--viz-optimal)' }}>
                    #1 {step.optimalAlternative.label} — {(step.optimalAlternative.globalScore * 100).toFixed(2)}%
                  </div>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  <ConsistencyBadge analysis={step.criteriaResult} label="CRITERIA" />
                  {step.alternativeAnalyses.map((aa) => (
                    <ConsistencyBadge key={aa.criterionIndex} analysis={aa} label={aa.criterionLabel} />
                  ))}
                </div>
              </div>

              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead>
                    <tr>
                      <th>RANK</th>
                      <th>ALTERNATIVE</th>
                      {step.criteriaLabels.map((cl, idx) => (
                        <th key={idx}>
                          {cl} ({(step.criteriaWeights[idx] * 100).toFixed(1)}%)
                        </th>
                      ))}
                      <th>
                        <MathText text="GLOBAL SCORE S_a" />
                      </th>
                      <th>%</th>
                      <th>STATUS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {step.finalRanking.map((row) => {
                      const isTop = row.rank === 1;
                      return (
                        <tr
                          key={row.index}
                          style={isTop ? { backgroundColor: 'var(--surface-highlight)', fontWeight: 800 } : undefined}
                        >
                          <td>#{row.rank}</td>
                          <td style={{ fontWeight: 700 }}>{row.label}</td>
                          {row.contributions.map((contrib, cIdx) => (
                            <td key={cIdx} title={`Local priority: ${(row.localWeights[cIdx] * 100).toFixed(2)}%`}>
                              <FractionValue value={contrib} />
                            </td>
                          ))}
                          <td style={{ fontWeight: 800 }}>
                            <FractionValue value={row.globalScore} />
                          </td>
                          <td style={{ fontWeight: 800 }}>{row.pct.toFixed(2)}%</td>
                          <td>{isTop ? '✔ OPTIMAL' : `#${row.rank}`}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-dim)', letterSpacing: '0.08em' }}>
                  FINAL GLOBAL PRIORITY VISUALIZATION
                </div>
                {step.finalRanking.map((row) => {
                  const isTop = row.rank === 1;
                  return (
                    <div key={row.index} style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                      <div style={{ width: '150px', fontSize: '0.82rem', fontWeight: isTop ? 800 : 600 }}>
                        #{row.rank} {row.label}
                      </div>
                      <div
                        style={{
                          flex: '1 1 180px',
                          height: '16px',
                          backgroundColor: 'var(--surface-subtle)',
                          border: '1px solid var(--border-subtle)',
                          borderRadius: '4px',
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            width: `${Math.min(100, Math.max(2, row.pct))}%`,
                            height: '100%',
                            backgroundColor: isTop ? 'var(--viz-optimal)' : 'var(--viz-series-2)',
                          }}
                        />
                      </div>
                      <div style={{ width: '72px', textAlign: 'right', fontSize: '0.82rem', fontWeight: 800 }}>
                        {row.pct.toFixed(2)}%
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        }

        return null;
      }}
    />
  );
};

export default AhpResults;
