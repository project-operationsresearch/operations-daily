import React from 'react';
import { useNumberFormat } from '../../context/NumberFormatContext';
import {
  NUMBER_DISPLAY_MODES,
  DECIMAL_PLACE_OPTIONS,
} from '../../services/numberFormatService';
import { FractionValue } from '../solver/SimplexTableau';

const PRECISION_LABELS = {
  0: { short: 'WHOLE', detail: '0 Decimals' },
  1: { short: '1 PLACE', detail: '0.1' },
  2: { short: '2 PLACES', detail: '0.01' },
  3: { short: '3 PLACES', detail: '0.001' },
  4: { short: '4 PLACES', detail: '0.0001' },
  5: { short: '5 PLACES', detail: '0.00001' },
  6: { short: '6 PLACES', detail: '0.000001' },
};

const PREVIEW_SAMPLES = [
  { label: 'OPTIMAL OBJECTIVE (Z*)', raw: '162/5' },
  { label: 'DECISION VARIABLE (X₁)', raw: '1/3' },
  { label: 'BIG-M TABLEAU CELL', raw: '-1/3 + 2/3M' },
  { label: 'PERT VARIANCE (σ²)', raw: '4/9' },
];

/**
 * NumberDisplayPanel
 * Modular Settings view for configuring global numeric formatting:
 * - Fractions (exact rational notation)
 * - Decimals (rounded to whole, 1, 2, 3, 4, 5, or 6 decimal places)
 * Includes an interactive Live Preview reflecting exact active output across OR modules.
 */
const NumberDisplayPanel = () => {
  const { mode, decimalPlaces, setMode, setDecimalPlaces } = useNumberFormat();
  const isFraction = mode === NUMBER_DISPLAY_MODES.FRACTION;
  const isDecimal = mode === NUMBER_DISPLAY_MODES.DECIMAL;

  return (
    <div className="retro-window number-display-window" style={{ maxWidth: '880px', width: '94%' }}>
      <div className="retro-window-header" style={{ justifyContent: 'space-between', gap: '12px' }}>
        <div className="window-title" style={{ minWidth: 0 }}>NUMBER DISPLAY PREFERENCES</div>
        <div className="number-display-mode-badge">
          {isFraction
            ? 'MODE: EXACT FRACTIONS'
            : `MODE: DECIMALS (${decimalPlaces === 0 ? 'WHOLE' : `${decimalPlaces} DP`})`}
        </div>
      </div>

      <div
        className="retro-window-body"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
          padding: 'clamp(16px, 2.4vw, 24px)',
          color: 'var(--text-main)',
          fontFamily: 'var(--font-retro)',
        }}
      >
        <p style={{ margin: 0, fontSize: '0.88rem', lineHeight: 1.5, color: 'var(--text-dim)' }}>
          Choose how numeric values are presented across all Operations Research solvers, simplex tableaus,
          sensitivity ranges, and daily challenges. All internal calculations remain exact.
        </p>

        {/* Step 1: Primary Mode Cards (FRACTIONS vs DECIMALS) */}
        <div className="number-mode-grid">
          <button
            type="button"
            onClick={() => setMode(NUMBER_DISPLAY_MODES.FRACTION)}
            className={`number-mode-card ${isFraction ? 'is-active' : ''}`}
            aria-pressed={isFraction}
          >
            <div className="number-mode-glyph" aria-hidden="true">
              <span className="number-mode-frac">
                <span>1</span>
                <span className="number-mode-frac-bar" />
                <span>3</span>
              </span>
            </div>
            <div className="number-mode-title">FRACTIONS</div>
            <div className="number-mode-desc">
              Exact rational notation (e.g., 162/5, 1/3, −1/3 + 2/3M)
            </div>
            <div className="number-mode-status">
              {isFraction ? '[ ACTIVE ]' : '[ SELECT ]'}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setMode(NUMBER_DISPLAY_MODES.DECIMAL)}
            className={`number-mode-card ${isDecimal ? 'is-active' : ''}`}
            aria-pressed={isDecimal}
          >
            <div className="number-mode-glyph tabular-nums" aria-hidden="true">
              {decimalPlaces === 0 ? '0' : `0.${'3'.repeat(decimalPlaces)}`}
            </div>
            <div className="number-mode-title">DECIMALS</div>
            <div className="number-mode-desc">
              Rounded decimal output from whole numbers up to 6 decimal places
            </div>
            <div className="number-mode-status">
              {isDecimal ? '[ ACTIVE ]' : '[ SELECT ]'}
            </div>
          </button>
        </div>

        {/* Step 2: Decimal Precision Selector (Progressive Disclosure when DECIMALS is selected) */}
        {isDecimal && (
          <div className="number-precision-section">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '8px',
                marginBottom: '12px',
              }}
            >
              <div
                style={{
                  fontSize: '0.86rem',
                  fontWeight: 800,
                  letterSpacing: '0.12em',
                  color: 'var(--text-main)',
                }}
              >
                DECIMAL ROUNDING PRECISION
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-dim)', letterSpacing: '0.08em' }}>
                SELECT WHOLE NUMBER OR 1–6 DECIMAL PLACES
              </div>
            </div>

            <div className="number-precision-grid" role="radiogroup" aria-label="Decimal rounding precision">
              {DECIMAL_PLACE_OPTIONS.map((dp) => {
                const selected = decimalPlaces === dp;
                const meta = PRECISION_LABELS[dp];
                return (
                  <button
                    key={dp}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setDecimalPlaces(dp)}
                    className={`number-precision-btn ${selected ? 'is-active' : ''}`}
                  >
                    <span className="number-precision-short">{meta.short}</span>
                    <span className="number-precision-detail">{meta.detail}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 3: Live Mathematical Preview */}
        <div className="number-preview-box">
          <div
            style={{
              fontSize: '0.82rem',
              fontWeight: 800,
              letterSpacing: '0.14em',
              color: 'var(--text-dim)',
              marginBottom: '12px',
            }}
          >
            LIVE OUTPUT PREVIEW
          </div>

          <div className="number-preview-grid tabular-nums">
            {PREVIEW_SAMPLES.map((sample) => (
              <div key={sample.label} className="number-preview-item">
                <div className="number-preview-label">{sample.label}</div>
                <div className="number-preview-value">
                  <FractionValue value={sample.raw} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default NumberDisplayPanel;
