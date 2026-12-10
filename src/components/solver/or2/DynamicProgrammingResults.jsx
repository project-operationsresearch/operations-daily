import React from 'react';
import OR2ResultsShell from './OR2ResultsShell';
import { FractionValue } from '../SimplexTableau';
import { exportModelToJSON, exportDPToCSV } from '../../../services/exportService';
import { toSubscriptDigits } from '../../../services/mathFormatting';

const DynamicProgrammingResults = ({ results, onReset }) => {
  return (
    <OR2ResultsShell
      results={results}
      onReset={onReset}
      onExportJSON={() => exportModelToJSON(results, 'dp_solution')}
      onExportCSV={() => exportDPToCSV(results, 'dp_solution')}
      renderStep={(step) => {
        if (step.type === 'GIVEN') {
          if (step.method === 'STAGECOACH') {
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div className="solver-info-box">
                  <strong>RECURSION:</strong> {step.direction === 'FORWARD' ? 'FORWARD (1 → N)' : 'BACKWARD (N → 1)'}
                  <span style={{ margin: '0 10px', opacity: 0.5 }}>|</span>
                  <strong>STAGES:</strong> {step.stages.map((s, i) => `S${toSubscriptDigits(i + 1)}: [${s.join(', ')}]`).join('  →  ')}
                </div>
                <div className="solver-table-wrapper">
                  <table className="solver-table-full">
                    <thead>
                      <tr><th>FROM STATE</th><th>TO STATE</th><th>TRANSITION COST / VALUE</th></tr>
                    </thead>
                    <tbody>
                      {step.edges.map((e, i) => (
                        <tr key={i}>
                          <td>{e.from}</td><td>{e.to}</td><td><FractionValue value={e.cost} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          }
          if (step.method === 'RESOURCE_ALLOCATION') {
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div className="solver-info-box">
                  <strong>RECURSION:</strong> {step.direction === 'FORWARD' ? 'FORWARD (1 → N)' : 'BACKWARD (N → 1)'}
                  <span style={{ margin: '0 10px', opacity: 0.5 }}>|</span>
                  <strong>TOTAL RESOURCE UNITS:</strong> R = {step.totalUnits}
                </div>
                <div className="solver-table-wrapper">
                  <table className="solver-table-full">
                    <thead>
                      <tr>
                        <th>STAGE \ UNITS</th>
                        {Array.from({ length: step.totalUnits + 1 }, (_, u) => <th key={u}>{u}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {step.payoffMatrix.map((row, r) => (
                        <tr key={r}>
                          <td style={{ fontWeight: 700 }}>{step.stageNames[r]}</td>
                          {row.map((val, u) => <td key={u}><FractionValue value={val} /></td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          }
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div className="solver-info-box">
                <strong>RECURSION:</strong> {step.direction === 'FORWARD' ? 'FORWARD (1 → N)' : 'BACKWARD (N → 1)'}
                <span style={{ margin: '0 10px', opacity: 0.5 }}>|</span>
                <strong>CAPACITY:</strong> W = {step.capacity}
              </div>
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead>
                    <tr><th>ITEM</th><th>WEIGHT (wᵢ)</th><th>VALUE (vᵢ)</th></tr>
                  </thead>
                  <tbody>
                    {step.items.map((it, i) => (
                      <tr key={i}>
                        <td style={{ fontWeight: 700 }}>{it.name}</td>
                        <td>{it.weight}</td>
                        <td><FractionValue value={it.value} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        }

        if (step.type === 'DP_STAGE_TABLE') {
          const cols = step.decisionStates || step.nextStates || [];
          return (
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead>
                  <tr>
                    <th>STATE s</th>
                    {cols.map((nx) => <th key={nx}>x = {nx}</th>)}
                    <th>f<sub>{step.stageNumber}</sub>*(s)</th>
                    <th>x<sub>{step.stageNumber}</sub>* {step.direction === 'FORWARD' ? '(PREV)' : '(NEXT)'}</th>
                  </tr>
                </thead>
                <tbody>
                  {step.rows.map((r) => (
                    <tr key={r.state}>
                      <td style={{ fontWeight: 700 }}>{r.state}</td>
                      {r.cells.map((c) => (
                        <td key={c.nextState}>
                          {c.total === null ? '—' : (
                            <span>
                              <FractionValue value={c.transitionCost} /> + <FractionValue value={c.futureCost} /> = <strong><FractionValue value={c.total} /></strong>
                            </span>
                          )}
                        </td>
                      ))}
                      <td style={{ fontWeight: 800 }}>
                        {r.bestValue === null ? '∞' : <FractionValue value={r.bestValue} />}
                      </td>
                      <td style={{ fontWeight: 800 }}>{r.optimalDecisions.join(', ') || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (step.type === 'KNAPSACK_STAGE') {
          return (
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead>
                  <tr>
                    <th>CAPACITY w</th>
                    {step.capacities.map((w) => <th key={w}>{w}</th>)}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style={{ fontWeight: 700 }}>f<sub>{step.itemIndex}</sub>(w) (qty)</td>
                    {step.rowEntries.map((e) => (
                      <td key={e.w}>
                        <strong><FractionValue value={e.val} /></strong> <span style={{ opacity: 0.75 }}>({e.qty})</span>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          );
        }

        if (step.type === 'RESOURCE_STAGE') {
          return (
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead>
                  <tr>
                    <th>AVAILABLE UNITS s</th>
                    <th>BEST ALLOCATION x*</th>
                    <th>f<sub>{step.stageIndex}</sub>*(s)</th>
                  </tr>
                </thead>
                <tbody>
                  {step.rows.map((r) => (
                    <tr key={r.available}>
                      <td style={{ fontWeight: 700 }}>{r.available}</td>
                      <td>{r.bestX}</td>
                      <td style={{ fontWeight: 800 }}><FractionValue value={r.bestVal} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        // FINAL_ANSWER
        return (
          <div className="solver-card-elevated" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ fontSize: '1.08rem', fontWeight: 800 }}>
                OPTIMAL VALUE: <FractionValue value={step.optimalValue} />
              </div>
              <span className="solver-badge">
                RECURSION: {step.direction === 'FORWARD' ? 'FORWARD (1 → N)' : 'BACKWARD (N → 1)'}
              </span>
            </div>
            {step.optimalPaths && (
              <div>
                <strong>OPTIMAL PATH(S):</strong>{' '}
                {step.optimalPaths.map((p, idx) => (
                  <span key={idx} className="solver-badge" style={{ marginRight: '8px', marginTop: '4px' }}>
                    {p.join(' → ')}
                  </span>
                ))}
              </div>
            )}
            {step.selectedItems && (
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead>
                    <tr><th>ITEM</th><th>QUANTITY</th><th>SUBTOTAL WEIGHT</th><th>SUBTOTAL VALUE</th></tr>
                  </thead>
                  <tbody>
                    {step.selectedItems.map((it, idx) => (
                      <tr key={idx}>
                        <td style={{ fontWeight: 700 }}>{it.name}</td>
                        <td>{it.quantity}</td>
                        <td>{it.subtotalWeight}</td>
                        <td><FractionValue value={it.subtotalValue} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {step.allocations && (
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead>
                    <tr><th>STAGE / PROJECT</th><th>UNITS ALLOCATED</th><th>RETURN</th></tr>
                  </thead>
                  <tbody>
                    {step.allocations.map((a, idx) => (
                      <tr key={idx}>
                        <td style={{ fontWeight: 700 }}>{a.stage}</td>
                        <td>{a.units}</td>
                        <td><FractionValue value={a.payoff} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      }}
    />
  );
};

export default DynamicProgrammingResults;
