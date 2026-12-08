import React from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import Window from '../components/layout/Window';

import iconTP from '../assets/icons/icon-tp.png';
import iconAS from '../assets/icons/icon-as.png';
import iconSR from '../assets/icons/icon-sr.png';
import iconNF from '../assets/icons/icon-nf.png';
import iconPS from '../assets/icons/icon-ps.png';

/**
 * SpecialSolversPage
 * Sub-hub for Special Linear Programming Models.
 * Matches SP Solvers.png from GUI mockups with 5 horizontal cards:
 * [TP SOLVER] [AS SOLVER] [SR SOLVER] [NF SOLVER] [PS SOLVER]
 * Embedded with user's uploaded image icons inside scripted window cards.
 */
const SpecialSolversPage = () => {
  const navigate = useNavigate();

  return (
    <div className="w-full flex flex-col items-center">
      <Navbar backTo="/solver/or-1" label="RETURN TO SOLVER SELECTION" />

      {/* 5-Card Horizontal Row matching SP Solvers.png */}
      <div className="special-solver-grid px-4">
        <Window
          title="TP SOLVER"
          iconSrc={iconTP}
          onClick={() => navigate('/solver/special/transportation')}
          altText="TP Solver (Transportation Problem)"
        />

        <Window
          title="AS SOLVER"
          iconSrc={iconAS}
          onClick={() => navigate('/solver/special/assignment')}
          altText="AS Solver (Assignment Problem)"
        />

        <Window
          title="SR SOLVER"
          iconSrc={iconSR}
          onClick={() => navigate('/solver/special/shortest-route')}
          altText="SR Solver (Shortest Route Problem)"
        />

        <Window
          title="NF SOLVER"
          iconSrc={iconNF}
          onClick={() => navigate('/solver/special/network-flow')}
          altText="NF Solver (Network Flow Problem)"
        />

        <Window
          title="PS SOLVER"
          iconSrc={iconPS}
          onClick={() => navigate('/solver/special/project-scheduling')}
          altText="PS Solver (Project Scheduling PERT/CPM)"
        />
      </div>
    </div>
  );
};

export default SpecialSolversPage;
