import React, { useState, useRef } from 'react';
import Navbar from '../components/layout/Navbar';
import SolverForm from '../components/solver/SolverForm';

/**
 * IPSolverPage
 * Integer Programming Solver with CUTTING PLANE and BRANCH & BOUND methods.
 */
const IPSolverPage = () => {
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
        {/* Header Bar matching Integer Programming Solver.png */}
        <div className="retro-window-header">
          <div className="window-title">INTEGER PROGRAMMING SOLVER</div>
        </div>

        {/* Form Body */}
        <div className="retro-window-body">
          <SolverForm
            solverType="IP"
            defaultMethod="CUTTING PLANE"
            onHasResultsChange={setHasResults}
            resetRef={resetSolverRef}
          />
        </div>
      </div>
    </div>
  );
};

export default IPSolverPage;
