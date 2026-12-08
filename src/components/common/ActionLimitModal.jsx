import React, { useEffect } from 'react';

/**
 * ActionLimitModal Component
 * Displays a clean, retro-neon window panel notification (#4ade80 on dark background)
 * matching the exact scripted window panel architecture used across homepage icon cards.
 * Provides a simple, direct warning when an operational boundary is reached.
 */
const ActionLimitModal = ({
  isOpen,
  onClose,
  title = 'LIMIT REACHED',
  message,
}) => {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault();
        onClose?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="limit-modal-title"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.78)',
        backdropFilter: 'blur(3px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        padding: '16px',
      }}
    >
      {/* Scripted Retro Window Panel Chassis (Matching Icon Window Cards) */}
      <div
        className="scripted-window-card"
        style={{
          maxWidth: '410px',
          width: '100%',
          aspectRatio: 'unset',
          height: 'auto',
          background: 'var(--bg-panel)',
          border: '2px solid var(--neon)',
          borderRadius: '14px',
          boxShadow: 'var(--dialog-shadow)',
          fontFamily: 'var(--font-retro, monospace)',
          color: 'var(--neon)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          position: 'relative',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Scripted Window Header with 3 Retro Terminal Dots and Monospace Title */}
        <div
          className="scripted-window-header"
          style={{
            height: '42px',
            background: 'var(--header-bg, #0d2818)',
            borderBottom: '2px solid var(--neon, #4ade80)',
            padding: '0 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexShrink: 0,
          }}
        >
          {/* Left: 3 Terminal Indicator Dots + Title */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
            <div className="scripted-window-dots" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              {[0, 1, 2].map((idx) => (
                <span
                  key={idx}
                  className="scripted-window-dot"
                  style={{
                    width: '8px',
                    height: '8px',
                    borderRadius: '9999px',
                    backgroundColor: 'var(--neon)',
                    border: '1.5px solid var(--border-subtle)',
                    boxShadow: 'var(--glow-shadow)',
                  }}
                />
              ))}
            </div>
            <div
              id="limit-modal-title"
              className="scripted-window-title"
              style={{
                fontFamily: 'var(--font-retro, monospace)',
                fontSize: '0.8rem',
                fontWeight: 700,
                letterSpacing: '0.14em',
                color: 'var(--neon, #4ade80)',
                textTransform: 'uppercase',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {title}
            </div>
          </div>

          {/* Right: Retro Window Close Button */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close warning panel"
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--neon, #4ade80)',
              cursor: 'pointer',
              fontSize: '1.1rem',
              fontWeight: 800,
              padding: '2px 6px',
              lineHeight: 1,
              transition: 'text-shadow 0.2s ease, transform 0.15s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.textShadow = 'var(--glow-shadow)';
              e.currentTarget.style.transform = 'scale(1.1)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.textShadow = 'none';
              e.currentTarget.style.transform = 'scale(1)';
            }}
          >
            ✕
          </button>
        </div>

        {/* Scripted Window Body: Minimal, High-Contrast Message */}
        <div
          className="scripted-window-body"
          style={{
            padding: '24px 22px',
            background: 'var(--bg-panel, #000000)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            gap: '20px',
          }}
        >
          {/* Direct, Uncluttered Warning Text */}
          <div
            style={{
              fontSize: '0.94rem',
              fontWeight: 600,
              letterSpacing: '0.04em',
              lineHeight: 1.5,
              color: 'var(--text-main, #4ade80)',
              maxWidth: '360px',
            }}
          >
            {message || 'Operation boundary reached. No further adjustments can be made.'}
          </div>

          {/* Minimalist Retro Neon Dismiss Action */}
          <button
            type="button"
            onClick={onClose}
            className="pill-button"
            autoFocus
            style={{
              padding: '7px 28px',
              fontSize: '0.82rem',
              fontWeight: 800,
              letterSpacing: '0.16em',
              color: 'var(--btn-text)',
              borderColor: 'var(--btn-border)',
              background: 'var(--btn-bg)',
              boxShadow: 'var(--glow-shadow)',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'var(--btn-hover-bg)';
              e.currentTarget.style.color = 'var(--btn-hover-text)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'var(--btn-bg)';
              e.currentTarget.style.color = 'var(--btn-text)';
            }}
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
};

export default ActionLimitModal;
