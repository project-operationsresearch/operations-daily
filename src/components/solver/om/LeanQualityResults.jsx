import React from 'react';
import OR2ResultsShell from '../or2/OR2ResultsShell';
import { FractionValue } from '../SimplexTableau';
import { exportModelToJSON, exportLeanQualityToCSV } from '../../../services/exportService';

const LeanQualityResults = ({ results, onReset }) => {
  return (
    <OR2ResultsShell
      results={results}
      onReset={onReset}
      onExportJSON={() => exportModelToJSON(results, 'lean_maintenance_quality')}
      onExportCSV={() => exportLeanQualityToCSV(results, 'lean_maintenance_quality')}
      renderStep={(step) => {
        if (step.type === 'GIVEN') {
          if (step.inputs) {
            return (
              <div className="solver-info-box">
                <strong>SHIFT SUMMARY:</strong> Calendar Time = {step.inputs.calendarTime} min · Planned Production ={' '}
                {step.inputs.plannedProductionTime} min · Operating Time = {step.inputs.operatingTime} min · Ideal Cycle ={' '}
                {step.inputs.idealCycleTime} min/unit · Good Units = {step.inputs.goodUnits} / {step.inputs.totalUnits}
              </div>
            );
          }
          if (step.components) {
            return (
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead>
                    <tr>
                      <th>COMPONENT</th>
                      <th>RELIABILITY (Rᵢ)</th>
                      <th>FAILURE PROBABILITY (1 − Rᵢ)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {step.components.map((c) => (
                      <tr key={c.name}>
                        <td style={{ fontWeight: 700 }}>{c.name}</td>
                        <td><FractionValue value={c.reliability} /></td>
                        <td><FractionValue value={c.unreliability} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }
          if (step.processSteps) {
            return (
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead>
                    <tr>
                      <th>PROCESS STEP</th>
                      <th>VALUE-ADDED TIME</th>
                      <th>NON-VALUE-ADDED TIME</th>
                      <th>TOTAL LEAD TIME</th>
                      <th>FIRST-PASS YIELD %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {step.processSteps.map((s) => (
                      <tr key={s.step}>
                        <td style={{ fontWeight: 700 }}>{s.step}</td>
                        <td><FractionValue value={s.vaTime} /></td>
                        <td><FractionValue value={s.nvaTime} /></td>
                        <td><FractionValue value={s.stepLeadTime} /></td>
                        <td>{s.fpyPct}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }
          if (step.subMode === 'FMEA') {
            return (
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead>
                    <tr>
                      <th>FAILURE MODE</th>
                      <th>SEVERITY (S)</th>
                      <th>OCCURRENCE (O)</th>
                      <th>DETECTION (D)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {step.rawItems.map((it) => (
                      <tr key={it.failureMode}>
                        <td style={{ fontWeight: 700 }}>{it.failureMode}</td>
                        <td>{it.severity}</td>
                        <td>{it.occurrence}</td>
                        <td>{it.detection}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }
          if (step.subMode === 'PARETO') {
            return (
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead>
                    <tr>
                      <th>CAUSE / DEFECT CATEGORY</th>
                      <th>OBSERVED FREQUENCY</th>
                    </tr>
                  </thead>
                  <tbody>
                    {step.rawItems.map((it) => (
                      <tr key={it.cause}>
                        <td style={{ fontWeight: 700 }}>{it.cause}</td>
                        <td><FractionValue value={it.frequency} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }
          if (step.subMode === 'CAPABILITY') {
            return (
              <div className="solver-info-box">
                <strong>ENGINEERING SPECIFICATIONS:</strong> LSL = {step.lsl} · USL = {step.usl} · Process Mean μ = {step.processMean} · Standard Deviation σ = {step.processStdDev}
              </div>
            );
          }
          return (
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead>
                  <tr>
                    <th>SUBGROUP / SAMPLE</th>
                    {step.chartType === 'XBAR_R' ? (
                      <>
                        <th>SUBGROUP MEAN (X̄)</th>
                        <th>RANGE (R)</th>
                      </>
                    ) : step.chartType === 'P_CHART' ? (
                      <>
                        <th>DEFECTIVES</th>
                        <th>PROPORTION (p)</th>
                      </>
                    ) : (
                      <th>DEFECT COUNT (c)</th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {step.rows.map((r) => (
                    <tr key={r.label}>
                      <td style={{ fontWeight: 700 }}>{r.label}</td>
                      {step.chartType === 'XBAR_R' ? (
                        <>
                          <td><FractionValue value={r.mean} /></td>
                          <td><FractionValue value={r.range} /></td>
                        </>
                      ) : step.chartType === 'P_CHART' ? (
                        <>
                          <td>{r.defectives}</td>
                          <td><FractionValue value={r.proportion} /></td>
                        </>
                      ) : (
                        <td>{r.count}</td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (step.type === 'OEE_BREAKDOWN') {
          return (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' }}>
              <div className="solver-kpi-card"><span className="solver-kpi-label">AVAILABILITY</span><span className="solver-kpi-value">{step.availabilityPct}%</span></div>
              <div className="solver-kpi-card"><span className="solver-kpi-label">PERFORMANCE</span><span className="solver-kpi-value">{step.performancePct}%</span></div>
              <div className="solver-kpi-card"><span className="solver-kpi-label">QUALITY RATE</span><span className="solver-kpi-value">{step.qualityPct}%</span></div>
              <div className="solver-kpi-card"><span className="solver-kpi-label">LOADING RATIO</span><span className="solver-kpi-value">{step.loadingRatioPct}%</span></div>
              <div className="solver-kpi-card"><span className="solver-kpi-label">OEE</span><span className="solver-kpi-value">{step.oeePct}%</span></div>
              <div className="solver-kpi-card"><span className="solver-kpi-label">TEEP</span><span className="solver-kpi-value">{step.teepPct}%</span></div>
            </div>
          );
        }

        if (step.type === 'SIX_BIG_LOSSES') {
          return (
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead>
                  <tr>
                    <th>LOSS CATEGORY</th>
                    <th>SIX BIG LOSSES DRIVER</th>
                    <th>TIME LOST (MIN)</th>
                    <th>% OF PLANNED TIME</th>
                  </tr>
                </thead>
                <tbody>
                  {step.sixBigLosses.map((l) => (
                    <tr key={l.lossName}>
                      <td style={{ fontWeight: 700 }}>{l.category}</td>
                      <td>{l.lossName}</td>
                      <td><FractionValue value={l.minutesLost} /></td>
                      <td style={{ fontWeight: 700 }}>{l.pctOfPlanned}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (step.type === 'RELIABILITY_STEPS') {
          return (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: '10px' }}>
              <div className="solver-kpi-card"><span className="solver-kpi-label">MTBF</span><span className="solver-kpi-value"><FractionValue value={step.mtbf} /></span></div>
              <div className="solver-kpi-card"><span className="solver-kpi-label">MTTR</span><span className="solver-kpi-value"><FractionValue value={step.mttr} /></span></div>
              <div className="solver-kpi-card"><span className="solver-kpi-label">INHERENT AVAILABILITY</span><span className="solver-kpi-value">{step.inherentAvailabilityPct}%</span></div>
              <div className="solver-kpi-card"><span className="solver-kpi-label">SERIES RELIABILITY</span><span className="solver-kpi-value">{step.seriesReliabilityPct}%</span></div>
              <div className="solver-kpi-card"><span className="solver-kpi-label">PARALLEL RELIABILITY</span><span className="solver-kpi-value">{step.parallelReliabilityPct}%</span></div>
            </div>
          );
        }

        if (step.type === 'LEAN_DERIVATION') {
          return (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: '10px' }}>
              <div className="solver-kpi-card"><span className="solver-kpi-label">TAKT TIME</span><span className="solver-kpi-value">{step.taktTimeMin} min ({step.taktTimeSec} s)</span></div>
              <div className="solver-kpi-card"><span className="solver-kpi-label">KANBAN CONTAINERS (N)</span><span className="solver-kpi-value">{step.kanbanContainers} (exact {step.kanbanExact})</span></div>
              <div className="solver-kpi-card"><span className="solver-kpi-label">MAX WIP CAP</span><span className="solver-kpi-value">{step.maxWipUnits} units</span></div>
              <div className="solver-kpi-card"><span className="solver-kpi-label">PROCESS CYCLE EFFICIENCY</span><span className="solver-kpi-value">{step.pcePct}% ({step.valueAddedTime} / {step.totalLeadTime})</span></div>
              <div className="solver-kpi-card"><span className="solver-kpi-label">ROLLED THROUGHPUT YIELD</span><span className="solver-kpi-value">{step.rtyPct}%</span></div>
            </div>
          );
        }

        if (step.type === 'FMEA_TABLE') {
          return (
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead>
                  <tr>
                    <th>RANK</th>
                    <th>FAILURE MODE</th>
                    <th>S</th>
                    <th>O</th>
                    <th>D</th>
                    <th>RPN (S×O×D)</th>
                    <th>RISK PRIORITY</th>
                  </tr>
                </thead>
                <tbody>
                  {step.rows.map((r) => (
                    <tr key={r.failureMode} style={r.rank === 1 ? { background: 'var(--surface-highlight)' } : undefined}>
                      <td style={{ fontWeight: 700 }}>#{r.rank}</td>
                      <td style={{ fontWeight: 700 }}>{r.failureMode}</td>
                      <td>{r.severity}</td>
                      <td>{r.occurrence}</td>
                      <td>{r.detection}</td>
                      <td style={{ fontWeight: 800 }}>{r.rpn}</td>
                      <td style={{ fontWeight: 700 }}>{r.riskTier}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (step.type === 'PARETO_TABLE') {
          return (
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead>
                  <tr>
                    <th>RANK</th>
                    <th>CAUSE / DEFECT</th>
                    <th>FREQUENCY</th>
                    <th>SHARE %</th>
                    <th>CUMULATIVE %</th>
                    <th>PARETO CLASS</th>
                  </tr>
                </thead>
                <tbody>
                  {step.rows.map((r) => (
                    <tr key={r.cause} style={r.isVitalFew ? { background: 'var(--surface-highlight)' } : undefined}>
                      <td style={{ fontWeight: 700 }}>#{r.rank}</td>
                      <td style={{ fontWeight: 700 }}>{r.cause}</td>
                      <td><FractionValue value={r.frequency} /></td>
                      <td>{r.pctShare}%</td>
                      <td style={{ fontWeight: 800 }}>{r.cumulativePct}%</td>
                      <td style={{ fontWeight: 700 }}>{r.classification}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (step.type === 'CAPABILITY_STEPS') {
          return (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' }}>
              <div className="solver-kpi-card"><span className="solver-kpi-label">POTENTIAL CAPABILITY (C<sub>p</sub>)</span><span className="solver-kpi-value"><FractionValue value={step.cp} /></span></div>
              <div className="solver-kpi-card"><span className="solver-kpi-label">ACTUAL CAPABILITY (C<sub>pk</sub>)</span><span className="solver-kpi-value"><FractionValue value={step.cpk} /></span></div>
              <div className="solver-kpi-card"><span className="solver-kpi-label">UPPER / LOWER (C<sub>pu</sub> / C<sub>pl</sub>)</span><span className="solver-kpi-value">{step.cpu} / {step.cpl}</span></div>
              <div className="solver-kpi-card"><span className="solver-kpi-label">SIGMA LEVEL (3·C<sub>pk</sub>)</span><span className="solver-kpi-value">{step.sigmaLevel}σ</span></div>
              <div className="solver-kpi-card"><span className="solver-kpi-label">EXPECTED DPMO</span><span className="solver-kpi-value"><FractionValue value={step.dpmo} /></span></div>
              <div className="solver-kpi-card"><span className="solver-kpi-label">IN-SPEC YIELD</span><span className="solver-kpi-value">{step.yieldPct}%</span></div>
            </div>
          );
        }

        if (step.type === 'SPC_CHART_TABLE') {
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead>
                    <tr>
                      <th>SUBGROUP</th>
                      {step.chartType === 'XBAR_R' ? (
                        <>
                          <th>X̄</th>
                          <th>X̄ STATUS</th>
                          <th>RANGE (R)</th>
                          <th>R STATUS</th>
                        </>
                      ) : step.chartType === 'P_CHART' ? (
                        <>
                          <th>DEFECTIVES</th>
                          <th>PROPORTION (p)</th>
                          <th>CONTROL STATUS</th>
                        </>
                      ) : (
                        <>
                          <th>DEFECT COUNT (c)</th>
                          <th>CONTROL STATUS</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {step.rows.map((r) => (
                      <tr key={r.label}>
                        <td style={{ fontWeight: 700 }}>{r.label}</td>
                        {step.chartType === 'XBAR_R' ? (
                          <>
                            <td><FractionValue value={r.mean} /></td>
                            <td style={{ fontWeight: 700 }}>{r.xBarStatus}</td>
                            <td><FractionValue value={r.range} /></td>
                            <td style={{ fontWeight: 700 }}>{r.rStatus}</td>
                          </>
                        ) : step.chartType === 'P_CHART' ? (
                          <>
                            <td>{r.defectives}</td>
                            <td><FractionValue value={r.proportion} /></td>
                            <td style={{ fontWeight: 700 }}>{r.status}</td>
                          </>
                        ) : (
                          <>
                            <td>{r.count}</td>
                            <td style={{ fontWeight: 700 }}>{r.status}</td>
                          </>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        }

        // FINAL_ANSWER
        if (results.mode === 'OEE_TEEP') {
          return (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: '10px' }}>
              <div className="solver-kpi-card"><span className="solver-kpi-label">OVERALL EQUIPMENT EFFECTIVENESS</span><span className="solver-kpi-value">{step.oeePct}%</span></div>
              <div className="solver-kpi-card"><span className="solver-kpi-label">TOTAL EFFECTIVE EQUIPMENT PROD.</span><span className="solver-kpi-value">{step.teepPct}%</span></div>
              <div className="solver-kpi-card"><span className="solver-kpi-label">AVAILABILITY · PERFORMANCE · QUALITY</span><span className="solver-kpi-value">{step.availabilityPct}% · {step.performancePct}% · {step.qualityPct}%</span></div>
              <div className="solver-kpi-card"><span className="solver-kpi-label">BENCHMARK CLASSIFICATION</span><span className="solver-kpi-value">{step.benchmarkTier}</span></div>
            </div>
          );
        }
        if (results.mode === 'RELIABILITY') {
          return (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: '10px' }}>
              <div className="solver-kpi-card"><span className="solver-kpi-label">MEAN TIME BETWEEN FAILURES</span><span className="solver-kpi-value"><FractionValue value={step.mtbf} /></span></div>
              <div className="solver-kpi-card"><span className="solver-kpi-label">MEAN TIME TO REPAIR</span><span className="solver-kpi-value"><FractionValue value={step.mttr} /></span></div>
              <div className="solver-kpi-card"><span className="solver-kpi-label">INHERENT AVAILABILITY (Aᵢ)</span><span className="solver-kpi-value">{step.inherentAvailabilityPct}%</span></div>
              <div className="solver-kpi-card"><span className="solver-kpi-label">SERIES / PARALLEL SYSTEM R</span><span className="solver-kpi-value">{step.seriesReliabilityPct}% / {step.parallelReliabilityPct}%</span></div>
            </div>
          );
        }
        if (results.mode === 'LEAN_FLOW') {
          return (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: '10px' }}>
              <div className="solver-kpi-card"><span className="solver-kpi-label">TAKT TIME PACE</span><span className="solver-kpi-value">{step.taktTimeMin} min ({step.taktTimeSec} sec)</span></div>
              <div className="solver-kpi-card"><span className="solver-kpi-label">KANBAN CONTAINERS (N)</span><span className="solver-kpi-value">{step.kanbanContainers} containers</span></div>
              <div className="solver-kpi-card"><span className="solver-kpi-label">PROCESS CYCLE EFFICIENCY (PCE)</span><span className="solver-kpi-value">{step.pcePct}%</span></div>
              <div className="solver-kpi-card"><span className="solver-kpi-label">ROLLED THROUGHPUT YIELD (RTY)</span><span className="solver-kpi-value">{step.rtyPct}%</span></div>
            </div>
          );
        }
        if (results.mode === 'FMEA_PARETO') {
          return step.subMode === 'PARETO' ? (
            <div className="solver-kpi-card">
              <span className="solver-kpi-label">TOP VITAL FEW CAUSE (80/20 ANALYSIS)</span>
              <span className="solver-kpi-value">
                {step.topCause.cause} ({step.topCause.pctShare}% of {step.totalFrequency} observations) · {step.vitalFew.length} Vital Few Cause(s)
              </span>
            </div>
          ) : (
            <div className="solver-kpi-card">
              <span className="solver-kpi-label">HIGHEST RISK PRIORITY NUMBER (RPN)</span>
              <span className="solver-kpi-value">
                {step.highestItem.failureMode} · RPN = {step.highestItem.rpn} ({step.highestItem.riskTier}) · Cumulative RPN = {step.totalRPN}
              </span>
            </div>
          );
        }

        return step.subMode === 'SPC' ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: '10px' }}>
            <div className="solver-kpi-card">
              <span className="solver-kpi-label">STATISTICAL CONTROL STATUS</span>
              <span className="solver-kpi-value">{step.processInControl ? 'IN STATISTICAL CONTROL' : `OUT OF CONTROL (${step.outOfControlSubgroups.join(', ')})`}</span>
            </div>
            {step.chartType === 'XBAR_R' ? (
              <>
                <div className="solver-kpi-card"><span className="solver-kpi-label">X̄ LIMITS [LCL, CL, UCL]</span><span className="solver-kpi-value">{step.xBarLCL} / {step.grandMean} / {step.xBarUCL}</span></div>
                <div className="solver-kpi-card"><span className="solver-kpi-label">R LIMITS [LCL, CL, UCL]</span><span className="solver-kpi-value">{step.rLCL} / {step.rBar} / {step.rUCL}</span></div>
              </>
            ) : (
              <div className="solver-kpi-card"><span className="solver-kpi-label">CONTROL LIMITS [LCL, CL, UCL]</span><span className="solver-kpi-value">{step.lcl} / {step.centerLine} / {step.ucl}</span></div>
            )}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(165px, 1fr))', gap: '10px' }}>
            <div className="solver-kpi-card"><span className="solver-kpi-label">CAPABILITY INDICES (C<sub>p</sub> / C<sub>pk</sub>)</span><span className="solver-kpi-value">{step.cp} / {step.cpk}</span></div>
            <div className="solver-kpi-card"><span className="solver-kpi-label">SIGMA LEVEL</span><span className="solver-kpi-value">{step.sigmaLevel}σ</span></div>
            <div className="solver-kpi-card"><span className="solver-kpi-label">DEFECTS PER MILLION (DPMO)</span><span className="solver-kpi-value"><FractionValue value={step.dpmo} /></span></div>
            <div className="solver-kpi-card"><span className="solver-kpi-label">PROCESS VERDICT</span><span className="solver-kpi-value">{step.verdict}</span></div>
          </div>
        );
      }}
    />
  );
};

export default LeanQualityResults;
