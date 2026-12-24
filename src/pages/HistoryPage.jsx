import React from 'react';
import { useNavigate, useParams, Navigate } from 'react-router-dom';
import Window from '../components/layout/Window';
import Navbar from '../components/layout/Navbar';
import SolverHistoryList from '../components/history/SolverHistoryList';
import ChallengeCalendarView from '../components/history/ChallengeCalendarView';
import VisualsHistoryList from '../components/history/VisualsHistoryList';

import iconSolverH from '../assets/icons/icon-hs.svg';
import iconChallengeH from '../assets/icons/icon-hc.svg';
import iconVisual from '../assets/icons/icon-visual.svg';

/* ─────────────────────────────────────────────────
   HistoryPage — Direct History Hub & Panel Orchestrator
───────────────────────────────────────────────── */
const HISTORY_SECTIONS = ['solvers', 'challenges', 'visuals'];

const HistoryPage = () => {
  const navigate = useNavigate();
  const { section } = useParams();
  const view = HISTORY_SECTIONS.includes(section) ? section : null; // null | 'solvers' | 'challenges' | 'visuals'
  const setView = (next) => navigate(next ? `/history/${next}` : '/history');

  if (section && !HISTORY_SECTIONS.includes(section)) {
    return <Navigate to="/history" replace />;
  }

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <Navbar
        backTo={view ? () => setView(null) : '/'}
        label={view ? 'RETURN TO HISTORY SELECTION' : 'RETURN TO MAIN SYSTEM'}
      />

      {!view ? (
        /* Selection — Solver History / Challenge History / Visuals History */
        <div className="course-selection-grid px-4">
          <Window
            title="SOLVER HISTORY"
            iconSrc={iconSolverH}
            onClick={() => setView('solvers')}
            altText="Solver History"
            className="course-window-card"
          />
          <Window
            title="CHALLENGE HISTORY"
            iconSrc={iconChallengeH}
            onClick={() => setView('challenges')}
            altText="Challenge History"
            className="course-window-card"
          />
          <Window
            title="VISUALS HISTORY"
            iconSrc={iconVisual}
            onClick={() => setView('visuals')}
            altText="Visuals History"
            className="course-window-card"
          />
        </div>
      ) : view === 'solvers' ? (
        <SolverHistoryList />
      ) : view === 'visuals' ? (
        <VisualsHistoryList />
      ) : (
        <ChallengeCalendarView />
      )}
    </div>
  );
};

export default HistoryPage;
