import React from 'react';
import OR2ResultsShell from './OR2ResultsShell';
import { FractionValue } from '../SimplexTableau';
import { exportModelToJSON, exportMarkovToCSV } from '../../../services/exportService';

const MatrixTable = ({ rowLabels, colLabels, matrix }) => (
  <div className="solver-table-wrapper">
    <table className="solver-table-full">
      <thead>
        <tr>
          <th>FROM \ TO</th>
          {colLabels.map((c, i) => <th key={i}>{c}</th>)}
        </tr>
      </thead>
      <tbody>
        {matrix.map((row, r) => (
          <tr key={r}>
            <td style={{ fontWeight: 700 }}>{rowLabels[r]}</td>
            {row.map((val, c) => <td key={c}><FractionValue value={val} /></td>)}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const MarkovChainResults = ({ results, onReset }) => {
  return (
    <OR2ResultsShell
      results={results}
      onReset={onReset}
      onExportJSON={() => exportModelToJSON(results, 'markov_solution')}
      onExportCSV={() => exportMarkovToCSV(results, 'markov_solution')}
      renderStep={(step) => {
        if (step.type === 'GIVEN') {
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <MatrixTable rowLabels={step.labels} colLabels={step.labels} matrix={step.matrix} />
              {step.initialDistribution && (
                <div className="solver-info-box">
                  <strong>INITIAL DISTRIBUTION π⁽⁰⁾:</strong>{' '}
                  [ {step.initialDistribution.map((v, i) => <span key={i}><FractionValue value={v} />{i < step.initialDistribution.length - 1 ? ', ' : ''}</span>)} ]
                </div>
              )}
            </div>
          );
        }
        if (step.type === 'POWER_MATRIX') {
          return <MatrixTable rowLabels={step.labels} colLabels={step.labels} matrix={step.matrix} />;
        }
        if (step.type === 'EQUILIBRIUM_SYSTEM') {
          return (
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead>
                  <tr>
                    {step.labels.map((l) => <th key={l}>π({l})</th>)}
                    <th>RHS</th>
                  </tr>
                </thead>
                <tbody>
                  {step.rref.map((row, idx) => (
                    <tr key={idx}>
                      {row.map((cell, j) => <td key={j}><FractionValue value={cell} /></td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        if (step.type === 'FUNDAMENTAL_MATRIX') {
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div><strong>FUNDAMENTAL MATRIX N = (I - Q)⁻¹:</strong></div>
              <MatrixTable rowLabels={step.transLabels} colLabels={step.transLabels} matrix={step.N} />
            </div>
          );
        }
        // FINAL_ANSWER
        return (
          <div className="solver-card-elevated" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {step.finalMatrix && (
              <>
                <div style={{ fontWeight: 800 }}>FINAL {step.nSteps}-STEP MATRIX P<sup>{step.nSteps}</sup>:</div>
                <MatrixTable rowLabels={step.labels} colLabels={step.labels} matrix={step.finalMatrix} />
                {step.finalDistribution && (
                  <div className="solver-info-box">
                    <strong>STATE PROBABILITY VECTOR π<sup>({step.nSteps})</sup>:</strong>{' '}
                    [ {step.finalDistribution.map((v, i) => <span key={i}><FractionValue value={v} />{i < step.finalDistribution.length - 1 ? ', ' : ''}</span>)} ]
                  </div>
                )}
              </>
            )}
            {step.steadyState && (
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead>
                    <tr><th>STATE</th><th>STEADY-STATE PROBABILITY (π*)</th><th>MEAN RECURRENCE TIME (mᵢ = 1/πᵢ)</th></tr>
                  </thead>
                  <tbody>
                    {step.labels.map((l, idx) => (
                      <tr key={l}>
                        <td style={{ fontWeight: 700 }}>{l}</td>
                        <td style={{ fontWeight: 800 }}><FractionValue value={step.steadyState[idx]} /></td>
                        <td>{step.meanRecurrence[idx] === '∞' ? '∞' : <FractionValue value={step.meanRecurrence[idx]} />}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {step.B && (
              <>
                <div style={{ fontWeight: 800 }}>EXPECTED STEPS BEFORE ABSORPTION (t = N·1):</div>
                <div className="solver-table-wrapper">
                  <table className="solver-table-full">
                    <thead><tr><th>STARTING TRANSIENT STATE</th><th>EXPECTED STEPS TO ABSORPTION</th></tr></thead>
                    <tbody>
                      {step.transLabels.map((l, i) => (
                        <tr key={l}><td style={{ fontWeight: 700 }}>{l}</td><td><FractionValue value={step.expectedSteps[i]} /></td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div style={{ fontWeight: 800 }}>ABSORPTION PROBABILITIES (B = N·R):</div>
                <MatrixTable rowLabels={step.transLabels} colLabels={step.absLabels} matrix={step.B} />
              </>
            )}
          </div>
        );
      }}
    />
  );
};

export default MarkovChainResults;
