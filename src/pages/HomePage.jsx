import React from 'react';
import { useNavigate } from 'react-router-dom';
import Window from '../components/layout/Window';

import iconSimplex from '../assets/icons/icon-simplex.png';
import iconChallenge from '../assets/icons/icon-challenge.png';
import iconHistory from '../assets/icons/icon-history.png';
import iconSettings from '../assets/icons/icon-settings.png';

/**
 * HomePage — Page 1 of PDF
 * 4 scripted retro window cards in a single horizontal row:
 * [SOLVER] [DAILY CHALLENGE] [HISTORY] [SETTINGS]
 * Embedded with the user's high-resolution image icons.
 */
const HomePage = () => {
  const navigate = useNavigate();

  return (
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
    </div>
  );
};

export default HomePage;