import React, { useState } from 'react';
import Window from '../components/layout/Window';
import Navbar from '../components/layout/Navbar';
import CourseSelectionHub from '../components/layout/CourseSelectionHub';
import SolverHistoryList from '../components/history/SolverHistoryList';
import ChallengeCalendarView from '../components/history/ChallengeCalendarView';
import VisualsHistoryList from '../components/history/VisualsHistoryList';

import iconSolverH from '../assets/icons/icon-hs.svg';
import iconChallengeH from '../assets/icons/icon-hc.svg';
import iconVisual from '../assets/icons/icon-visual.svg';

/* ─────────────────────────────────────────────────
   HistoryPage — Course Selection & History Orchestrator
───────────────────────────────────────────────── */
const HistoryPage = () => {
  const [selectedCourse, setSelectedCourse] = useState(null); // null | 'OR1' | 'OR2' | 'OM'
  const [view, setView] = useState(null); // null | 'solvers' | 'challenges' | 'visuals'

  if (!selectedCourse) {
    return (
      <CourseSelectionHub
        section="history"
        onSelectOR1={() => setSelectedCourse('OR1')}
        onSelectOR2={() => setSelectedCourse('OR2')}
        onSelectOM={() => setSelectedCourse('OM')}
        backTo="/"
        backLabel="RETURN TO MAIN SYSTEM"
      />
    );
  }

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <Navbar
        backTo={view ? () => setView(null) : () => setSelectedCourse(null)}
        label={view ? 'RETURN TO HISTORY SELECTION' : 'RETURN TO COURSE SELECTION'}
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
        <SolverHistoryList course={selectedCourse} />
      ) : view === 'visuals' ? (
        <VisualsHistoryList course={selectedCourse} />
      ) : (
        <ChallengeCalendarView course={selectedCourse} />
      )}
    </div>
  );
};

export default HistoryPage;
