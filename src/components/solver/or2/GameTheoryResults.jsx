import React from 'react';
import OR2ResultsShell from './OR2ResultsShell';
import { FractionValue } from '../SimplexTableau';
import { exportModelToJSON, exportGameTheoryToCSV } from '../../../services/exportService';

const GameTheoryResults = ({ results, onReset }) => {
  return (
    <OR2ResultsShell
      results={results}
      onReset={onReset}
      onExportJSON={() => exportModelToJSON(results, 'game_theory_solution')}
      onExportCSV={() => exportGameTheoryToCSV(results, 'game_theory_solution')}
      renderStep={(step) => {
        if (step.type === 'GIVEN') {
          return (
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead>
                  <tr>
                    <th>PLAYER A \ PLAYER B</th>
                    {step.colLabels.map((c) => <th key={c}>{c}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {step.matrix.map((row, i) => (
                    <tr key={i}>
                      <td style={{ fontWeight: 700 }}>{step.rowLabels[i]}</td>
                      {row.map((val, j) => <td key={j}><FractionValue value={val} /></td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (step.type === 'SADDLE_POINT_CHECK') {
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="solver-info-box">
                <div><strong>ROW MINIMA:</strong> {step.rowLabels.map((r, i) => `${r}: ${step.rowMins[i]}`).join(' · ')} → <strong>MAXIMIN = <FractionValue value={step.maximin} /></strong></div>
                <div><strong>COLUMN MAXIMA:</strong> {step.colLabels.map((c, j) => `${c}: ${step.colMaxs[j]}`).join(' · ')} → <strong>MINIMAX = <FractionValue value={step.minimax} /></strong></div>
                <div><strong>SADDLE POINT EXISTS:</strong> {step.hasSaddlePoint ? `YES (${step.saddlePoints.map((s) => `${s.row}, ${s.col}`).join(' | ')})` : 'NO — MIXED STRATEGIES REQUIRED'}</div>
              </div>
            </div>
          );
        }

        if (step.type === 'DOMINANCE_REDUCTION') {
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {step.dominanceLog.length > 0 && (
                <div className="solver-info-box">
                  {step.dominanceLog.map((d, idx) => (
                    <div key={idx}>• [{d.player}] Eliminated <strong>{d.eliminated}</strong>: {d.reason}</div>
                  ))}
                </div>
              )}
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead>
                    <tr>
                      <th>REDUCED A \ B</th>
                      {step.reducedColLabels.map((c) => <th key={c}>{c}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {step.reducedMatrix.map((row, i) => (
                      <tr key={i}>
                        <td style={{ fontWeight: 700 }}>{step.reducedRowLabels[i]}</td>
                        {row.map((val, j) => <td key={j}><FractionValue value={val} /></td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        }

        if (step.type === 'MIXED_2X2') {
          return (
            <div className="solver-info-box">
              <div><strong>ROW STRATEGY p*:</strong> {step.subRowLabels[0]} = <FractionValue value={step.p[0]} />, {step.subRowLabels[1]} = <FractionValue value={step.p[1]} /></div>
              <div><strong>COLUMN STRATEGY q*:</strong> {step.subColLabels[0]} = <FractionValue value={step.q[0]} />, {step.subColLabels[1]} = <FractionValue value={step.q[1]} /></div>
              <div><strong>GAME VALUE v*:</strong> <FractionValue value={step.v} /></div>
            </div>
          );
        }

        if (step.type === 'GRAPHICAL_ENVELOPE') {
          return (
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead>
                  <tr><th>SUBGAME PAIR</th><th>MIXED WEIGHT</th><th>INTERSECTION VALUE v</th><th>ON ENVELOPE</th></tr>
                </thead>
                <tbody>
                  {step.candidates.map((c, idx) => {
                    const ok = c.validOnLowerEnvelope ?? c.validOnUpperEnvelope;
                    return (
                      <tr key={idx} style={ok ? { background: 'var(--surface-highlight)', fontWeight: 800 } : undefined}>
                        <td>{c.pair}</td>
                        <td><FractionValue value={c.p1 ?? c.q1} /></td>
                        <td><FractionValue value={c.v} /></td>
                        <td>{ok ? '✔ ACTIVE OPTIMUM' : 'NO'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          );
        }

        if (step.type === 'LP_GAME_TRANSFORMATION') {
          return (
            <div className="solver-info-box">
              <div><strong>POSITIVE MATRIX SHIFT (K):</strong> <FractionValue value={step.shift} /></div>
              <div><strong>SHIFTED GAME VALUE (v&apos;):</strong> <FractionValue value={step.vShifted} /></div>
              <div><strong>TRUE GAME VALUE (v* = v&apos; - K):</strong> <FractionValue value={step.gameValue} /></div>
            </div>
          );
        }

        // FINAL_ANSWER
        return (
          <div className="solver-card-elevated" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ fontSize: '1.08rem', fontWeight: 800 }}>
              GAME VALUE (v*): <FractionValue value={step.gameValue} />
            </div>
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead><tr><th>ROW PLAYER STRATEGY</th><th>OPTIMAL PROBABILITY pᵢ*</th></tr></thead>
                <tbody>
                  {step.rowLabels.map((l, i) => (
                    <tr key={l}><td style={{ fontWeight: 700 }}>{l}</td><td><FractionValue value={step.rowProbabilities[i]} /></td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead><tr><th>COLUMN PLAYER STRATEGY</th><th>OPTIMAL PROBABILITY qⱼ*</th></tr></thead>
                <tbody>
                  {step.colLabels.map((l, j) => (
                    <tr key={l}><td style={{ fontWeight: 700 }}>{l}</td><td><FractionValue value={step.colProbabilities[j]} /></td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      }}
    />
  );
};

export default GameTheoryResults;
