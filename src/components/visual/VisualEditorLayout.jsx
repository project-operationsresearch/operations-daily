import React from 'react';
import MathText from '../common/MathText';

/**
 * VisualEditorLayout
 * Responsive split-pane workspace shell for all 20 Visuals modules:
 * Left/Top controls window + Right/Main DiagramCanvas.
 */
const VisualEditorLayout = ({
  controlsTitle = 'MODEL PARAMETERS',
  presets = [],
  selectedPreset = '',
  onSelectPreset = null,
  onRandomize = null,
  onReset = null,
  errorMsg = '',
  lockoutMsg = '',
  controlsContent,
  canvasContent,
}) => {
  return (
    <div className="visual-workspace-container">
      {lockoutMsg && (
        <div className="status-banner-error" role="alert">
          <MathText text={lockoutMsg} />
        </div>
      )}

      {errorMsg && (
        <div className="status-banner-error" role="alert">
          <MathText text={errorMsg} />
        </div>
      )}

      <div className="visual-workspace-layout">
        {/* Left Controls Window */}
        <aside className="visual-controls-panel">
          <div className="retro-window-header" style={{ justifyContent: 'space-between', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
              <div className="window-dots">
                <span className="window-dot" />
                <span className="window-dot" />
                <span className="window-dot" />
              </div>
              <div className="window-title" style={{ minWidth: 0 }}>{controlsTitle}</div>
            </div>
          </div>

          <div className="visual-controls-body">
            {/* Presets & Action Bar */}
            {(presets.length > 0 || onRandomize || onReset) && (
              <div className="visual-control-group">
                {presets.length > 0 && onSelectPreset && (
                  <label className="visual-control-label" style={{ flexDirection: 'column', alignItems: 'stretch', gap: '4px' }}>
                    <span>PRESET SCENARIO</span>
                    <div className="visual-select-wrap">
                      <select
                        value={selectedPreset}
                        onChange={(e) => onSelectPreset(e.target.value)}
                        className="pill-select"
                        style={{ width: '100%', fontSize: '0.8rem' }}
                      >
                        {!selectedPreset && (
                          <option value="">Custom / Loaded</option>
                        )}
                        {presets.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                      <span className="visual-select-caret" aria-hidden="true">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="6 9 12 15 18 9" />
                        </svg>
                      </span>
                    </div>
                  </label>
                )}

                {(onRandomize || onReset) && (
                  <div className="visual-action-row" style={{ justifyContent: 'space-between', marginTop: '2px' }}>
                    {onReset && (
                      <button
                        type="button"
                        onClick={onReset}
                        className="pill-button"
                        style={{ fontSize: '0.76rem', padding: '5px 12px' }}
                      >
                        RESET
                      </button>
                    )}
                    {onRandomize && (
                      <button
                        type="button"
                        onClick={onRandomize}
                        className="pill-button"
                        style={{ fontSize: '0.76rem', padding: '5px 12px' }}
                      >
                        RANDOMIZE
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {controlsContent}
          </div>
        </aside>

        {/* Right Live Diagram Canvas */}
        <section style={{ minWidth: 0, width: '100%' }}>
          {canvasContent}
        </section>
      </div>
    </div>
  );
};

export default VisualEditorLayout;
