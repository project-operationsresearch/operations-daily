import React from 'react';
import { useNavigate } from 'react-router-dom';
import Window from '../components/layout/Window';

import iconSimplex from '../assets/icons/icon-simplex.svg';
import iconChallenge from '../assets/icons/icon-challenge.svg';
import iconHistory from '../assets/icons/icon-history.svg';
import iconVisual from '../assets/icons/icon-visual.svg';

/**
 * HomePage — Main System Hub
 * 4 scripted retro window cards in a single horizontal row on desktop/landscape:
 * [SOLVER] [DAILY CHALLENGE] [HISTORY] [VISUAL]
 */
const HomePage = () => {
  const navigate = useNavigate();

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
          title="VISUAL"
          iconSrc={iconVisual}
          onClick={() => navigate('/visual')}
          altText="Visual Studio — Interactive Diagrams & Simulations"
        />
      </div>
    </div>
  );
};

export default HomePage;
