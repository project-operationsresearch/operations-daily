import React from 'react';
import OR2ResultsShell from './OR2ResultsShell';
import { FractionValue } from '../SimplexTableau';
import { exportModelToJSON, exportNLPToCSV } from '../../../services/exportService';
import MathText from '../../common/MathText';

const METHOD_LABELS = {
  PARABOLIC_1D: '1D Parabolic Optimization',
  PARABOLIC_2D_KKT: '2D Quadratic KKT',
  LAGRANGE: 'Lagrange Multipliers',
};

const NonlinearProgrammingResults = ({ results, onReset }) => {
  return (
    <OR2ResultsShell
      results={results}
      onReset={onReset}
      onExportJSON={() => exportModelToJSON(results, 'nlp_solution')}
      onExportCSV={() => exportNLPToCSV(results, 'nlp_solution')}
      renderStep={(step) => {
        if (step.type === 'GIVEN') {
          return (
            <div className="solver-info-box">
              <div><strong>METHOD:</strong> {METHOD_LABELS[step.method] || step.method} ({step.isMax ? 'MAXIMIZE' : 'MINIMIZE'})</div>
              <div><MathText text={step.description} /></div>
              {step.constraints && step.constraints.length > 0 && (
                <div>
                  <strong>CONSTRAINTS:</strong>{' '}
                  {step.constraints.map((c) => `${c.coefficients[0]}x₁ + ${c.coefficients[1]}x₂ ${c.relation} ${c.rhs}`).join(' · ')}
                </div>
              )}
            </div>
          );
        }

        if (step.type === 'CALCULUS_STATIONARY') {
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div className="solver-info-box">
                <div><strong>VERTEX:</strong> x = <FractionValue value={step.vertexX} />, f(x) = <FractionValue value={step.vertexF} /></div>
                <div><strong>CURVATURE TEST:</strong> f&apos;&apos;(x) = <FractionValue value={step.secondDeriv} /> → {step.concavity}</div>
              </div>
              <div className="solver-table-wrapper">
                <table className="solver-table-full">
                  <thead><tr><th>CANDIDATE POINT</th><th>x</th><th>f(x)</th></tr></thead>
                  <tbody>
                    {step.candidates.map((cd, i) => (
                      <tr key={i}>
                        <td style={{ fontWeight: 700 }}>{cd.point}</td>
                        <td><FractionValue value={cd.x} /></td>
                        <td><FractionValue value={cd.fx} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        }

        if (step.type === 'HESSIAN_CLASSIFICATION') {
          return (
            <div className="solver-info-box">
              <div><strong>CURVATURE CLASSIFICATION:</strong> {step.curvature}</div>
              <div><strong>HESSIAN DETERMINANT det(H):</strong> <FractionValue value={step.detH} /></div>
            </div>
          );
        }

        if (step.type === 'KKT_ENUMERATION') {
          return (
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead>
                  <tr><th>ACTIVE SET</th><th>x₁</th><th>x₂</th><th>f(x₁, x₂)</th><th>MULTIPLIERS</th><th>PRIMAL</th><th>KKT</th></tr>
                </thead>
                <tbody>
                  {step.kktCandidates.map((pt, idx) => (
                    <tr key={idx} style={pt.kktValid ? { background: 'var(--surface-highlight)', fontWeight: 700 } : undefined}>
                      <td>{pt.activeSet}</td>
                      <td><FractionValue value={pt.x1} /></td>
                      <td><FractionValue value={pt.x2} /></td>
                      <td><FractionValue value={pt.fx} /></td>
                      <td>{pt.lambdas?.join(', ') || '—'}</td>
                      <td>{pt.primalFeasible ? 'YES' : 'NO'}</td>
                      <td>{pt.kktValid ? '✔ VALID' : 'NO'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (step.type === 'LAGRANGE_KKT') {
          return (
            <div className="solver-info-box">
              <div><strong>STATIONARY POINT:</strong> (x₁*, x₂*) = (<FractionValue value={step.optimalX1} />, <FractionValue value={step.optimalX2} />)</div>
              <div><strong>LAGRANGE MULTIPLIER (λ*):</strong> <FractionValue value={step.lambda} /></div>
              <div><strong>BORDERED HESSIAN |H̄|:</strong> <FractionValue value={step.borderedDet} /> → {step.nature}</div>
            </div>
          );
        }

        if (step.type === 'GOLDEN_ITERATIONS') {
          return (
            <div className="solver-table-wrapper">
              <table className="solver-table-full">
                <thead>
                  <tr><th>ITER</th><th>a</th><th>b</th><th>x₁</th><th>x₂</th><th>f(x₁)</th><th>f(x₂)</th><th>WIDTH</th></tr>
                </thead>
                <tbody>
                  {step.iterations.map((it) => (
                    <tr key={it.iter}>
                      <td>{it.iter}</td>
                      <td><FractionValue value={it.a} /></td>
                      <td><FractionValue value={it.b} /></td>
                      <td><FractionValue value={it.x1} /></td>
                      <td><FractionValue value={it.x2} /></td>
                      <td><FractionValue value={it.f1} /></td>
                      <td><FractionValue value={it.f2} /></td>
                      <td><FractionValue value={it.width} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        // FINAL_ANSWER
        return (
          <div className="solver-card-elevated" style={{ padding: '16px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 190px), 1fr))', gap: '12px' }}>
            {step.optimalX !== undefined && <div><strong>OPTIMAL x*:</strong> <FractionValue value={step.optimalX} /></div>}
            {step.optimalX1 !== undefined && <div><strong>OPTIMAL x₁*:</strong> <FractionValue value={step.optimalX1} /></div>}
            {step.optimalX2 !== undefined && <div><strong>OPTIMAL x₂*:</strong> <FractionValue value={step.optimalX2} /></div>}
            {step.lambda !== undefined && <div><strong>MULTIPLIER λ*:</strong> <FractionValue value={step.lambda} /></div>}
            <div><strong>OPTIMAL f*:</strong> <FractionValue value={step.optimalZ} /></div>
            {step.activeSet && <div><strong>ACTIVE SET:</strong> {step.activeSet}</div>}
          </div>
        );
      }}
    />
  );
};

export default NonlinearProgrammingResults;
