import React from 'react';

const DailyModelDisplay = ({ model }) => {
  if (!model) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
      <div style={{ fontSize: 'clamp(1.25rem, 1.8vw, 1.55rem)', fontWeight: 800, letterSpacing: '0.12em', color: 'var(--text-main, #4ade80)', textShadow: 'var(--glow-shadow)' }}>
        {model.objective}
      </div>

      <div>
        <div style={{ fontSize: 'clamp(1.02rem, 1.35vw, 1.25rem)', fontWeight: 700, letterSpacing: '0.16em', marginBottom: '12px', color: 'var(--text-dim, #86efac)' }}>
          SUBJECT TO:
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          {/* Big Curly Brace */}
          <div
            style={{
              fontSize: 'clamp(5.5rem, 7vw, 7.5rem)',
              fontWeight: 200,
              lineHeight: 0.9,
              color: 'var(--text-main, #4ade80)',
              fontFamily: 'serif',
              userSelect: 'none',
              transform: 'scaleY(1.35)'
            }}
          >
            &#123;
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: 'clamp(1.05rem, 1.45vw, 1.28rem)', letterSpacing: '0.06em' }}>
            {model.constraints.map((c, i) => (
              <div key={i} style={{ color: 'var(--text-main, #4ade80)', fontWeight: 600 }}>
                {c.text}
              </div>
            ))}
            <div style={{ color: 'var(--text-main, #4ade80)', fontWeight: 600 }}>{model.nonNegativity}</div>
            {model.integerConstraint && (
              <div style={{ color: 'var(--text-main, #4ade80)', fontWeight: 600 }}>{model.integerConstraint}</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default DailyModelDisplay;
