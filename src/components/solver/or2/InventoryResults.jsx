import React from 'react';
import OR2ResultsShell from './OR2ResultsShell';
import { FractionValue } from '../SimplexTableau';
import { exportModelToJSON, exportInventoryToCSV } from '../../../services/exportService';

const InventoryResults = ({ results, onReset }) => {
  return (
    <OR2ResultsShell
      results={results}
      onReset={onReset}
      onExportJSON={() => exportModelToJSON(results, 'inventory_solution')}
      onExportCSV={() => exportInventoryToCSV(results, 'inventory_solution')}
      renderStep={(step) => {
        if (step.type === 'GIVEN') {
          return (
            <div className="solver-info-box">
              <div><strong>METHOD:</strong> {step.method}</div>
              {step.D !== undefined && <div><strong>ANNUAL DEMAND (D):</strong> <FractionValue value={step.D} /></div>}
              {step.P !== undefined && <div><strong>PRODUCTION RATE (P):</strong> <FractionValue value={step.P} /></div>}
              {step.K !== undefined && <div><strong>ORDER / SETUP COST (K):</strong> <FractionValue value={step.K} /></div>}
              {step.h !== undefined && <div><strong>HOLDING COST (h):</strong> <FractionValue value={step.h} /></div>}
              {step.dBar !== undefined && <div><strong>AVG DAILY DEMAND (d̄):</strong> <FractionValue value={step.dBar} />, σ<sub>d</sub> = <FractionValue value={step.sd} />, L = <FractionValue value={step.L} /> days</div>}
            </div>
          );
        }
        if (step.type === 'DISCOUNT_EVALUATION') {
          return (
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead>
                  <tr><th>TIER</th><th>QTY RANGE</th><th>UNIT PRICE</th><th>RAW EOQ</th><th>ADJUSTED Q</th><th>TOTAL ANNUAL COST</th><th>STATUS</th></tr>
                </thead>
                <tbody>
                  {step.evaluations.map((e) => (
                    <tr key={e.tier} style={e.tier === step.optimalTier ? { background: 'var(--surface-highlight)', fontWeight: 800 } : undefined}>
                      <td>{e.tier}</td>
                      <td>{e.minQty} – {e.maxQtyLabel}</td>
                      <td><FractionValue value={e.unitPrice} /></td>
                      <td><FractionValue value={e.rawEOQ} /></td>
                      <td><FractionValue value={e.adjustedQ} /></td>
                      <td><FractionValue value={e.totalCost} /></td>
                      <td>{e.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        if (step.method === 'ROP') {
          return (
            <div className="solver-card-elevated" style={{ padding: '16px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: '12px' }}>
              <div><strong>MEAN LEAD-TIME DEMAND (μ<sub>L</sub>):</strong> <FractionValue value={step.meanLeadDemand} /></div>
              <div><strong>LEAD-TIME STD DEV (σ<sub>DLT</sub>):</strong> <FractionValue value={step.sigmaL} /></div>
              <div><strong>SAFETY STOCK (SS):</strong> <FractionValue value={step.safetyStock} /></div>
              <div><strong>REORDER POINT (ROP):</strong> <FractionValue value={step.rop} /></div>
            </div>
          );
        }
        if (step.method === 'QUANTITY_DISCOUNT') {
          return (
            <div className="solver-card-elevated" style={{ padding: '16px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: '12px' }}>
              <div><strong>OPTIMAL TIER:</strong> Tier {step.optimalTier}</div>
              <div><strong>UNIT PRICE:</strong> <FractionValue value={step.unitPrice} /></div>
              <div><strong>OPTIMAL ORDER QTY (Q*):</strong> <FractionValue value={step.qStar} /></div>
              <div><strong>MINIMUM TOTAL ANNUAL COST:</strong> <FractionValue value={step.totalCost} /></div>
            </div>
          );
        }
        return (
          <div className="solver-card-elevated" style={{ padding: '16px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: '12px' }}>
            <div><strong>OPTIMAL LOT SIZE (Q*):</strong> <FractionValue value={step.qStar} /></div>
            {step.maxInventory !== undefined && <div><strong>MAX INVENTORY (I<sub>max</sub>):</strong> <FractionValue value={step.maxInventory} /></div>}
            {step.ordersPerYear !== undefined && <div><strong>ORDERS / YEAR (N):</strong> <FractionValue value={step.ordersPerYear} /></div>}
            {step.runsPerYear !== undefined && <div><strong>RUNS / YEAR:</strong> <FractionValue value={step.runsPerYear} /></div>}
            <div><strong>CYCLE LENGTH (DAYS):</strong> <FractionValue value={step.cycleDays} /></div>
            {step.rop !== undefined && <div><strong>DETERMINISTIC ROP:</strong> <FractionValue value={step.rop} /></div>}
            <div><strong>ORDER/SETUP + HOLDING COST:</strong> <FractionValue value={step.totalRelevantCost} /></div>
            <div><strong>TOTAL ANNUAL COST (INC. PURCHASE):</strong> <FractionValue value={step.totalCost} /></div>
          </div>
        );
      }}
    />
  );
};

export default InventoryResults;
