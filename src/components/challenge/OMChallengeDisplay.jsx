import React from 'react';
import { useNumberFormat } from '../../context/NumberFormatContext';
import { formatEmbeddedFractions } from '../../services/numberFormatService';
import MathText from '../common/MathText';

/**
 * OMChallengeDisplay
 * Renders problem formulation/tables for any Operations Management Daily Challenge
 * (used by both DailyChallengePage and ChallengeDetailModal).
 */
const OMChallengeDisplay = ({ model }) => {
  const { formatConfig } = useNumberFormat();
  if (!model || !model.solverModel) return null;

  const sm = model.solverModel;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', color: 'var(--text-main)' }}>
      <div style={{ fontSize: '0.9rem', fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
        <MathText text={formatEmbeddedFractions(model.prompt, formatConfig)} />
      </div>

      {(model.subType === 'SINGLE_MACHINE_SPT' || model.subType === 'SINGLE_MACHINE_MOORE') && (
        <div className="solver-table-wrapper">
          <table className="retro-matrix-table">
            <thead>
              <tr>
                <th>JOB</th>
                <th>PROC. TIME (pᵢ)</th>
                <th>DUE DATE (dᵢ)</th>
                <th>WEIGHT (wᵢ)</th>
              </tr>
            </thead>
            <tbody>
              {sm.singleJobs.map((j, i) => (
                <tr key={i}>
                  <td className="dim-header font-bold">{j.job}</td>
                  <td>{j.processingTime}</td>
                  <td>{j.dueDate}</td>
                  <td>{j.weight}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {model.subType === 'FLOW_SHOP_JOHNSON' && (
        <div className="solver-table-wrapper">
          <table className="retro-matrix-table">
            <thead>
              <tr>
                <th>JOB</th>
                <th>MACHINE 1 (t₁)</th>
                <th>MACHINE 2 (t₂)</th>
              </tr>
            </thead>
            <tbody>
              {sm.flowJobs.map((j, i) => (
                <tr key={i}>
                  <td className="dim-header font-bold">{j.job}</td>
                  <td>{j.m1}</td>
                  <td>{j.m2}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {model.subType === 'PARALLEL_LPT' && (
        <div className="solver-table-wrapper">
          <div className="solver-info-box" style={{ marginBottom: '10px' }}>
            <strong>IDENTICAL PARALLEL MACHINES:</strong> m = {sm.parallelMachines} · DISPATCH RULE: LPT
          </div>
          <table className="retro-matrix-table">
            <thead>
              <tr>
                <th>JOB</th>
                <th>PROCESSING TIME (pᵢ)</th>
              </tr>
            </thead>
            <tbody>
              {sm.parallelJobs.map((j, i) => (
                <tr key={i}>
                  <td className="dim-header font-bold">{j.job}</td>
                  <td>{j.processingTime}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(model.subType === 'CENTER_OF_GRAVITY' || model.subType === 'RECTILINEAR_MEDIAN') && (
        <div className="solver-table-wrapper">
          <table className="retro-matrix-table">
            <thead>
              <tr>
                <th>LOCATION</th>
                <th>X</th>
                <th>Y</th>
                <th>WEIGHT / VOLUME (wᵢ)</th>
              </tr>
            </thead>
            <tbody>
              {sm.points.map((pt, i) => (
                <tr key={i}>
                  <td className="dim-header font-bold">{pt.name}</td>
                  <td>{pt.x}</td>
                  <td>{pt.y}</td>
                  <td>{pt.weight}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {model.subType === 'BREAK_EVEN' && (
        <div className="solver-table-wrapper">
          <div className="solver-info-box" style={{ marginBottom: '10px' }}>
            <strong>TARGET ANNUAL VOLUME:</strong> Q = {sm.targetVolume} units
          </div>
          <table className="retro-matrix-table">
            <thead>
              <tr>
                <th>SITE</th>
                <th>FIXED COST (FC)</th>
                <th>VARIABLE COST (VC / unit)</th>
              </tr>
            </thead>
            <tbody>
              {sm.beSites.map((s, i) => (
                <tr key={i}>
                  <td className="dim-header font-bold">{s.site}</td>
                  <td>{s.fixedCost}</td>
                  <td>{s.variableCost}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {model.subType === 'FACTOR_RATING' && (
        <div className="solver-table-wrapper">
          <table className="retro-matrix-table">
            <thead>
              <tr>
                <th>SITE</th>
                {sm.factors.map((f, idx) => (
                  <th key={idx}>
                    {f.factor} (w={f.weight})
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sm.frSites.map((s, i) => (
                <tr key={i}>
                  <td className="dim-header font-bold">{s.site}</td>
                  {s.ratings.map((r, j) => (
                    <td key={j}>{r}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {model.subType === 'PAIRWISE_EXCHANGE' && (
        <div className="solver-table-wrapper">
          <div className="solver-info-box" style={{ marginBottom: '10px' }}>
            <strong>INITIAL 2×2 GRID ASSIGNMENT:</strong> Row 1 = [{sm.departments[0]}, {sm.departments[1]}] · Row 2 = [
            {sm.departments[2]}, {sm.departments[3]}] (Unit Rectilinear Adjacency)
          </div>
          <table className="retro-matrix-table">
            <thead>
              <tr>
                <th>FROM \ TO</th>
                {sm.departments.map((d) => (
                  <th key={d}>{d}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sm.flowMatrix.map((row, r) => (
                <tr key={r}>
                  <td className="dim-header font-bold">{sm.departments[r]}</td>
                  {row.map((val, c) => (
                    <td key={c}>{val}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {model.subType === 'LINE_BALANCING_RPW' && (
        <div className="solver-table-wrapper">
          <div className="solver-info-box" style={{ marginBottom: '10px' }}>
            <strong>CYCLE TIME (C):</strong> {sm.cycleTime} min/unit · RULE: RANKED POSITIONAL WEIGHT (RPW)
          </div>
          <table className="retro-matrix-table">
            <thead>
              <tr>
                <th>TASK</th>
                <th>PREDECESSOR(S)</th>
                <th>DURATION (tᵢ)</th>
              </tr>
            </thead>
            <tbody>
              {sm.tasks.map((t, i) => (
                <tr key={i}>
                  <td className="dim-header font-bold">{t.task}</td>
                  <td>{t.predecessor || '—'}</td>
                  <td>{t.duration}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(model.subType === 'FORECAST_SES' || model.subType === 'FORECAST_REGRESSION') && (
        <div className="solver-table-wrapper">
          <table className="retro-matrix-table">
            <thead>
              <tr>
                <th>PERIOD</th>
                <th>HISTORICAL DEMAND (Aₜ)</th>
              </tr>
            </thead>
            <tbody>
              {sm.tsPeriods.map((p, i) => (
                <tr key={i}>
                  <td className="dim-header font-bold">{p.period}</td>
                  <td>{p.demand}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {model.subType === 'AGGREGATE_CHASE' && (
        <div className="solver-table-wrapper">
          <div className="solver-info-box" style={{ marginBottom: '10px' }}>
            <strong>WORKFORCE & COSTS:</strong> Initial Workers = {sm.initialWorkers} · Output/Worker = {sm.unitsPerWorker} · Initial Inventory = {sm.initialInventory} · Regular Cost = {sm.regularCostPerUnit}/unit · Hiring = {sm.hiringCostPerWorker} · Firing = {sm.firingCostPerWorker} · Holding = {sm.holdingCostPerUnit}/unit
          </div>
          <table className="retro-matrix-table">
            <thead>
              <tr>
                <th>PERIOD</th>
                <th>DEMAND FORECAST</th>
              </tr>
            </thead>
            <tbody>
              {sm.aggPeriods.map((p, i) => (
                <tr key={i}>
                  <td className="dim-header font-bold">{p.period}</td>
                  <td>{p.demand}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(model.subType === 'CBA_SINGLE_NPV' || model.subType === 'CBA_SINGLE_BCR') && (
        <div className="solver-table-wrapper">
          <table className="retro-matrix-table">
            <thead>
              <tr>
                <th>DISCOUNT RATE</th>
                <th>HORIZON</th>
                <th>INITIAL COST (I₀)</th>
                <th>ANNUAL BENEFIT</th>
                <th>DISBENEFIT</th>
                <th>O&M COST</th>
                <th>SALVAGE</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{sm.discountRatePct}%</td>
                <td>{sm.horizon} yrs</td>
                <td>{sm.initialInvestment}</td>
                <td>{sm.annualBenefit}</td>
                <td>{sm.annualDisbenefit}</td>
                <td>{sm.annualOMCost}</td>
                <td>{sm.salvageValue}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {model.subType === 'CBA_INCREMENTAL_BCR' && (
        <div className="solver-table-wrapper">
          <div className="solver-info-box" style={{ marginBottom: '10px' }}>
            <strong>PARAMETERS:</strong> Discount Rate = {sm.discountRatePct}% · Horizon = {sm.horizon} years
          </div>
          <table className="retro-matrix-table">
            <thead>
              <tr>
                <th>ALTERNATIVE</th>
                <th>INITIAL COST</th>
                <th>ANNUAL BENEFIT</th>
                <th>DISBENEFIT</th>
                <th>O&M COST</th>
                <th>SALVAGE</th>
              </tr>
            </thead>
            <tbody>
              {sm.alternatives.map((a, i) => (
                <tr key={i}>
                  <td className="dim-header font-bold">{a.name}</td>
                  <td>{a.initialCost}</td>
                  <td>{a.annualBenefit}</td>
                  <td>{a.annualDisbenefit}</td>
                  <td>{a.annualOMCost}</td>
                  <td>{a.salvageValue}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {model.subType === 'LQ_OEE' && (
        <div className="solver-table-wrapper">
          <table className="retro-matrix-table">
            <thead>
              <tr>
                <th>PLANNED PROD. TIME</th>
                <th>UNPLANNED BREAKDOWNS</th>
                <th>SETUP / CHANGEOVER</th>
                <th>IDEAL CYCLE TIME</th>
                <th>TOTAL UNITS</th>
                <th>DEFECTS + STARTUP REJECTS</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{Number(sm.calendarTime) - Number(sm.plannedDowntime)} min</td>
                <td>{sm.unplannedBreakdowns} min</td>
                <td>{sm.setupChangeover} min</td>
                <td>{sm.idealCycleTime} min/unit</td>
                <td>{sm.totalUnitsProduced}</td>
                <td>{Number(sm.defectReworkUnits) + Number(sm.startupRejectUnits)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {model.subType === 'LQ_KANBAN' && (
        <div className="solver-table-wrapper">
          <table className="retro-matrix-table">
            <thead>
              <tr>
                <th>DAILY DEMAND (D)</th>
                <th>LEAD TIME (L DAYS)</th>
                <th>SAFETY FACTOR (S)</th>
                <th>CONTAINER CAPACITY (C)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{sm.dailyDemand} units/day</td>
                <td>{sm.leadTimeDays} days</td>
                <td>{sm.safetyFactorPct}%</td>
                <td>{sm.containerCapacity} units</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {model.subType === 'LQ_CAPABILITY' && (
        <div className="solver-table-wrapper">
          <table className="retro-matrix-table">
            <thead>
              <tr>
                <th>LOWER SPEC LIMIT (LSL)</th>
                <th>UPPER SPEC LIMIT (USL)</th>
                <th>PROCESS MEAN (μ)</th>
                <th>STD DEVIATION (σ)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{sm.lsl}</td>
                <td>{sm.usl}</td>
                <td>{sm.processMean}</td>
                <td>{sm.processStdDev}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default OMChallengeDisplay;
