import React from 'react';
import Navbar from '../../layout/Navbar';
import ActionLimitModal from '../../common/ActionLimitModal';
import MathText from '../../common/MathText';

/**
 * OR2SolverPageShell
 * Shared retro-window shell for OR II solver pages:
 * Navbar + Retro Window + Method/Controls Toolbar + Form/Results + Error Banner + ActionLimitModal.
 */
const OR2SolverPageShell = ({
  title,
  backTo = '/solver/or-2',
  backLabel = 'RETURN TO OPERATIONS RESEARCH II SOLVERS',
  hasResults,
  onClearResults,
  toolbarLeft,
  onRandom,
  onReset,
  onSolve,
  solveLabel = 'RUN ANALYSIS',
  errorMsg,
  limitModal,
  onCloseLimitModal,
  children,
  resultsView,
}) => {
  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <Navbar
        backTo={hasResults ? onClearResults : backTo}
        label={hasResults ? 'RETURN TO INPUT FORM' : backLabel}
      />

      <div className="retro-window">
        <div className="retro-window-header">
          <div className="window-title">{title}</div>
        </div>

        <div className="retro-window-body" style={{ gap: '18px' }}>
          {!hasResults ? (
            <>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '12px',
                  borderBottom: '1px solid var(--border-subtle)',
                  paddingBottom: '12px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                  {toolbarLeft}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  {onRandom && (
                    <button type="button" onClick={onRandom} className="pill-button" style={{ fontSize: '0.8rem', padding: '5px 14px' }}>
                      RANDOM
                    </button>
                  )}
                  {onReset && (
                    <button type="button" onClick={onReset} className="pill-button" style={{ fontSize: '0.8rem', padding: '5px 14px' }}>
                      RESET
                    </button>
                  )}
                </div>
              </div>

              {children}

              {errorMsg && (
                <div className="status-banner-error" role="alert">
                  <MathText text={errorMsg} />
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-start', paddingTop: '4px' }}>
                <button type="button" onClick={onSolve} className="run-analysis-btn">
                  {solveLabel}
                </button>
              </div>
            </>
          ) : (
            resultsView
          )}
        </div>
      </div>

      {limitModal && (
        <ActionLimitModal
          isOpen={limitModal.isOpen}
          title={limitModal.title}
          actionType={limitModal.actionType}
          limitType={limitModal.limitType}
          currentValue={limitModal.currentValue}
          boundaryValue={limitModal.boundaryValue}
          message={limitModal.message}
          explanation={limitModal.explanation}
          onClose={onCloseLimitModal}
        />
      )}
    </div>
  );
};

export default OR2SolverPageShell;
