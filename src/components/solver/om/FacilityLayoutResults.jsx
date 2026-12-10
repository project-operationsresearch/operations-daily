import React from 'react';
import OR2ResultsShell from '../or2/OR2ResultsShell';
import { FractionValue } from '../SimplexTableau';
import { exportModelToJSON, exportFacilityLayoutToCSV } from '../../../services/exportService';

const GridView = ({ grid }) => (
  <div className="solver-table-wrapper">
    <table className="solver-table-full">
      <tbody>
        {grid.map((row, r) => (
          <tr key={r}>
            {row.map((cell, c) => (
              <td key={c} style={{ fontWeight: 800, padding: '12px', textAlign: 'center', background: cell === 'EMPTY' ? 'transparent' : 'var(--surface-subtle)' }}>
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const FacilityLayoutResults = ({ results, onReset }) => {
  return (
    <OR2ResultsShell
      results={results}
      onReset={onReset}
      onExportJSON={() => exportModelToJSON(results, 'facility_layout')}
      onExportCSV={() => exportFacilityLayoutToCSV(results, 'facility_layout')}
      renderStep={(step) => {
        if (step.type === 'GIVEN') {
          if (step.initialGrid) {
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div><strong>INITIAL LAYOUT GRID (COST Z₀ = <FractionValue value={step.initialCost} />):</strong></div>
                <GridView grid={step.initialGrid} />
              </div>
            );
          }
          return (
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead><tr><th>TASK</th><th>PREDECESSORS</th><th>DURATION (tᵢ)</th></tr></thead>
                <tbody>
                  {step.tasks.map((t) => (
                    <tr key={t.task}>
                      <td style={{ fontWeight: 700 }}>{t.task}</td>
                      <td>{t.predecessors.length ? t.predecessors.join(', ') : '—'}</td>
                      <td><FractionValue value={t.duration} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (step.type === 'EXCHANGE_ITERATION') {
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <GridView grid={step.grid} />
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead><tr><th>EVALUATED SWAP PAIR</th><th>RESULTING COST</th><th>SAVINGS (ΔZ)</th></tr></thead>
                  <tbody>
                    {step.topCandidates.map((c) => (
                      <tr key={c.pair} style={c.pair === step.swapped ? { background: 'var(--surface-highlight)', fontWeight: 800 } : undefined}>
                        <td>{c.pair}</td>
                        <td><FractionValue value={c.newCost} /></td>
                        <td><FractionValue value={c.savings} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        }

        if (step.type === 'RPW_RANKING') {
          return (
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead><tr><th>RANK</th><th>TASK</th><th>DURATION</th><th>FOLLOWING TASKS</th><th>RPW</th></tr></thead>
                <tbody>
                  {step.rpwList.map((r, idx) => (
                    <tr key={r.task}>
                      <td>#{idx + 1}</td>
                      <td style={{ fontWeight: 700 }}>{r.task}</td>
                      <td><FractionValue value={r.duration} /></td>
                      <td>{r.descendants.length ? r.descendants.join(', ') : 'NONE'}</td>
                      <td style={{ fontWeight: 800 }}><FractionValue value={r.rpw} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        // FINAL_ANSWER
        return (
          <div className="solver-card-elevated" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {step.finalGrid && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))', gap: '10px' }}>
                  <div><strong>INITIAL COST:</strong> <FractionValue value={step.initialCost} /></div>
                  <div><strong>FINAL OPTIMIZED COST:</strong> <FractionValue value={step.finalCost} /></div>
                  <div><strong>COST REDUCTION:</strong> {step.reductionPct}%</div>
                  <div><strong>SWAPS PERFORMED:</strong> {step.swapsCount}</div>
                </div>
                <GridView grid={step.finalGrid} />
              </>
            )}

            {step.workstations && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: '10px' }}>
                  <div><strong>CYCLE TIME (C):</strong> <FractionValue value={step.cycleTime} /></div>
                  <div><strong>THEORETICAL MIN STATIONS:</strong> {step.theoreticalMinStations}</div>
                  <div><strong>ACTUAL STATIONS:</strong> {step.actualStations}</div>
                  <div><strong>LINE EFFICIENCY:</strong> {step.lineEfficiencyPct}%</div>
                  <div><strong>BALANCE DELAY:</strong> {step.balanceDelayPct}%</div>
                </div>
                <div className="solver-table-wrapper">
                  <table className="solver-table-full">
                    <thead><tr><th>WORKSTATION</th><th>ASSIGNED TASKS</th><th>TIME USED</th><th>IDLE TIME</th></tr></thead>
                    <tbody>
                      {step.workstations.map((w) => (
                        <tr key={w.station}>
                          <td style={{ fontWeight: 700 }}>STATION {w.station}</td>
                          <td>{w.tasks.map((t) => `${t.task} (${t.duration})`).join(' → ')}</td>
                          <td><FractionValue value={w.timeUsed} /></td>
                          <td><FractionValue value={w.idleTime} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        );
      }}
    />
  );
};

export default FacilityLayoutResults;
