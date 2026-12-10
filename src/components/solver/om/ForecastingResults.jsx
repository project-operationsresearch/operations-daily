import React from 'react';
import OR2ResultsShell from '../or2/OR2ResultsShell';
import { FractionValue } from '../SimplexTableau';
import { exportModelToJSON, exportForecastingToCSV } from '../../../services/exportService';

const ForecastingResults = ({ results, onReset }) => {
  return (
    <OR2ResultsShell
      results={results}
      onReset={onReset}
      onExportJSON={() => exportModelToJSON(results, 'forecasting_planning')}
      onExportCSV={() => exportForecastingToCSV(results, 'forecasting_planning')}
      renderStep={(step) => {
        if (step.type === 'GIVEN') {
          if (step.params) {
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div className="solver-info-box">
                  <strong>WORKFORCE & CAPACITIES:</strong> Initial Workers = {step.params.initialWorkers} · Output/Worker ={' '}
                  {step.params.unitsPerWorker} · Initial Inventory = {step.params.initialInventory} · Max Overtime ={' '}
                  {step.params.overtimeCapacityPerPeriod} · Max Subcontract = {step.params.subcontractCapacityPerPeriod}
                </div>
                <div className="solver-table-wrapper">
                  <table className="solver-table-full">
                    <thead>
                      <tr>
                        <th>PERIOD</th>
                        {step.periods.map((p) => (
                          <th key={p.period}>{p.period}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td style={{ fontWeight: 700 }}>DEMAND FORECAST</td>
                        {step.periods.map((p) => (
                          <td key={p.period}><FractionValue value={p.demand} /></td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            );
          }

          return (
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead>
                  <tr>
                    <th>PERIOD</th>
                    <th>INDEX t</th>
                    <th>ACTUAL DEMAND (Aₜ)</th>
                  </tr>
                </thead>
                <tbody>
                  {step.periods.map((p) => (
                    <tr key={p.period}>
                      <td style={{ fontWeight: 700 }}>{p.period}</td>
                      <td>{p.t}</td>
                      <td><FractionValue value={p.demand} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (step.type === 'FORECAST_TABLE') {
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead>
                    <tr>
                      <th>PERIOD</th>
                      <th>ACTUAL (Aₜ)</th>
                      {step.method === 'HOLT' && (
                        <>
                          <th>LEVEL (Lₜ)</th>
                          <th>TREND (Tₜ)</th>
                        </>
                      )}
                      {step.method === 'LINEAR_REGRESSION' && (
                        <>
                          <th>TREND LINE (Ŷₜ)</th>
                          {step.seasonalIndexes && <th>SEASONAL INDEX</th>}
                        </>
                      )}
                      <th>FORECAST (Fₜ)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {step.rows.map((r) => (
                      <tr key={r.period}>
                        <td style={{ fontWeight: 700 }}>{r.period}</td>
                        <td><FractionValue value={r.demand} /></td>
                        {step.method === 'HOLT' && (
                          <>
                            <td><FractionValue value={r.level} /></td>
                            <td><FractionValue value={r.trend} /></td>
                          </>
                        )}
                        {step.method === 'LINEAR_REGRESSION' && (
                          <>
                            <td><FractionValue value={r.trendValue} /></td>
                            {step.seasonalIndexes && (
                              <td><FractionValue value={r.seasonalIndex} /></td>
                            )}
                          </>
                        )}
                        <td style={{ fontWeight: 800 }}>
                          {r.forecast !== null ? <FractionValue value={r.forecast} /> : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {step.seasonalIndexes && (
                <div className="solver-table-wrapper">
                  <table className="solver-table-full">
                    <thead>
                      <tr>
                        <th>SEASONAL BUCKET</th>
                        <th>RAW RATIO</th>
                        <th>NORMALIZED SEASONAL INDEX (Sₛ)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {step.seasonalIndexes.map((s) => (
                        <tr key={s.season}>
                          <td style={{ fontWeight: 700 }}>{s.season}</td>
                          <td><FractionValue value={s.rawRatio} /></td>
                          <td style={{ fontWeight: 800 }}><FractionValue value={s.index} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        }

        if (step.type === 'ERROR_DIAGNOSTICS') {
          const d = step.diagnostics;
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead>
                    <tr>
                      <th>PERIOD</th>
                      <th>ERROR (eₜ)</th>
                      <th>|eₜ|</th>
                      <th>eₜ²</th>
                      <th>APE %</th>
                      <th>RUNNING CFE</th>
                      <th>TRACKING SIGNAL</th>
                      <th>BIAS STATUS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {step.rows.map((r) => (
                      <tr key={r.period}>
                        <td style={{ fontWeight: 700 }}>{r.period}</td>
                        <td>{r.error !== null ? <FractionValue value={r.error} /> : '—'}</td>
                        <td>{r.absError !== null ? <FractionValue value={r.absError} /> : '—'}</td>
                        <td>{r.sqError !== null ? <FractionValue value={r.sqError} /> : '—'}</td>
                        <td>{r.apePct !== null ? `${r.apePct}%` : '—'}</td>
                        <td>{r.cfe !== null ? <FractionValue value={r.cfe} /> : '—'}</td>
                        <td style={{ fontWeight: 700 }}>
                          {r.trackingSignal !== null ? <FractionValue value={r.trackingSignal} /> : '—'}
                        </td>
                        <td style={{ fontWeight: 700, color: r.tsOutOfControl ? 'var(--danger-color, #ff6b6b)' : 'var(--text-main)' }}>
                          {r.trackingSignal === null ? '—' : r.tsOutOfControl ? `OUT OF LIMITS (±${d.trackingThreshold})` : 'IN CONTROL'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="solver-info-box">
                <strong>DIAGNOSTICS:</strong> MAD = {d.mad} · MSE = {d.mse} · RMSE = {d.rmse} · MAPE = {d.mape ?? 'N/A'}% · Final Tracking Signal = {d.finalTrackingSignal}
              </div>
            </div>
          );
        }

        if (step.type === 'AGGREGATE_STRATEGY_TABLE') {
          const st = step.strategy;
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead>
                    <tr>
                      <th>PERIOD</th>
                      <th>DEMAND</th>
                      <th>WORKERS</th>
                      <th>HIRED</th>
                      <th>FIRED</th>
                      <th>REGULAR</th>
                      <th>OVERTIME</th>
                      <th>SUBCONTRACT</th>
                      <th>END INV.</th>
                      <th>BACKORDER</th>
                      <th>COST</th>
                    </tr>
                  </thead>
                  <tbody>
                    {st.rows.map((r) => (
                      <tr key={r.period}>
                        <td style={{ fontWeight: 700 }}>{r.period}</td>
                        <td><FractionValue value={r.demand} /></td>
                        <td>{r.workers}</td>
                        <td>{r.hired}</td>
                        <td>{r.fired}</td>
                        <td><FractionValue value={r.regularUnits} /></td>
                        <td><FractionValue value={r.overtimeUnits} /></td>
                        <td><FractionValue value={r.subcontractUnits} /></td>
                        <td><FractionValue value={r.endInventory} /></td>
                        <td><FractionValue value={r.backorder} /></td>
                        <td style={{ fontWeight: 800 }}><FractionValue value={r.periodCost} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="solver-info-box">
                <strong>COST TOTALS:</strong> Regular = {st.totals.regularCost} · Overtime = {st.totals.overtimeCost} · Subcontract = {st.totals.subcontractCost} · Hire/Fire = {st.totals.hireCost + st.totals.fireCost} · Holding/Backorder = {st.totals.holdingCost + st.totals.backorderCost} · <strong>Total = {st.totalCost}</strong>
              </div>
            </div>
          );
        }

        // FINAL_ANSWER
        if (results.mode === 'AGGREGATE_PLANNING') {
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead>
                    <tr>
                      <th>STRATEGY</th>
                      <th>REGULAR COST</th>
                      <th>OVERTIME & SUBCONTRACT</th>
                      <th>HIRE & FIRE</th>
                      <th>HOLDING & BACKORDER</th>
                      <th>TOTAL PLAN COST</th>
                    </tr>
                  </thead>
                  <tbody>
                    {step.strategies.map((s) => (
                      <tr
                        key={s.key}
                        style={s.key === step.bestStrategy.key ? { background: 'var(--surface-highlight)' } : undefined}
                      >
                        <td style={{ fontWeight: 800 }}>{s.name}</td>
                        <td><FractionValue value={s.totals.regularCost} /></td>
                        <td><FractionValue value={s.totals.overtimeCost + s.totals.subcontractCost} /></td>
                        <td><FractionValue value={s.totals.hireCost + s.totals.fireCost} /></td>
                        <td><FractionValue value={s.totals.holdingCost + s.totals.backorderCost} /></td>
                        <td style={{ fontWeight: 800 }}><FractionValue value={s.totalCost} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="solver-kpi-card">
                <span className="solver-kpi-label">LOWEST-COST AGGREGATE STRATEGY</span>
                <span className="solver-kpi-value">
                  {step.bestStrategy.name} · TOTAL COST = <FractionValue value={step.bestStrategy.totalCost} /> (SAVES <FractionValue value={step.savingsVsWorst} /> VS HIGHEST-COST OPTION)
                </span>
              </div>
            </div>
          );
        }

        const d = step.diagnostics;
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' }}>
              <div className="solver-kpi-card">
                <span className="solver-kpi-label">NEXT FORECAST ({step.futureForecasts[0]?.period})</span>
                <span className="solver-kpi-value"><FractionValue value={step.nextForecast} /></span>
              </div>
              <div className="solver-kpi-card">
                <span className="solver-kpi-label">MEAN ABSOLUTE DEVIATION (MAD)</span>
                <span className="solver-kpi-value"><FractionValue value={d.mad} /></span>
              </div>
              <div className="solver-kpi-card">
                <span className="solver-kpi-label">ROOT MEAN SQUARED ERROR (RMSE)</span>
                <span className="solver-kpi-value"><FractionValue value={d.rmse} /></span>
              </div>
              <div className="solver-kpi-card">
                <span className="solver-kpi-label">MEAN ABSOLUTE PERCENT ERROR</span>
                <span className="solver-kpi-value">{d.mape !== null ? `${d.mape}%` : 'N/A'}</span>
              </div>
              <div className="solver-kpi-card">
                <span className="solver-kpi-label">TRACKING SIGNAL BIAS</span>
                <span className="solver-kpi-value">
                  <FractionValue value={d.finalTrackingSignal} /> ({d.inControl ? 'IN CONTROL' : 'BIAS ALERT'})
                </span>
              </div>
            </div>

            {step.futureForecasts.length > 1 && (
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead>
                    <tr>
                      <th>MULTI-STEP HORIZON</th>
                      {step.futureForecasts.map((f) => (
                        <th key={f.period}>{f.period} (h={f.stepAhead})</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td style={{ fontWeight: 700 }}>PROJECTED FORECAST</td>
                      {step.futureForecasts.map((f) => (
                        <td key={f.period} style={{ fontWeight: 800 }}><FractionValue value={f.forecast} /></td>
                      ))}
                    </tr>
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

export default ForecastingResults;
