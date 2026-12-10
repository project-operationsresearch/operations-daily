import React from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import Window from '../components/layout/Window';
import {
  DPIcon,
  QTIcon,
  MCIcon,
  ICIcon,
  DTIcon,
  GTIcon,
  GPIcon,
  NLPIcon,
} from '../components/common/RetroIcons';

/**
 * OR2SolverHubPage
 * 8-card hub for Operations Research II (4x2 on desktop, 2x4 on mobile portrait, 4x2 on mobile landscape).
 */
const OR2SolverHubPage = () => {
  const navigate = useNavigate();

  return (
    <div className="w-full flex flex-col items-center">
      <Navbar backTo="/solver" label="RETURN TO COURSE SELECTION" />

      <div className="or2-solver-grid px-4">
        <Window
          title="DYNAMIC PROGRAMMING"
          svgIcon={<DPIcon />}
          onClick={() => navigate('/solver/or-2/dynamic-programming')}
          altText="Dynamic Programming Solver"
        />
        <Window
          title="QUEUEING THEORY"
          svgIcon={<QTIcon />}
          onClick={() => navigate('/solver/or-2/queueing')}
          altText="Queueing Theory Solver"
        />
        <Window
          title="MARKOV CHAINS"
          svgIcon={<MCIcon />}
          onClick={() => navigate('/solver/or-2/markov-chains')}
          altText="Markov Chains Solver"
        />
        <Window
          title="INVENTORY CONTROL"
          svgIcon={<ICIcon />}
          onClick={() => navigate('/solver/or-2/inventory')}
          altText="Inventory Control Solver"
        />
        <Window
          title="DECISION THEORY"
          svgIcon={<DTIcon />}
          onClick={() => navigate('/solver/or-2/decision-theory')}
          altText="Decision Theory Solver"
        />
        <Window
          title="GAME THEORY"
          svgIcon={<GTIcon />}
          onClick={() => navigate('/solver/or-2/game-theory')}
          altText="Game Theory Solver"
        />
        <Window
          title="GOAL PROGRAMMING"
          svgIcon={<GPIcon />}
          onClick={() => navigate('/solver/or-2/goal-programming')}
          altText="Goal Programming Solver"
        />
        <Window
          title="NONLINEAR PROGRAMMING"
          svgIcon={<NLPIcon />}
          onClick={() => navigate('/solver/or-2/nonlinear-programming')}
          altText="Nonlinear & Parabolic Programming Solver"
        />
      </div>
    </div>
  );
};

export default OR2SolverHubPage;
