import React, { useState, useRef } from 'react';
import Navbar from '../components/layout/Navbar';
import SolverForm from '../components/solver/SolverForm';

/**
 * LPSolverPage
 * Linear Programming Solver with BIG M and DUALITY methods.
 */
const LPSolverPage = () => {
  const [hasResults, setHasResults] = useState(false);
  const resetSolverRef = useRef(null);

  const handleReturn = () => {
    if (hasResults && resetSolverRef.current) {
      resetSolverRef.current();
    }
  };

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <Navbar
        backTo={hasResults ? handleReturn : "/solver/or-1"}
        label={hasResults ? "RETURN TO INPUT FORM" : "RETURN TO SOLVER SELECTION"}
      />

      <div className="retro-window">
        <div className="retro-window-header">
          <div className="window-title">LINEAR PROGRAMMING SOLVER</div>
        </div>

        <div className="retro-window-body">
          <SolverForm
            solverType="LP"
            defaultMethod="BIG M"
            onHasResultsChange={setHasResults}
            resetRef={resetSolverRef}
          />
        </div>
      </div>
    </div>
  );
};

export default LPSolverPage;
