import React from 'react';
import OR2ResultsShell from './OR2ResultsShell';
import { FractionValue } from '../SimplexTableau';
import { exportModelToJSON, exportQueueingToCSV } from '../../../services/exportService';
import MathText from '../../common/MathText';

const QueueingResults = ({ results, onReset }) => {
  return (
    <OR2ResultsShell
      results={results}
      onReset={onReset}
      onExportJSON={() => exportModelToJSON(results, 'queueing_solution')}
      onExportCSV={() => exportQueueingToCSV(results, 'queueing_solution')}
      renderStep={(step) => {
        if (step.type === 'GIVEN') {
          return (
            <div className="solver-info-box">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                <div><strong>QUEUE MODEL:</strong> <MathText text={step.model} /></div>
                {step.isApproximation && (
                  <span className="solver-badge">APPROXIMATION (KINGMAN / ALLEN–CUNNEEN)</span>
                )}
              </div>
              {step.formulaName && (
                <div><strong>METHOD:</strong> <MathText text={step.formulaName} /></div>
              )}
              <div><strong>ARRIVAL RATE (λ):</strong> <FractionValue value={step.lambda} /> customers / unit time</div>
              <div><strong>SERVICE RATE PER SERVER (μ):</strong> <FractionValue value={step.mu} /> customers / unit time</div>
              <div><strong>SERVERS ({step.modelKey === 'G/G/C' ? 'c' : 's'}):</strong> {step.servers}</div>
              {step.capacity !== null && <div><strong>SYSTEM CAPACITY (K):</strong> {step.capacity}</div>}
              {step.modelKey === 'M/G/1' && step.sigma !== null && (
                <div><strong>SERVICE STD. DEV. (σ):</strong> <FractionValue value={step.sigma} /> (σ² = <FractionValue value={step.variance} />)</div>
              )}
              {step.modelKey === 'M/EK/1' && step.erlangK !== null && (
                <div><strong>ERLANG SHAPE (k):</strong> {step.erlangK} (C<sub>s</sub>² = 1/{step.erlangK})</div>
              )}
              {step.modelKey === 'G/G/C' && (
                <div>
                  <strong>COEFFICIENTS OF VARIATION:</strong> C<sub>a</sub> = <FractionValue value={step.cvArrival} />, C<sub>s</sub> = <FractionValue value={step.cvService} />
                </div>
              )}
            </div>
          );
        }

        if (step.type === 'UTILIZATION_AND_P0') {
          return (
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead>
                  <tr><th>METRIC</th><th>SYMBOL</th><th>VALUE</th></tr>
                </thead>
                <tbody>
                  <tr><td>Offered Load</td><td>r = λ/μ</td><td><FractionValue value={step.r} /></td></tr>
                  <tr><td>Utilization / Traffic Intensity</td><td>ρ</td><td><FractionValue value={step.rho} /></td></tr>
                  <tr><td>Effective Arrival Rate</td><td>λ<sub>eff</sub></td><td><FractionValue value={step.lambdaEff} /></td></tr>
                  <tr>
                    <td>Probability System Empty</td>
                    <td>P<sub>0</sub></td>
                    <td>{step.P0 === null ? 'N/A (General c > 1)' : <FractionValue value={step.P0} />}</td>
                  </tr>
                  <tr>
                    <td>Probability of Waiting (Queueing)</td>
                    <td>P(wait)</td>
                    <td>{step.pWait === null ? 'N/A (Approximation)' : <FractionValue value={step.pWait} />}</td>
                  </tr>
                  <tr><td>Blocking Probability (Full System)</td><td>P<sub>K</sub></td><td><FractionValue value={step.pBlock} /></td></tr>
                  {step.sigma !== null && (step.modelKey === 'M/G/1' || step.modelKey === 'M/EK/1' || step.modelKey === 'M/D/1') && (
                    <>
                      <tr><td>Service Variance</td><td>σ²</td><td><FractionValue value={step.variance} /></td></tr>
                      <tr><td>Squared Service CV</td><td>C<sub>s</sub>²</td><td><FractionValue value={step.cs2} /></td></tr>
                    </>
                  )}
                  {step.modelKey === 'G/G/C' && step.variabilityFactor !== null && (
                    <>
                      <tr><td>Variability Scaling Factor</td><td>(C<sub>a</sub>² + C<sub>s</sub>²) / 2</td><td><FractionValue value={step.variabilityFactor} /></td></tr>
                      {step.baseMMc && (
                        <>
                          <tr><td>Base M/M/c Reference P<sub>0</sub></td><td>P<sub>0</sub><sup>(M/M/c)</sup></td><td><FractionValue value={step.baseMMc.P0} /></td></tr>
                          <tr><td>Base M/M/c Mean Queue Wait</td><td>W<sub>q</sub><sup>(M/M/c)</sup></td><td><FractionValue value={step.baseMMc.Wq} /></td></tr>
                        </>
                      )}
                    </>
                  )}
                </tbody>
              </table>
            </div>
          );
        }

        if (step.type === 'LITTLE_LAW_METRICS') {
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {(step.formulaName || (step.derivationEquations && step.derivationEquations.length > 0)) && (
                <div className="solver-info-box">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                    <strong>{step.formulaName}</strong>
                    {step.isApproximation && <span className="solver-badge">APPROXIMATION</span>}
                  </div>
                  {(step.derivationEquations || []).map((eq, idx) => (
                    <div key={idx} style={{ fontSize: '0.84rem', opacity: 0.92 }}>• <MathText text={eq} /></div>
                  ))}
                </div>
              )}

              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead>
                    <tr><th>METRIC</th><th>SYMBOL</th><th>VALUE</th></tr>
                  </thead>
                  <tbody>
                    <tr><td>Expected Customers in System</td><td>L<sub>s</sub></td><td><FractionValue value={step.Ls} /></td></tr>
                    <tr><td>Expected Customers in Queue</td><td>L<sub>q</sub></td><td><FractionValue value={step.Lq} /></td></tr>
                    <tr><td>Expected Time in System</td><td>W<sub>s</sub></td><td><FractionValue value={step.Ws} /></td></tr>
                    <tr><td>Expected Waiting Time in Queue</td><td>W<sub>q</sub></td><td><FractionValue value={step.Wq} /></td></tr>
                  </tbody>
                </table>
              </div>

              {step.stateProbs && step.stateProbs.length > 0 ? (
                <div className="solver-table-wrapper">
                  <table className="solver-table-full">
                    <thead>
                      <tr>
                        <th>STATE n</th>
                        {step.stateProbs.map((p) => <th key={p.n}>P({p.n})</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td style={{ fontWeight: 700 }}>PROBABILITY</td>
                        {step.stateProbs.map((p) => <td key={p.n}><FractionValue value={p.pn} /></td>)}
                      </tr>
                    </tbody>
                  </table>
                </div>
              ) : (
                step.stateProbsNote && (
                  <div className="solver-info-box" style={{ fontSize: '0.84rem', opacity: 0.9 }}>
                    <strong>STATE PROBABILITY NOTE:</strong> <MathText text={step.stateProbsNote} />
                  </div>
                )
              )}
            </div>
          );
        }

        if (step.type === 'COST_ANALYSIS') {
          return (
            <div className="solver-info-box">
              <div><strong>SERVICE COST (s · C<sub>s</sub>):</strong> {step.servers} × <FractionValue value={step.serviceCost} /> = <FractionValue value={step.serverCostTotal} /></div>
              <div><strong>WAITING COST (L<sub>s</sub> · C<sub>w</sub>):</strong> <FractionValue value={step.Ls} /> × <FractionValue value={step.waitingCost} /> = <FractionValue value={step.waitingCostTotal} /></div>
              <div style={{ fontWeight: 800, fontSize: '1rem' }}><strong>TOTAL EXPECTED COST (TC):</strong> <FractionValue value={step.totalCost} /></div>
            </div>
          );
        }

        return (
          <div className="solver-card-elevated" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <div><strong>MODEL:</strong> <MathText text={step.model} /></div>
              {step.isApproximation && (
                <span className="solver-badge">APPROXIMATION</span>
              )}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: '12px' }}>
              <div><strong>ρ:</strong> <FractionValue value={step.rho} /></div>
              <div><strong>P<sub>0</sub>:</strong> {step.P0 === null ? 'N/A' : <FractionValue value={step.P0} />}</div>
              <div><strong>L<sub>s</sub>:</strong> <FractionValue value={step.Ls} /></div>
              <div><strong>L<sub>q</sub>:</strong> <FractionValue value={step.Lq} /></div>
              <div><strong>W<sub>s</sub>:</strong> <FractionValue value={step.Ws} /></div>
              <div><strong>W<sub>q</sub>:</strong> <FractionValue value={step.Wq} /></div>
              {step.modelKey === 'M/G/1' && step.sigma !== null && (
                <div><strong>σ (C<sub>s</sub>²):</strong> <FractionValue value={step.sigma} /> (<FractionValue value={step.cs2} />)</div>
              )}
              {step.modelKey === 'M/EK/1' && step.erlangK !== null && (
                <div><strong>ERLANG k:</strong> {step.erlangK}</div>
              )}
              {step.modelKey === 'G/G/C' && (
                <div><strong>C<sub>a</sub> / C<sub>s</sub>:</strong> <FractionValue value={step.cvArrival} /> / <FractionValue value={step.cvService} /></div>
              )}
              {step.hasCost && <div><strong>TOTAL COST:</strong> <FractionValue value={step.totalCost} /></div>}
            </div>
          </div>
        );
      }}
    />
  );
};

export default QueueingResults;
