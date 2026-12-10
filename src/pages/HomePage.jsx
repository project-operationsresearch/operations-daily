import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Window from '../components/layout/Window';
import { VisualIcon } from '../components/common/RetroIcons';

import iconSimplex from '../assets/icons/icon-simplex.png';
import iconChallenge from '../assets/icons/icon-challenge.png';
import iconHistory from '../assets/icons/icon-history.png';
import iconSettings from '../assets/icons/icon-settings.png';

/**
 * HomePage — Main System Hub
 * 5 scripted retro window cards in a single horizontal row on desktop/landscape:
 * [SOLVER] [DAILY CHALLENGE] [HISTORY] [SETTINGS] [VISUAL]
 */
const HomePage = () => {
  const navigate = useNavigate();
  const [showVisualModal, setShowVisualModal] = useState(false);

  useEffect(() => {
    if (!showVisualModal) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowVisualModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showVisualModal]);

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div className="home-grid">
        <Window
          title="SOLVER"
          iconSrc={iconSimplex}
          onClick={() => navigate('/solver')}
          altText="Solver"
        />
        <Window
          title="DAILY CHALLENGE"
          iconSrc={iconChallenge}
          onClick={() => navigate('/challenge')}
          altText="Daily Challenge"
        />
        <Window
          title="HISTORY"
          iconSrc={iconHistory}
          onClick={() => navigate('/history')}
          altText="History"
        />
        <Window
          title="SETTINGS"
          iconSrc={iconSettings}
          onClick={() => navigate('/settings')}
          altText="Settings"
        />
        <Window
          title="VISUAL"
          svgIcon={<VisualIcon />}
          onClick={() => setShowVisualModal(true)}
          altText="Visual Optimization Graphing (Coming Soon)"
          comingSoon={true}
        />
      </div>

      {showVisualModal && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="visual-coming-soon-title"
          onClick={() => setShowVisualModal(false)}
        >
          <div
            className="modal-box"
            style={{ maxWidth: '500px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="retro-window-header" style={{ justifyContent: 'space-between', padding: '12px 18px' }}>
              <div
                id="visual-coming-soon-title"
                className="window-title"
                style={{ fontSize: '0.88rem', letterSpacing: '0.14em' }}
              >
                VISUAL — COMING SOON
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
                INTERACTIVE VISUALIZATION SUITE
              </div>

              <p style={{ margin: 0, fontSize: '0.92rem', lineHeight: 1.6 }}>
                Interactive visual graphing for Linear Programming Feasible Regions, Network &amp; Flow Diagrams,
                Project Scheduling (PERT/CPM) Networks, and Decision Trees is coming in a future update.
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
                All analytical solvers across Operations Research I, Operations Research II, and Operations Management are active now under SOLVER.
              </p>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', paddingTop: '8px' }}>
                <button
                  type="button"
                  className="pill-button"
                  style={{ fontSize: '0.82rem', padding: '8px 20px' }}
                  onClick={() => setShowVisualModal(false)}
                >
                  CLOSE
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default HomePage;
