import React from 'react';
import { FractionValue } from '../solver/SimplexTableau';
import { useNumberFormat } from '../../context/NumberFormatContext';
import { formatEmbeddedFractions } from '../../services/numberFormatService';
import MathText from '../common/MathText';

/**
 * OR2ChallengeDisplay
 * Renders the problem formulation/table for any OR II Daily Challenge (used by both DailyChallengePage & ChallengeDetailModal).
 */
const OR2ChallengeDisplay = ({ model }) => {
  const { formatConfig } = useNumberFormat();
  if (!model || !model.solverModel) return null;

  const sm = model.solverModel;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', color: 'var(--text-main)' }}>
      <div style={{ fontSize: '0.9rem', fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
        <MathText text={formatEmbeddedFractions(model.prompt, formatConfig)} />
      </div>

      {model.subType === 'KNAPSACK_01' && (
        <div className="solver-table-wrapper">
          <table className="retro-matrix-table">
            <thead><tr><th>ITEM</th><th>WEIGHT (wᵢ)</th><th>VALUE (vᵢ)</th></tr></thead>
            <tbody>
              {sm.items.map((it, i) => (
                <tr key={i}><td className="dim-header font-bold">{it.name}</td><td>{it.weight}</td><td><FractionValue value={it.value} /></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {model.subType === 'STAGECOACH' && (
        <div className="solver-table-wrapper">
          <table className="retro-matrix-table">
            <thead><tr><th>FROM</th><th>TO</th><th>COST</th></tr></thead>
            <tbody>
              {sm.edges.map((e, i) => (
                <tr key={i}><td>{e.from}</td><td>{e.to}</td><td><FractionValue value={e.cost} /></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {model.subType === 'GOAL_PROGRAMMING' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.88rem' }}>
          <div className="solver-info-box">
            <strong>SYSTEM CONSTRAINT:</strong> X₁ + X₂ ≤ 10
            {sm.goals.map((g, i) => (
              <div key={i}>
                <strong>{g.label}:</strong> {g.coefficients[0]}X<sub>1</sub> + {g.coefficients[1]}X<sub>2</sub> + d<sub>{i + 1}</sub><sup>−</sup> - d<sub>{i + 1}</sub><sup>+</sup> = {g.target} (Penalize{' '}
                {g.direction === 'UNDER' ? (
                  <>d<sub>{i + 1}</sub><sup>−</sup> w={g.weightMinus}</>
                ) : (
                  <>d<sub>{i + 1}</sub><sup>+</sup> w={g.weightPlus}</>
                )}
                )
              </div>
            ))}
          </div>
        </div>
      )}

      {model.subType === 'QUEUEING_MM1' && (
        <div className="solver-info-box">
          <div><strong>MODEL:</strong> {sm.model} (Single Server, Infinite Queue)</div>
          <div><strong>ARRIVAL RATE (λ):</strong> {sm.arrivalRate} / hr</div>
          <div><strong>SERVICE RATE (μ):</strong> {sm.serviceRate} / hr</div>
        </div>
      )}

      {(model.subType === 'MARKOV_STEADY' || model.subType === 'MARKOV_NSTEP') && (
        <div className="solver-table-wrapper">
          <table className="retro-matrix-table">
            <thead>
              <tr><th>FROM \ TO</th>{sm.states.map((s) => <th key={s}>{s}</th>)}</tr>
            </thead>
            <tbody>
              {sm.matrix.map((row, r) => (
                <tr key={r}>
                  <td className="dim-header font-bold">{sm.states[r]}</td>
                  {row.map((val, c) => <td key={c}><FractionValue value={val} /></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {model.subType === 'INVENTORY_EOQ' && (
        <div className="solver-info-box">
          <div><strong>ANNUAL DEMAND (D):</strong> {sm.demand} units/yr</div>
          <div><strong>ORDERING COST (K):</strong> {sm.setupCost} / order</div>
          <div><strong>HOLDING COST (h):</strong> {sm.holdingCost} / unit / yr</div>
        </div>
      )}

      {model.subType === 'DECISION_EMV' && (
        <div className="solver-table-wrapper">
          <table className="retro-matrix-table">
            <thead>
              <tr>
                <th>ALT \ STATE</th>
                {sm.states.map((s, j) => <th key={s}>{s} (p={sm.probabilities[j]})</th>)}
              </tr>
            </thead>
            <tbody>
              {sm.payoffMatrix.map((row, i) => (
                <tr key={i}>
                  <td className="dim-header font-bold">{sm.alternatives[i]}</td>
                  {row.map((v, j) => <td key={j}><FractionValue value={v} /></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {model.subType === 'GAME_2X2' && (
        <div className="solver-table-wrapper">
          <table className="retro-matrix-table">
            <thead><tr><th>A \ B</th>{sm.colLabels.map((c) => <th key={c}>{c}</th>)}</tr></thead>
            <tbody>
              {sm.payoffMatrix.map((row, i) => (
                <tr key={i}>
                  <td className="dim-header font-bold">{sm.rowLabels[i]}</td>
                  {row.map((v, j) => <td key={j}><FractionValue value={v} /></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(model.subType === 'PARABOLIC_1D' || model.subType === 'PARABOLIC_2D_KKT' || model.subType === 'LAGRANGE') && (
        <div className="solver-info-box">
          {model.subType === 'PARABOLIC_1D' && (
            <div><strong>MAXIMIZE:</strong> f(x) = {sm.a}x² + {sm.b}x + {sm.c} on [{sm.lowerBound}, {sm.upperBound}]</div>
          )}
          {model.subType === 'PARABOLIC_2D_KKT' && (
            <>
              <div><strong>MAXIMIZE:</strong> f(x₁,x₂) = {sm.a}x₁² + {sm.b}x₂² + {sm.d}x₁ + {sm.e}x₂</div>
              <div><strong>SUBJECT TO:</strong> x₁ + x₂ ≤ 5; x₁, x₂ ≥ 0</div>
            </>
          )}
          {model.subType === 'LAGRANGE' && (
            <>
              <div><strong>MINIMIZE:</strong> f(x₁,x₂) = x₁² + x₂²</div>
              <div><strong>SUBJECT TO:</strong> {sm.p}x₁ + {sm.q}x₂ = {sm.r}</div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default OR2ChallengeDisplay;
