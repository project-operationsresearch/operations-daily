import React from 'react';
import OR2ResultsShell from '../or2/OR2ResultsShell';
import { FractionValue } from '../SimplexTableau';
import { exportModelToJSON, exportCostBenefitToCSV } from '../../../services/exportService';

const CostBenefitResults = ({ results, onReset }) => {
  return (
    <OR2ResultsShell
      results={results}
      onReset={onReset}
      onExportJSON={() => exportModelToJSON(results, 'cost_benefit_analysis')}
      onExportCSV={() => exportCostBenefitToCSV(results, 'cost_benefit_analysis')}
      renderStep={(step) => {
        if (step.type === 'GIVEN') {
          if (step.alternatives) {
            return (
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead>
                    <tr>
                      <th>ALTERNATIVE</th>
                      <th>INITIAL COST (I₀)</th>
                      <th>ANNUAL BENEFIT</th>
                      <th>ANNUAL DISBENEFIT</th>
                      <th>ANNUAL O&M COST</th>
                      <th>SALVAGE VALUE</th>
                    </tr>
                  </thead>
                  <tbody>
                    {step.alternatives.map((a) => (
                      <tr key={a.name}>
                        <td style={{ fontWeight: 700 }}>{a.name}</td>
                        <td><FractionValue value={a.initialCost} /></td>
                        <td><FractionValue value={a.annualBenefit} /></td>
                        <td><FractionValue value={a.annualDisbenefit} /></td>
                        <td><FractionValue value={a.annualOMCost} /></td>
                        <td><FractionValue value={a.salvageValue} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }

          return (
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead>
                  <tr>
                    <th>YEAR (t)</th>
                    <th>BENEFIT (Bₜ)</th>
                    <th>DISBENEFIT (Dₜ)</th>
                    <th>O&M COST</th>
                    <th>SALVAGE (S)</th>
                    <th>NET CASH FLOW</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style={{ fontWeight: 700 }}>Year 0</td>
                    <td>0</td>
                    <td>0</td>
                    <td><FractionValue value={step.initialInvestment} /></td>
                    <td>0</td>
                    <td style={{ fontWeight: 800 }}>-<FractionValue value={step.initialInvestment} /></td>
                  </tr>
                  {step.yearRows.map((r) => (
                    <tr key={r.year}>
                      <td style={{ fontWeight: 700 }}>Year {r.year}</td>
                      <td><FractionValue value={r.benefit} /></td>
                      <td><FractionValue value={r.disbenefit} /></td>
                      <td><FractionValue value={r.omCost} /></td>
                      <td><FractionValue value={r.salvage} /></td>
                      <td style={{ fontWeight: 700 }}><FractionValue value={r.netCashFlow} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (step.type === 'CASH_FLOW_SCHEDULE') {
          return (
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead>
                  <tr>
                    <th>YEAR</th>
                    <th>NET CASH FLOW</th>
                    <th>DISCOUNT FACTOR (1+r)⁻ᵗ</th>
                    <th>PRESENT VALUE NET CF</th>
                    <th>CUMULATIVE DISCOUNTED CF</th>
                  </tr>
                </thead>
                <tbody>
                  {step.yearRows.map((r) => (
                    <tr key={r.year}>
                      <td style={{ fontWeight: 700 }}>Year {r.year}</td>
                      <td><FractionValue value={r.netCashFlow} /></td>
                      <td><FractionValue value={r.discountFactor} /></td>
                      <td><FractionValue value={r.pvNetCashFlow} /></td>
                      <td style={{ fontWeight: 800 }}><FractionValue value={r.cumulativeDiscCF} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (step.type === 'STANDALONE_SCREENING') {
          return (
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead>
                  <tr>
                    <th>ORDER</th>
                    <th>ALTERNATIVE</th>
                    <th>PW OF NET BENEFITS</th>
                    <th>PW OF NET COSTS</th>
                    <th>NET PRESENT VALUE</th>
                    <th>CONVENTIONAL BCR</th>
                    <th>DO-NOTHING CHECK</th>
                  </tr>
                </thead>
                <tbody>
                  {step.evaluated.map((a, idx) => (
                    <tr key={a.name}>
                      <td>#{idx + 1}</td>
                      <td style={{ fontWeight: 800 }}>{a.name}</td>
                      <td><FractionValue value={a.pwNetBenefits} /></td>
                      <td><FractionValue value={a.pwCosts} /></td>
                      <td><FractionValue value={a.npv} /></td>
                      <td style={{ fontWeight: 800 }}>{a.bcr !== null ? <FractionValue value={a.bcr} /> : 'N/A'}</td>
                      <td style={{ fontWeight: 700 }}>{a.passesDoNothing ? 'PASS (BCR ≥ 1)' : 'ELIMINATED (BCR < 1)'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (step.type === 'INCREMENTAL_COMPARISONS') {
          return (
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead>
                  <tr>
                    <th>DEFENDER</th>
                    <th>CHALLENGER</th>
                    <th>ΔB (BENEFITS)</th>
                    <th>ΔC (COSTS)</th>
                    <th>INCREMENTAL ΔB / ΔC</th>
                    <th>PAIRWISE RATIONALE</th>
                  </tr>
                </thead>
                <tbody>
                  {step.comparisons.map((c, idx) => (
                    <tr key={idx}>
                      <td style={{ fontWeight: 700 }}>{c.defender}</td>
                      <td style={{ fontWeight: 700 }}>{c.challenger}</td>
                      <td><FractionValue value={c.deltaB} /></td>
                      <td><FractionValue value={c.deltaC} /></td>
                      <td style={{ fontWeight: 800 }}>
                        {c.incrementalBCR !== null ? <FractionValue value={c.incrementalBCR} /> : 'EQUAL COST'}
                      </td>
                      <td>{c.rationale}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (step.type === 'SENSITIVITY_SNAPSHOT') {
          const isInc = results.mode === 'INCREMENTAL_BCR';
          return (
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead>
                  <tr>
                    <th>DISCOUNT RATE</th>
                    {isInc ? <th>SELECTED ALTERNATIVE</th> : <th>ANNUAL WORTH (AW)</th>}
                    <th>NET PRESENT VALUE (NPV)</th>
                    <th>BENEFIT–COST RATIO</th>
                    {!isInc && (
                      <>
                        <th>PROFITABILITY INDEX</th>
                        <th>DECISION</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {step.sensitivity.map((s) => (
                    <tr key={s.ratePct} style={s.isBase ? { background: 'var(--surface-highlight)' } : undefined}>
                      <td style={{ fontWeight: 800 }}>
                        {s.ratePct}% {s.isBase ? '(BASE)' : ''}
                      </td>
                      {isInc ? (
                        <td style={{ fontWeight: 800 }}>{s.optimalAlternative}</td>
                      ) : (
                        <td><FractionValue value={s.annualWorth} /></td>
                      )}
                      <td><FractionValue value={s.npv} /></td>
                      <td style={{ fontWeight: 800 }}>
                        {isInc
                          ? s.bcr !== null
                            ? <FractionValue value={s.bcr} />
                            : 'N/A'
                          : s.conventionalBCR !== null
                          ? <FractionValue value={s.conventionalBCR} />
                          : 'N/A'}
                      </td>
                      {!isInc && (
                        <>
                          <td>{s.profitabilityIndex !== null ? <FractionValue value={s.profitabilityIndex} /> : 'N/A'}</td>
                          <td style={{ fontWeight: 800 }}>{s.decision}</td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        // FINAL_ANSWER
        if (results.mode === 'INCREMENTAL_BCR') {
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="solver-kpi-card">
                <span className="solver-kpi-label">RECOMMENDED MUTUALLY EXCLUSIVE ALTERNATIVE</span>
                <span className="solver-kpi-value">
                  {step.optimalAlternative}
                  {step.optimalSummary && ` · NPV = ${step.optimalSummary.npv} · BCR = ${step.optimalSummary.bcr}`}
                </span>
              </div>
              <div className="solver-info-box">
                <strong>DECISION RULE:</strong> Alternatives are screened against Do-Nothing (BCR ≥ 1.0) in ascending Present Worth of Cost order; increments must return ΔB / ΔC ≥ 1.0 to justify additional capital outlay.
              </div>
            </div>
          );
        }

        return (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: '10px' }}>
            <div className="solver-kpi-card">
              <span className="solver-kpi-label">DECISION VERDICT</span>
              <span className="solver-kpi-value">{step.decision}</span>
            </div>
            <div className="solver-kpi-card">
              <span className="solver-kpi-label">NET PRESENT VALUE (NPV)</span>
              <span className="solver-kpi-value"><FractionValue value={step.npv} /></span>
            </div>
            <div className="solver-kpi-card">
              <span className="solver-kpi-label">ANNUAL WORTH (AW)</span>
              <span className="solver-kpi-value"><FractionValue value={step.annualWorth} /></span>
            </div>
            <div className="solver-kpi-card">
              <span className="solver-kpi-label">CONVENTIONAL BCR</span>
              <span className="solver-kpi-value">
                {step.conventionalBCR !== null ? <FractionValue value={step.conventionalBCR} /> : 'N/A'}
              </span>
            </div>
            <div className="solver-kpi-card">
              <span className="solver-kpi-label">MODIFIED BCR</span>
              <span className="solver-kpi-value">
                {step.modifiedBCR !== null ? <FractionValue value={step.modifiedBCR} /> : 'N/A'}
              </span>
            </div>
            <div className="solver-kpi-card">
              <span className="solver-kpi-label">INTERNAL RATE OF RETURN (IRR)</span>
              <span className="solver-kpi-value">{step.irrPct !== null ? `${step.irrPct}%` : 'NO REAL ROOT'}</span>
            </div>
            <div className="solver-kpi-card">
              <span className="solver-kpi-label">PROFITABILITY INDEX (PI)</span>
              <span className="solver-kpi-value">
                {step.profitabilityIndex !== null ? <FractionValue value={step.profitabilityIndex} /> : 'N/A'}
              </span>
            </div>
            <div className="solver-kpi-card">
              <span className="solver-kpi-label">SIMPLE / DISCOUNTED PAYBACK</span>
              <span className="solver-kpi-value">
                {step.simplePaybackYears !== null ? `${step.simplePaybackYears}y` : 'NEVER'} /{' '}
                {step.discountedPaybackYears !== null ? `${step.discountedPaybackYears}y` : 'NEVER'}
              </span>
            </div>
          </div>
        );
      }}
    />
  );
};

export default CostBenefitResults;
