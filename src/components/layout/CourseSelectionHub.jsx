import React, { useState, useEffect } from 'react';
import Window from './Window';
import Navbar from './Navbar';

import iconOrI from '../../assets/icons/icon-ori.svg';
import iconOrII from '../../assets/icons/icon-orii.svg';
import iconOM from '../../assets/icons/icon-om.svg';

const SECTION_DESCRIPTIONS = {
  solver: {
    heading: 'OPERATIONS RESEARCH II — SOLVERS',
    body: 'Operations Research II solver engines (Dynamic Programming, Queueing Theory, Markov Chains, Inventory Control, and Decision Theory) are currently in development.',
    or1Hint: 'All current deterministic optimization solvers (Linear Programming, Integer Programming, Sensitivity Analysis, Transportation, Assignment, Shortest Route, Network Flow, and Project Scheduling) are available under Operations Research I.',
  },
  challenge: {
    heading: 'OPERATIONS RESEARCH II — DAILY CHALLENGES',
    body: 'Daily Challenge tracks for Operations Research II (Stochastic Models, Queueing Systems, Markov Chains, and Dynamic Programming) are coming soon.',
    or1Hint: 'Select Operations Research I to access Daily Linear Programming, Integer Programming, Sensitivity Analysis, and Special Model challenges.',
  },
  history: {
    heading: 'OPERATIONS RESEARCH II — HISTORY',
    body: 'Solve logs and challenge archives for Operations Research II will become available once Operations Research II modules launch.',
    or1Hint: 'Select Operations Research I to review your Solver History and Daily Challenge History.',
  },
};

/**
 * CourseSelectionHub
 * Reusable 3-card Operations Research & Management course selector (OR I / OR II / OM)
 * displayed after selecting Solver, Daily Challenge, or History.
 */
const CourseSelectionHub = ({
  section = 'solver',
  onSelectOR1,
  onSelectOR2,
  onSelectOM,
  backTo = '/',
  backLabel = 'RETURN TO MAIN SYSTEM',
  headerSlot = null,
}) => {
  const [showComingSoonModal, setShowComingSoonModal] = useState(false);

  useEffect(() => {
    if (!showComingSoonModal) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowComingSoonModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showComingSoonModal]);

  const modalCopy = SECTION_DESCRIPTIONS[section] || SECTION_DESCRIPTIONS.solver;

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <Navbar backTo={backTo} label={backLabel} />

      {headerSlot}

      <div className="course-selection-grid px-4">
        <Window
          title="OPERATIONS RESEARCH I"
          iconSrc={iconOrI}
          onClick={onSelectOR1}
          altText="Operations Research I"
          className="course-window-card"
        />

        <Window
          title="OPERATIONS RESEARCH II"
          iconSrc={iconOrII}
          onClick={onSelectOR2 ? onSelectOR2 : () => setShowComingSoonModal(true)}
          altText="Operations Research II"
          comingSoon={!onSelectOR2}
          className="course-window-card"
        />

        <Window
          title="OPERATIONS MANAGEMENT"
          iconSrc={iconOM}
          onClick={onSelectOM ? onSelectOM : () => setShowComingSoonModal(true)}
          altText="Operations Management"
          comingSoon={!onSelectOM}
          className="course-window-card"
        />
      </div>

      {showComingSoonModal && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="or2-coming-soon-title"
          onClick={() => setShowComingSoonModal(false)}
        >
          <div
            className="modal-box"
            style={{ maxWidth: '480px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="retro-window-header" style={{ justifyContent: 'space-between', padding: '12px 18px' }}>
              <div
                id="or2-coming-soon-title"
                className="window-title"
                style={{ fontSize: '0.88rem', letterSpacing: '0.14em' }}
              >
                OPERATIONS RESEARCH II — COMING SOON
              </div>
            </div>

            <div
              style={{
                padding: '24px 24px 22px',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
                color: 'var(--text-main)',
                fontFamily: 'var(--font-retro)',
              }}
            >
              <div
                style={{
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  letterSpacing: '0.12em',
                  color: 'var(--text-dim)',
                }}
              >
                {modalCopy.heading}
              </div>

              <p style={{ margin: 0, fontSize: '0.92rem', lineHeight: 1.6 }}>
                {modalCopy.body}
              </p>

              <p
                style={{
                  margin: 0,
                  fontSize: '0.85rem',
                  lineHeight: 1.55,
                  color: 'var(--text-dim)',
                  borderTop: '1px solid var(--border-subtle)',
                  paddingTop: '12px',
                }}
              >
                {modalCopy.or1Hint}
              </p>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', paddingTop: '8px' }}>
                <button
                  type="button"
                  className="pill-button"
                  style={{ fontSize: '0.82rem', padding: '8px 20px' }}
                  onClick={() => setShowComingSoonModal(false)}
                >
                  CLOSE
                </button>
                <button
                  type="button"
                  className="pill-button"
                  style={{ fontSize: '0.82rem', padding: '8px 20px' }}
                  onClick={() => {
                    setShowComingSoonModal(false);
                    if (onSelectOR1) onSelectOR1();
                  }}
                >
                  OPEN OPERATIONS RESEARCH I
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CourseSelectionHub;
