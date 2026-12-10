import React from 'react';
import OR2ResultsShell from './OR2ResultsShell';
import { FractionValue } from '../SimplexTableau';
import { exportModelToJSON, exportDecisionToCSV } from '../../../services/exportService';

const DecisionAnalysisResults = ({ results, onReset }) => {
  return (
    <OR2ResultsShell
      results={results}
      onReset={onReset}
      onExportJSON={() => exportModelToJSON(results, 'decision_theory')}
      onExportCSV={() => exportDecisionToCSV(results, 'decision_theory')}
      renderStep={(step) => {
        if (step.type === 'GIVEN') {
          return (
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead>
                  <tr>
                    <th>ALTERNATIVE \ STATE</th>
                    {step.stateLabels.map((s, j) => (
                      <th key={j}>
                        {s}
                        {step.probabilities ? ` (p=${step.probabilities[j]})` : ''}
                        {step.certainStateIndex === j ? ' ★' : ''}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {step.matrix.map((row, i) => (
                    <tr key={i}>
                      <td style={{ fontWeight: 700 }}>{step.altLabels[i]}</td>
                      {row.map((val, j) => <td key={j}><FractionValue value={val} /></td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (step.type === 'CERTAINTY_ANALYSIS') {
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="solver-info-box">
                <div><strong>KNOWN CERTAIN STATE:</strong> {step.certainState}</div>
                <div><strong>OPTIMAL CHOICE UNDER CERTAINTY:</strong> {step.bestAlternatives.join(', ')} (<FractionValue value={step.optimalPayoff} />)</div>
              </div>
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead>
                    <tr><th>RANK</th><th>ALTERNATIVE</th><th>PAYOFF ({step.certainState})</th><th>GAP FROM OPTIMAL</th><th>STATUS</th></tr>
                  </thead>
                  <tbody>
                    {step.rankedRows.map((r) => (
                      <tr key={r.alternative} style={r.isOptimal ? { background: 'var(--surface-highlight)', fontWeight: 800 } : undefined}>
                        <td>#{r.rank}</td>
                        <td style={{ fontWeight: 700 }}>{r.alternative}</td>
                        <td><FractionValue value={r.payoff} /></td>
                        <td><FractionValue value={r.gapFromOptimal} /></td>
                        <td>{r.isOptimal ? '✔ OPTIMAL' : 'SUBOPTIMAL'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {step.perStateOptima && step.perStateOptima.length > 1 && (
                <div className="solver-table-wrapper">
                  <table className="solver-table-full">
                    <thead>
                      <tr><th>IF STATE OCCURS WITH CERTAINTY</th><th>OPTIMAL ALTERNATIVE(S)</th><th>OPTIMAL PAYOFF</th></tr>
                    </thead>
                    <tbody>
                      {step.perStateOptima.map((s) => (
                        <tr key={s.state}>
                          <td style={{ fontWeight: 700 }}>{s.state}</td>
                          <td style={{ fontWeight: 800 }}>{s.bestAlternatives.join(', ')}</td>
                          <td><FractionValue value={s.bestPayoff} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        }

        if (step.type === 'UNCERTAINTY_CRITERIA') {
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead>
                    <tr><th>ALTERNATIVE</th><th>BEST</th><th>WORST</th><th>HURWICZ (α={step.alpha})</th><th>LAPLACE AVG</th></tr>
                  </thead>
                  <tbody>
                    {step.rowStats.map((r) => (
                      <tr key={r.alternative}>
                        <td style={{ fontWeight: 700 }}>{r.alternative}</td>
                        <td><FractionValue value={r.best} /></td>
                        <td><FractionValue value={r.worst} /></td>
                        <td><FractionValue value={r.hurwicz} /></td>
                        <td><FractionValue value={r.laplace} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        }

        if (step.type === 'REGRET_TABLE') {
          return (
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead>
                  <tr>
                    <th>ALTERNATIVE</th>
                    {step.stateLabels.map((s, j) => <th key={j}>{s} REGRET</th>)}
                    {step.showMaxRegret !== false && <th>MAX REGRET</th>}
                  </tr>
                </thead>
                <tbody>
                  {step.regretMatrix.map((row, i) => (
                    <tr key={i}>
                      <td style={{ fontWeight: 700 }}>{step.altLabels[i]}</td>
                      {row.map((v, j) => <td key={j}><FractionValue value={v} /></td>)}
                      {step.showMaxRegret !== false && (
                        <td style={{ fontWeight: 800 }}><FractionValue value={step.maxRegrets[i].maxRegret} /></td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (step.type === 'RISK_ANALYSIS') {
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead>
                    <tr><th>ALTERNATIVE</th><th>EMV</th><th>EOL</th><th>STD DEV (σ)</th></tr>
                  </thead>
                  <tbody>
                    {step.emvRows.map((r) => (
                      <tr key={r.alternative}>
                        <td style={{ fontWeight: 700 }}>{r.alternative}</td>
                        <td style={{ fontWeight: 800 }}><FractionValue value={r.emv} /></td>
                        <td><FractionValue value={r.eol} /></td>
                        <td><FractionValue value={r.stdDev} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="solver-info-box">
                <div><strong>MOST LIKELY FUTURE (MLF — {step.mostLikelyFuture?.state}, p = {step.mostLikelyFuture?.probability}):</strong> {step.mostLikelyFuture?.bestAlternatives.join(', ')} (<FractionValue value={step.mostLikelyFuture?.value} />)</div>
                <div><strong>EXPECTED VALUE WITH PERFECT INFO (EVwPI):</strong> <FractionValue value={step.evwpi} /></div>
                <div><strong>EXPECTED VALUE OF PERFECT INFO (EVPI):</strong> <FractionValue value={step.evpi} /></div>
              </div>
            </div>
          );
        }

        // FINAL_ANSWER
        return (
          <div className="solver-card-elevated" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead>
                  <tr><th>CRITERION</th><th>RECOMMENDED ALTERNATIVE(S)</th><th>CRITERION VALUE</th></tr>
                </thead>
                <tbody>
                  {step.certaintySummary && (
                    <tr>
                      <td style={{ fontWeight: 700 }}>UNDER CERTAINTY ({step.certaintySummary.certainState})</td>
                      <td style={{ fontWeight: 800 }}>{step.certaintySummary.bestAlternatives.join(', ')}</td>
                      <td><FractionValue value={step.certaintySummary.optimalPayoff} /></td>
                    </tr>
                  )}
                  {(step.uncertaintyCriteria || []).map((c) => (
                    <tr key={c.criterion}>
                      <td style={{ fontWeight: 700 }}>{c.criterion}</td>
                      <td style={{ fontWeight: 800 }}>{c.bestAlternative}</td>
                      <td><FractionValue value={c.value} /></td>
                    </tr>
                  ))}
                  {step.riskSummary && (
                    <>
                      <tr>
                        <td style={{ fontWeight: 700 }}>EMV (UNDER RISK)</td>
                        <td style={{ fontWeight: 800 }}>{step.riskSummary.bestEmv.alternatives.join(', ')}</td>
                        <td><FractionValue value={step.riskSummary.bestEmv.value} /></td>
                      </tr>
                      <tr>
                        <td style={{ fontWeight: 700 }}>MIN EOL (UNDER RISK)</td>
                        <td style={{ fontWeight: 800 }}>{step.riskSummary.minEol.alternatives.join(', ')}</td>
                        <td><FractionValue value={step.riskSummary.minEol.value} /></td>
                      </tr>
                      {step.riskSummary.mostLikelyFuture && (
                        <tr>
                          <td style={{ fontWeight: 700 }}>MOST LIKELY FUTURE ({step.riskSummary.mostLikelyFuture.state})</td>
                          <td style={{ fontWeight: 800 }}>{step.riskSummary.mostLikelyFuture.bestAlternatives.join(', ')}</td>
                          <td><FractionValue value={step.riskSummary.mostLikelyFuture.value} /></td>
                        </tr>
                      )}
                      <tr>
                        <td style={{ fontWeight: 700 }}>EVPI</td>
                        <td>PERFECT INFORMATION BOUND</td>
                        <td><FractionValue value={step.riskSummary.evpi} /></td>
                      </tr>
                    </>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        );
      }}
    />
  );
};

export default DecisionAnalysisResults;
