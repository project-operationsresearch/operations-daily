import React from 'react';
import OR2ResultsShell from '../or2/OR2ResultsShell';
import { FractionValue } from '../SimplexTableau';
import { exportModelToJSON, exportSchedulingTheoryToCSV } from '../../../services/exportService';

const SchedulingTheoryResults = ({ results, onReset }) => {
  return (
    <OR2ResultsShell
      results={results}
      onReset={onReset}
      onExportJSON={() => exportModelToJSON(results, 'scheduling_theory')}
      onExportCSV={() => exportSchedulingTheoryToCSV(results, 'scheduling_theory')}
      renderStep={(step) => {
        if (step.type === 'GIVEN') {
          return (
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead>
                  {step.numMachines ? (
                    <tr>
                      <th>JOB</th><th>MACHINE 1</th><th>MACHINE 2</th>
                      {step.numMachines === 3 && <th>MACHINE 3</th>}
                    </tr>
                  ) : (
                    <tr>
                      <th>JOB</th><th>PROCESSING TIME (pⱼ)</th>
                      {step.jobs[0]?.d !== undefined && <th>DUE DATE (dⱼ)</th>}
                      {step.jobs[0]?.w !== undefined && <th>WEIGHT (wⱼ)</th>}
                    </tr>
                  )}
                </thead>
                <tbody>
                  {(step.jobs || []).map((j) => (
                    <tr key={j.job}>
                      <td style={{ fontWeight: 700 }}>{j.job}</td>
                      {step.numMachines ? (
                        <>
                          <td><FractionValue value={j.m1} /></td>
                          <td><FractionValue value={j.m2} /></td>
                          {step.numMachines === 3 && <td><FractionValue value={j.m3} /></td>}
                        </>
                      ) : (
                        <>
                          <td><FractionValue value={j.p} /></td>
                          {j.d !== undefined && <td><FractionValue value={j.d} /></td>}
                          {j.w !== undefined && <td><FractionValue value={j.w} /></td>}
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (step.type === 'SEQUENCE_TRACE') {
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {step.mooreLogs && (
                <div className="solver-info-box">
                  <strong>MOORE–HODGSON STEPS:</strong>
                  {step.mooreLogs.map((l, idx) => (
                    <div key={idx}>
                      • Add {l.addedJob} → {l.removedJob ? `Tardy! Drop longest job ${l.removedJob} (p=${l.removedP}), revised C=${l.newCompletion}` : `On-time (C=${l.newCompletion})`}
                    </div>
                  ))}
                </div>
              )}
              {step.crLogs && (
                <div className="solver-info-box">
                  <strong>CRITICAL RATIO (CR = (dⱼ − t) / pⱼ) DISPATCH STEPS:</strong>
                  {step.crLogs.map((l, idx) => (
                    <div key={idx}>
                      • At t = {l.time}: [{l.candidates}] → Pick {l.chosenJob} (CR = {l.chosenCR})
                    </div>
                  ))}
                </div>
              )}
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead>
                    <tr><th>ORDER</th><th>JOB</th><th>pⱼ</th><th>dⱼ</th><th>COMPLETION (Cⱼ)</th><th>LATENESS (Lⱼ)</th><th>TARDINESS (Tⱼ)</th></tr>
                  </thead>
                  <tbody>
                    {step.schedule.map((r) => (
                      <tr key={r.job} style={r.isTardy ? { background: 'var(--warning-bg)' } : undefined}>
                        <td>{r.order}</td>
                        <td style={{ fontWeight: 700 }}>{r.job}</td>
                        <td><FractionValue value={r.p} /></td>
                        <td><FractionValue value={r.d} /></td>
                        <td><FractionValue value={r.completion} /></td>
                        <td><FractionValue value={r.lateness} /></td>
                        <td style={{ fontWeight: 700 }}><FractionValue value={r.tardiness} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        }

        if (step.type === 'JOHNSON_STEPS') {
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {step.numMachines === 3 && !step.specialCaseSatisfied && (
                <div className="status-banner-warning">
                  Note: 3-machine dominance condition (min p₁ ≥ max p₂ or min p₃ ≥ max p₂) is not strictly satisfied; Johnson reduction produces a heuristic permutation.
                </div>
              )}
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead><tr><th>STEP</th><th>JOB</th><th>MIN TIME</th><th>CHOSEN MACHINE</th><th>SLOT PLACEMENT</th></tr></thead>
                  <tbody>
                    {step.placementLog.map((l, idx) => (
                      <tr key={idx}>
                        <td>{idx + 1}</td>
                        <td style={{ fontWeight: 700 }}>{l.job}</td>
                        <td><FractionValue value={l.minTime} /></td>
                        <td>{l.machine}</td>
                        <td style={{ fontWeight: 700 }}>{l.position}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        }

        if (step.type === 'LPT_ASSIGNMENTS') {
          return (
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead><tr><th>STEP</th><th>JOB</th><th>pⱼ</th><th>ASSIGNED MACHINE</th><th>START – END</th></tr></thead>
                <tbody>
                  {step.assignmentLog.map((l) => (
                    <tr key={l.step}>
                      <td>{l.step}</td>
                      <td style={{ fontWeight: 700 }}>{l.job}</td>
                      <td><FractionValue value={l.p} /></td>
                      <td style={{ fontWeight: 700 }}>{l.assignedMachine}</td>
                      <td><FractionValue value={l.start} /> – <FractionValue value={l.end} /></td>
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
            {step.comparison && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: '10px' }}>
                  <div><strong>SEQUENCE:</strong> {step.sequence.join(' → ')}</div>
                  <div><strong>MEAN FLOW TIME:</strong> <FractionValue value={step.meanFlowTime} /></div>
                  <div><strong>WEIGHTED MEAN FLOW:</strong> <FractionValue value={step.weightedMeanFlowTime} /></div>
                  <div><strong>MAX LATENESS (L<sub>max</sub>):</strong> <FractionValue value={step.maxLateness} /></div>
                  <div><strong>TARDY JOBS (n<sub>T</sub>):</strong> {step.numTardy}</div>
                  <div><strong>TOTAL TARDINESS:</strong> <FractionValue value={step.totalTardiness} /></div>
                </div>
                <div className="solver-table-wrapper">
                  <table className="solver-table-full">
                    <thead><tr><th>RULE BENCHMARK</th><th>SEQUENCE</th><th>MEAN FLOW</th><th>MAX LATENESS</th><th>TARDY JOBS</th><th>TOTAL TARDINESS</th></tr></thead>
                    <tbody>
                      {step.comparison.map((c) => (
                        <tr key={c.rule} style={c.rule === step.rule ? { background: 'var(--surface-highlight)', fontWeight: 800 } : undefined}>
                          <td>{c.rule === 'MOORE_HODGSON' ? 'MOORE–HODGSON' : c.rule}</td>
                          <td>{c.sequence}</td>
                          <td><FractionValue value={c.meanFlowTime} /></td>
                          <td><FractionValue value={c.maxLateness} /></td>
                          <td>{c.numTardy}</td>
                          <td><FractionValue value={c.totalTardiness} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {step.flowSchedule && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: '10px' }}>
                  <div><strong>OPTIMAL SEQUENCE:</strong> {step.sequence.join(' → ')}</div>
                  <div><strong>MAKESPAN (C<sub>max</sub>):</strong> <FractionValue value={step.makespan} /></div>
                  <div><strong>M1 IDLE TIME:</strong> <FractionValue value={step.idleM1} /></div>
                  <div><strong>M2 IDLE TIME:</strong> <FractionValue value={step.idleM2} /></div>
                  {step.numMachines === 3 && <div><strong>M3 IDLE TIME:</strong> <FractionValue value={step.idleM3} /></div>}
                </div>
                <div className="solver-table-wrapper">
                  <table className="solver-table-full">
                    <thead>
                      <tr><th>JOB</th><th>M1 START–END</th><th>M2 START–END</th>{step.numMachines === 3 && <th>M3 START–END</th>}</tr>
                    </thead>
                    <tbody>
                      {step.flowSchedule.map((r) => (
                        <tr key={r.job}>
                          <td style={{ fontWeight: 700 }}>{r.job}</td>
                          <td>{r.m1Start} – {r.m1End}</td>
                          <td>{r.m2Start} – {r.m2End}</td>
                          {step.numMachines === 3 && <td>{r.m3Start} – {r.m3End}</td>}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {step.machines && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: '10px' }}>
                  <div><strong>MAKESPAN (C<sub>max</sub>):</strong> <FractionValue value={step.makespan} /></div>
                  <div><strong>LOWER BOUND:</strong> <FractionValue value={step.lowerBound} /></div>
                  <div><strong>UTILIZATION:</strong> {step.utilizationPct}%</div>
                </div>
                <div className="solver-table-wrapper">
                  <table className="solver-table-full">
                    <thead><tr><th>MACHINE</th><th>ASSIGNED JOBS</th><th>TOTAL LOAD</th></tr></thead>
                    <tbody>
                      {step.machines.map((m) => (
                        <tr key={m.machine}>
                          <td style={{ fontWeight: 700 }}>{m.machine}</td>
                          <td>{m.jobs.map((j) => `${j.job} (${j.start}–${j.end})`).join(', ')}</td>
                          <td style={{ fontWeight: 800 }}><FractionValue value={m.load} /></td>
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

export default SchedulingTheoryResults;
