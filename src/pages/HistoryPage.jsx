import React, { useState } from 'react';
import Window from '../components/layout/Window';
import Navbar from '../components/layout/Navbar';
import CourseSelectionHub from '../components/layout/CourseSelectionHub';
import SolverHistoryList from '../components/history/SolverHistoryList';
import ChallengeCalendarView from '../components/history/ChallengeCalendarView';

import iconSolverH from '../assets/icons/icon-hs.png';
import iconChallengeH from '../assets/icons/icon-hc.png';

/* ─────────────────────────────────────────────────
   HistoryPage — Course Selection & History Orchestrator
───────────────────────────────────────────────── */
const HistoryPage = () => {
  const [selectedCourse, setSelectedCourse] = useState(null); // null | 'OR1'
  const [view, setView] = useState(null); // null | 'solvers' | 'challenges'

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
        /* Page 8: Selection — Solver History / Challenge History */
        <div className="solver-grid">
          <Window
            title="SOLVER HISTORY"
            iconSrc={iconSolverH}
            onClick={() => setView('solvers')}
            altText="Solver History"
          />
          <Window
            title="CHALLENGE HISTORY"
            iconSrc={iconChallengeH}
            onClick={() => setView('challenges')}
            altText="Challenge History"
          />
        </div>
      ) : view === 'solvers' ? (
        <SolverHistoryList course={selectedCourse} />
      ) : (
        <ChallengeCalendarView course={selectedCourse} />
      )}
    </div>
  );
};

export default HistoryPage;
