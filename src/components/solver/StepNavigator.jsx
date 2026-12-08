import React from 'react';

/* ─────────────────────────────────────────────────
   StepNavigator
   Pagination and stepping controls with generalized workflow
   phase indicator: Given -> Solution Step -> Final Answer [-> Reinput]
───────────────────────────────────────────────── */
const StepNavigator = ({
  activeStep,
  totalSteps,
  onStepChange,
  includeReinput = false,
  stageLabel = '',
  stages = null,
}) => {
  if (totalSteps <= 0) return null;

  const safeStep = Math.min(Math.max(0, activeStep), totalSteps - 1);

  const computedStages = (() => {
    if (Array.isArray(stages) && stages.length > 0) return stages;
    if (totalSteps === 1) {
      return [{ key: 'final', label: 'FINAL ANSWER', targetStep: 0, isActive: true, isCompleted: false }];
    }
    if (includeReinput && totalSteps >= 3) {
      const finalIdx = totalSteps - 2;
      const reinputIdx = totalSteps - 1;
      const list = [
        { key: 'given', label: 'GIVEN', targetStep: 0, isActive: safeStep === 0, isCompleted: safeStep > 0 },
      ];
      if (finalIdx > 1) {
        list.push({
          key: 'steps',
          label: 'SOLUTION STEPS',
          targetStep: safeStep >= 1 && safeStep < finalIdx ? safeStep : 1,
          isActive: safeStep >= 1 && safeStep < finalIdx,
          isCompleted: safeStep >= finalIdx,
        });
      }
      list.push(
        { key: 'final', label: 'FINAL ANSWER', targetStep: finalIdx, isActive: safeStep === finalIdx, isCompleted: safeStep > finalIdx },
        { key: 'reinput', label: 'REINPUT', targetStep: reinputIdx, isActive: safeStep === reinputIdx, isCompleted: false }
      );
      return list;
    }
    const finalIdx = totalSteps - 1;
    const list = [
      { key: 'given', label: 'GIVEN', targetStep: 0, isActive: safeStep === 0, isCompleted: safeStep > 0 },
    ];
    if (finalIdx > 1) {
      list.push({
        key: 'steps',
        label: 'SOLUTION STEPS',
        targetStep: safeStep >= 1 && safeStep < finalIdx ? safeStep : 1,
        isActive: safeStep >= 1 && safeStep < finalIdx,
        isCompleted: safeStep >= finalIdx,
      });
    }
    list.push({
      key: 'final',
      label: 'FINAL ANSWER',
      targetStep: finalIdx,
      isActive: safeStep === finalIdx,
      isCompleted: false,
    });
    return list;
  })();

  const resolvedStageLabel =
    stageLabel ||
    (computedStages.find((s) => s.isActive)?.label === 'SOLUTION STEPS'
      ? 'SOLUTION STEP'
      : computedStages.find((s) => s.isActive)?.label || '');

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        marginTop: '4px',
        width: '100%',
      }}
    >
      {/* Generalized Phase Breadcrumb Bar (Given -> Solution Steps -> Final Answer [-> Reinput]) */}
      {computedStages.length > 0 && (
        <div className="solver-stage-bar" role="navigation" aria-label="Solution Workflow Stages">
          {computedStages.map((stage, idx) => {
            const isCurrent = Boolean(stage.isActive);
            const isCompleted = Boolean(stage.isCompleted);
            return (
              <React.Fragment key={stage.key || stage.label}>
                <button
                  type="button"
                  onClick={() => onStepChange(stage.targetStep)}
                  className={`solver-stage-item ${isCurrent ? 'is-active' : isCompleted ? 'is-completed' : ''}`}
                  aria-current={isCurrent ? 'step' : undefined}
                >
                  <span className="solver-stage-index">{idx + 1}.</span>
                  <span>{stage.label}</span>
                </button>
                {idx < computedStages.length - 1 && (
                  <span className="solver-stage-arrow" aria-hidden="true">›</span>
                )}
              </React.Fragment>
            );
          })}
        </div>
      )}

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        {/* FIRST Button */}
        <button
          type="button"
          onClick={() => onStepChange(0)}
          disabled={safeStep === 0}
          className="pill-button"
          style={{
            padding: '7px 16px',
            fontSize: '0.86rem',
            fontWeight: 700,
            letterSpacing: '0.08em',
            opacity: safeStep === 0 ? 0.35 : 1,
            cursor: safeStep === 0 ? 'not-allowed' : 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
          }}
        >
          <span>⏮</span> FIRST
        </button>

        {/* PREVIOUS Button */}
        <button
          type="button"
          onClick={() => onStepChange(Math.max(0, safeStep - 1))}
          disabled={safeStep === 0}
          className="pill-button"
          style={{
            padding: '7px 16px',
            fontSize: '0.86rem',
            fontWeight: 700,
            letterSpacing: '0.08em',
            opacity: safeStep === 0 ? 0.35 : 1,
            cursor: safeStep === 0 ? 'not-allowed' : 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
          }}
        >
          <span>◀</span> PREVIOUS
        </button>

        {/* STEP X OF Y Counter + Optional Generalized Phase Label */}
        <span
          style={{
            fontSize: '0.92rem',
            fontWeight: 800,
            letterSpacing: '0.12em',
            color: 'var(--text-main, #4ade80)',
            padding: '0 8px',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            flexWrap: 'wrap',
          }}
        >
          <span>STEP {safeStep + 1} OF {totalSteps}</span>
          {resolvedStageLabel && (
            <span className="solver-badge" style={{ letterSpacing: '0.1em' }}>
              {resolvedStageLabel}
            </span>
          )}
        </span>

        {/* NEXT Button */}
        <button
          type="button"
          onClick={() => onStepChange(Math.min(totalSteps - 1, safeStep + 1))}
          disabled={safeStep === totalSteps - 1}
          className="pill-button"
          style={{
            padding: '7px 16px',
            fontSize: '0.86rem',
            fontWeight: 700,
            letterSpacing: '0.08em',
            opacity: safeStep === totalSteps - 1 ? 0.35 : 1,
            cursor: safeStep === totalSteps - 1 ? 'not-allowed' : 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
          }}
        >
          NEXT <span>▶</span>
        </button>

        {/* LAST Button */}
        <button
          type="button"
          onClick={() => onStepChange(totalSteps - 1)}
          disabled={safeStep === totalSteps - 1}
          className="pill-button"
          style={{
            padding: '7px 16px',
            fontSize: '0.86rem',
            fontWeight: 700,
            letterSpacing: '0.08em',
            opacity: safeStep === totalSteps - 1 ? 0.35 : 1,
            cursor: safeStep === totalSteps - 1 ? 'not-allowed' : 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
          }}
        >
          LAST <span>⏭</span>
        </button>
      </div>
    </div>
  );
};

export default StepNavigator;
