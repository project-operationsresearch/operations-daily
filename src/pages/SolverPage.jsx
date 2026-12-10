import React from 'react';
import { useNavigate } from 'react-router-dom';
import Window from '../components/layout/Window';
import Navbar from '../components/layout/Navbar';
import CourseSelectionHub from '../components/layout/CourseSelectionHub';

import iconLP from '../assets/icons/icon-lp.png';
import iconIP from '../assets/icons/icon-ip.png';
import iconSA from '../assets/icons/icon-sa.png';
import iconSP from '../assets/icons/icon-sp.png';

/**
 * SolverCoursePage
 * Course hub displayed after selecting SOLVER on the Home screen:
 * [OR I] -> /solver/or-1 (LP, IP, SA, SP)
 * [OR II] -> /solver/or-2 (DP, QT, MC, IC, DA, GT, GP, NLP)
 */
export const SolverCoursePage = () => {
  const navigate = useNavigate();

  return (
    <CourseSelectionHub
      section="solver"
      onSelectOR1={() => navigate('/solver/or-1')}
      onSelectOR2={() => navigate('/solver/or-2')}
      onSelectOM={() => navigate('/solver/om')}
      backTo="/"
      backLabel="RETURN TO MAIN SYSTEM"
    />
  );
};

/**
 * SolverPage — Operations Research I Solver Selection
 * 4-card horizontal selection grid:
 * [LP SOLVER] [IP SOLVER] [SA SOLVER] [SP SOLVER]
 */
const SolverPage = () => {
  const navigate = useNavigate();

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <Navbar backTo="/solver" label="RETURN TO COURSE SELECTION" />

      {/* 4 Cards Grid matching Solver.png */}
      <div className="simplex-solver-grid px-4">
        <Window
          title="LINEAR PROGRAMMING"
          iconSrc={iconLP}
          onClick={() => navigate('/solver/lp')}
          altText="Linear Programming Solver"
        />

        <Window
          title="INTEGER PROGRAMMING"
          iconSrc={iconIP}
          onClick={() => navigate('/solver/ip')}
          altText="Integer Programming Solver"
        />

        <Window
          title="SENSITIVITY ANALYSIS"
          iconSrc={iconSA}
          onClick={() => navigate('/solver/sensitivity')}
          altText="Sensitivity Analysis Solver"
        />

        <Window
          title="SPECIAL MODELS"
          iconSrc={iconSP}
          onClick={() => navigate('/solver/special')}
          altText="Special Models Solver"
        />
      </div>
    </div>
  );
};

export default SolverPage;
