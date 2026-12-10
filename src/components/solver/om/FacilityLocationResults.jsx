import React from 'react';
import OR2ResultsShell from '../or2/OR2ResultsShell';
import { FractionValue } from '../SimplexTableau';
import { exportModelToJSON, exportFacilityLocationToCSV } from '../../../services/exportService';

const FacilityLocationResults = ({ results, onReset }) => {
  return (
    <OR2ResultsShell
      results={results}
      onReset={onReset}
      onExportJSON={() => exportModelToJSON(results, 'facility_location')}
      onExportCSV={() => exportFacilityLocationToCSV(results, 'facility_location')}
      renderStep={(step) => {
        if (step.type === 'GIVEN') {
          if (step.points) {
            return (
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead><tr><th>LOCATION</th><th>X</th><th>Y</th><th>WEIGHT (wᵢ)</th></tr></thead>
                  <tbody>
                    {step.points.map((pt) => (
                      <tr key={pt.name}>
                        <td style={{ fontWeight: 700 }}>{pt.name}</td>
                        <td><FractionValue value={pt.x} /></td>
                        <td><FractionValue value={pt.y} /></td>
                        <td><FractionValue value={pt.weight} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }
          if (step.sites) {
            return (
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead><tr><th>SITE</th><th>FIXED COST (FC)</th><th>VARIABLE COST / UNIT (VC)</th></tr></thead>
                  <tbody>
                    {step.sites.map((s) => (
                      <tr key={s.site}>
                        <td style={{ fontWeight: 700 }}>{s.site}</td>
                        <td><FractionValue value={s.fixedCost} /></td>
                        <td><FractionValue value={s.variableCost} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }
          return (
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead>
                  <tr><th>SITE</th>{step.factors.map((f) => <th key={f.factor}>{f.factor} (w={f.weight})</th>)}<th>TOTAL SCORE</th></tr>
                </thead>
                <tbody>
                  {step.siteScores.map((s) => (
                    <tr key={s.site}>
                      <td style={{ fontWeight: 700 }}>{s.site}</td>
                      {s.ratings.map((r, i) => <td key={i}><FractionValue value={r} /></td>)}
                      <td style={{ fontWeight: 800 }}><FractionValue value={s.totalScore} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (step.type === 'CENTROID_CALC') {
          return (
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead><tr><th>LOCATION</th><th>wᵢ·xᵢ</th><th>wᵢ·yᵢ</th><th>EUCLIDEAN DIST dᵢ</th><th>WEIGHTED DIST wᵢ·dᵢ</th></tr></thead>
                <tbody>
                  {step.distances.map((d) => (
                    <tr key={d.name}>
                      <td style={{ fontWeight: 700 }}>{d.name}</td>
                      <td><FractionValue value={d.wx} /></td>
                      <td><FractionValue value={d.wy} /></td>
                      <td><FractionValue value={d.distance} /></td>
                      <td><FractionValue value={d.weightedDistance} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (step.type === 'MEDIAN_TABLES') {
          return (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: '14px' }}>
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead><tr><th>LOC (SORTED X)</th><th>xᵢ</th><th>wᵢ</th><th>CUM W</th></tr></thead>
                  <tbody>
                    {step.xRows.map((r) => (
                      <tr key={r.name} style={r.coord === step.optimalX ? { background: 'var(--surface-highlight)' } : undefined}>
                        <td>{r.name}</td><td><FractionValue value={r.coord} /></td><td><FractionValue value={r.weight} /></td><td style={{ fontWeight: 700 }}><FractionValue value={r.cumWeight} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead><tr><th>LOC (SORTED Y)</th><th>yᵢ</th><th>wᵢ</th><th>CUM W</th></tr></thead>
                  <tbody>
                    {step.yRows.map((r) => (
                      <tr key={r.name} style={r.coord === step.optimalY ? { background: 'var(--surface-highlight)' } : undefined}>
                        <td>{r.name}</td><td><FractionValue value={r.coord} /></td><td><FractionValue value={r.weight} /></td><td style={{ fontWeight: 700 }}><FractionValue value={r.cumWeight} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        }

        if (step.type === 'CROSSOVER_ANALYSIS') {
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead><tr><th>SITE PAIR</th><th>CROSSOVER VOLUME (Q)</th><th>TOTAL COST AT Q</th></tr></thead>
                  <tbody>
                    {step.crossoverPoints.length === 0 ? (
                      <tr><td colSpan={3}>No positive crossover volume between sites.</td></tr>
                    ) : (
                      step.crossoverPoints.map((c) => (
                        <tr key={c.pair}><td>{c.pair}</td><td><FractionValue value={c.volume} /></td><td><FractionValue value={c.totalCost} /></td></tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          );
        }

        // FINAL_ANSWER
        return (
          <div className="solver-card-elevated" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {step.optimalX !== undefined && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))', gap: '10px' }}>
                <div><strong>OPTIMAL x*:</strong> <FractionValue value={step.optimalX} /></div>
                <div><strong>OPTIMAL y*:</strong> <FractionValue value={step.optimalY} /></div>
                <div><strong>TOTAL WEIGHTED DISTANCE:</strong> <FractionValue value={step.totalWeightedDistance} /></div>
                {step.xRange && <div><strong>MEDIAN INTERVALS:</strong> X ∈ {step.xRange}, Y ∈ {step.yRange}</div>}
              </div>
            )}
            {step.volumeRanges && (
              <>
                <div className="solver-table-wrapper">
                  <table className="solver-table-full">
                    <thead><tr><th>PRODUCTION VOLUME RANGE</th><th>OPTIMAL LOWEST-COST SITE</th></tr></thead>
                    <tbody>
                      {step.volumeRanges.map((r, idx) => (
                        <tr key={idx}><td>{r.from} ≤ Q ≤ {r.toLabel}</td><td style={{ fontWeight: 800 }}>{r.bestSite}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {step.targetEval && (
                  <div className="solver-info-box">
                    <strong>AT TARGET Q = {step.targetEval.volume}:</strong> Optimal site is <strong>{step.targetEval.bestSite}</strong> (TC = <FractionValue value={step.targetEval.bestCost} />)
                  </div>
                )}
              </>
            )}
            {step.rankedSites && (
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead><tr><th>RANK</th><th>SITE</th><th>WEIGHTED TOTAL SCORE</th></tr></thead>
                  <tbody>
                    {step.rankedSites.map((s) => (
                      <tr key={s.site} style={s.rank === 1 ? { background: 'var(--surface-highlight)', fontWeight: 800 } : undefined}>
                        <td>#{s.rank}</td><td>{s.site}</td><td><FractionValue value={s.totalScore} /></td>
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

export default FacilityLocationResults;
