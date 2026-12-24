import React from 'react';
import OR2ResultsShell from './OR2ResultsShell';
import { FractionValue } from '../SimplexTableau';
import { exportModelToJSON, exportGoalProgrammingToCSV } from '../../../services/exportService';
import { formatVariable } from '../../../services/mathFormatting';

const GoalProgrammingResults = ({ results, onReset }) => {
  return (
    <OR2ResultsShell
      results={results}
      onReset={onReset}
      onExportJSON={() => exportModelToJSON(results, 'goal_programming_solution')}
      onExportCSV={() => exportGoalProgrammingToCSV(results, 'goal_programming_solution')}
      renderStep={(step) => {
        if (step.type === 'GIVEN') {
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {step.systemConstraints.length > 0 && (
                <div className="solver-info-box">
                  <strong>HARD SYSTEM CONSTRAINTS:</strong>
                  {step.systemConstraints.map((sc, i) => (
                    <div key={i}>
                      {sc.coefficients.map((c, j) => {
                        const num = Number(c);
                        const isNeg = Number.isFinite(num) && num < 0;
                        const absVal = Number.isFinite(num) ? Math.abs(num) : c;
                        return (
                          <React.Fragment key={j}>
                            {j > 0 ? (isNeg ? ' − ' : ' + ') : isNeg ? '−' : ''}
                            {absVal}·X<sub>{j + 1}</sub>
                          </React.Fragment>
                        );
                      })}{' '}
                      {sc.relation} {sc.rhs}
                    </div>
                  ))}
                </div>
              )}
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead>
                    <tr><th>GOAL</th><th>PRIORITY</th><th>EXPRESSION</th><th>TARGET</th><th>PENALTY</th></tr>
                  </thead>
                  <tbody>
                    {step.goals.map((g) => (
                      <tr key={g.index}>
                        <td style={{ fontWeight: 700 }}>{g.label}</td>
                        <td>P<sub>{g.priority}</sub></td>
                        <td>
                          {g.coefficients.map((c, j) => {
                            const num = Number(c);
                            const isNeg = Number.isFinite(num) && num < 0;
                            const absVal = Number.isFinite(num) ? Math.abs(num) : c;
                            return (
                              <React.Fragment key={j}>
                                {j > 0 ? (isNeg ? ' − ' : ' + ') : isNeg ? '−' : ''}
                                {absVal}X<sub>{j + 1}</sub>
                              </React.Fragment>
                            );
                          })}{' '}
                          + d<sub>{g.index}</sub><sup>−</sup> − d<sub>{g.index}</sub><sup>+</sup>
                        </td>
                        <td><FractionValue value={g.target} /></td>
                        <td>{g.direction}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        }

        if (step.type === 'PRIORITY_RESOLUTION') {
          return (
            <div className="solver-info-box">
              <div><strong>RESOLVED PRIORITY:</strong> {formatVariable(step.priority)}</div>
              <div><strong>MINIMIZED DEVIATION OBJECTIVE (Z*):</strong> <FractionValue value={step.achievedZ} /></div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px' }}>
                {Object.entries(step.variables || {}).map(([k, v]) => (
                  <span key={k}><strong>{formatVariable(k)}:</strong> <FractionValue value={v} /></span>
                ))}
              </div>
            </div>
          );
        }

        // FINAL_ANSWER
        return (
          <div className="solver-card-elevated" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', fontSize: '1rem', fontWeight: 800 }}>
              {Object.entries(step.decisionVariables || {}).map(([k, v]) => (
                <span key={k}>{formatVariable(k)}* = <FractionValue value={v} /></span>
              ))}
            </div>
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead>
                  <tr><th>GOAL</th><th>PRIORITY</th><th>TARGET</th><th>ACHIEVED</th><th>d⁻</th><th>d⁺</th><th>STATUS</th></tr>
                </thead>
                <tbody>
                  {step.goalOutcomes.map((g) => (
                    <tr key={g.label}>
                      <td style={{ fontWeight: 700 }}>{g.label}</td>
                      <td>P<sub>{g.priority}</sub></td>
                      <td><FractionValue value={g.target} /></td>
                      <td><FractionValue value={g.achievedValue} /></td>
                      <td><FractionValue value={g.dMinus} /></td>
                      <td><FractionValue value={g.dPlus} /></td>
                      <td style={{ fontWeight: 800, color: g.metTarget ? 'var(--success-text)' : 'var(--warning-text)' }}>{g.status}</td>
                    </tr>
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

export default GoalProgrammingResults;
