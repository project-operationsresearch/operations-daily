import React, { useState, useEffect } from 'react';

const SubmissionForm = ({ numVars = 2, onSubmitSolution }) => {
  const [zVal, setZVal] = useState('');
  const [vars, setVars] = useState(() => new Array(numVars).fill(''));
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    setZVal('');
    setVars(new Array(numVars).fill(''));
    setFeedback(null);
  }, [numVars]);

  const handleVarChange = (idx, val) => {
    setVars((prev) => {
      const updated = [...prev];
      updated[idx] = val;
      return updated;
    });
  };

  const handleClear = () => {
    setZVal('');
    setVars(new Array(numVars).fill(''));
    setFeedback(null);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmedZ = zVal.trim();
    const trimmedVars = vars.map((v) => String(v ?? '').trim());
    if (trimmedZ === '' || trimmedVars.some((v) => v === '')) {
      setFeedback({ success: false, message: 'Please enter all values before submitting.' });
      return;
    }
    const result = onSubmitSolution
      ? onSubmitSolution({ z: trimmedZ, vars: trimmedVars })
      : null;
    setFeedback(result || { success: false, message: 'Unable to verify this challenge.' });
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
      <div
        style={{
          fontSize: 'clamp(1.2rem, 1.7vw, 1.45rem)',
          fontWeight: 800,
          letterSpacing: '0.14em',
          color: 'var(--text-main)',
          textShadow: 'var(--glow-shadow)',
        }}
      >
        SUBMIT YOUR SOLUTION
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <span style={{ width: '48px', fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-main)' }}>
            Z:
          </span>
          <input
            type="text"
            inputMode="decimal"
            value={zVal}
            onChange={(e) => setZVal(e.target.value)}
            className="pill-input"
            style={{ width: '160px', height: '44px', fontSize: '1.15rem', textAlign: 'center' }}
            placeholder="enter value"
          />
        </div>

        {Array.from({ length: numVars }).map((_, idx) => (
          <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <span style={{ width: '48px', fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-main)' }}>
              X<sub>{idx + 1}</sub>:
            </span>
            <input
              type="text"
              inputMode="decimal"
              value={vars[idx] ?? ''}
              onChange={(e) => handleVarChange(idx, e.target.value)}
              className="pill-input"
              style={{ width: '160px', height: '44px', fontSize: '1.15rem', textAlign: 'center' }}
              placeholder="enter value"
            />
          </div>
        ))}
      </div>

      {feedback && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: '6px',
            border: `1px solid ${feedback.success ? 'var(--success-border)' : 'var(--error-border)'}`,
            backgroundColor: feedback.success ? 'var(--success-bg)' : 'var(--error-bg)',
            color: feedback.success ? 'var(--success-text)' : 'var(--error-text)',
            fontSize: '0.92rem',
            letterSpacing: '0.06em',
            fontWeight: 600,
          }}
        >
          {feedback.message}
        </div>
      )}

      <div style={{ display: 'flex', gap: '18px', marginTop: '12px', alignSelf: 'flex-start' }}>
        <button
          type="button"
          onClick={handleClear}
          className="pill-button"
          style={{
            padding: '12px 36px',
            fontSize: '0.98rem',
            letterSpacing: '0.14em',
            fontWeight: 700,
          }}
        >
          CLEAR
        </button>

        <button
          type="submit"
          className="pill-button"
          style={{
            padding: '12px 36px',
            fontSize: '0.98rem',
            letterSpacing: '0.14em',
            fontWeight: 700,
            background: 'var(--surface-highlight)',
          }}
        >
          SUBMIT
        </button>
      </div>
    </form>
  );
};

export default SubmissionForm;
