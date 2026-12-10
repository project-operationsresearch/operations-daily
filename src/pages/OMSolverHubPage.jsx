import React from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import Window from '../components/layout/Window';
import { STIcon, FLIcon, LYIcon, ForecastingIcon, CostBenefitIcon, LeanQualityIcon } from '../components/common/RetroIcons';

/**
 * OMSolverHubPage
 * Balanced 6-card (3x2) hub for Operations Management.
 */
const OMSolverHubPage = () => {
  const navigate = useNavigate();

  return (
    <div className="w-full flex flex-col items-center">
      <Navbar backTo="/solver" label="RETURN TO COURSE SELECTION" />

      <div className="om-solver-grid px-4">
        <Window
          title="SCHEDULING THEORY"
          svgIcon={<STIcon />}
          onClick={() => navigate('/solver/om/scheduling-theory')}
          altText="Scheduling Theory Solver"
        />
        <Window
          title="FACILITY LOCATION"
          svgIcon={<FLIcon />}
          onClick={() => navigate('/solver/om/facility-location')}
          altText="Facility Location Solver"
        />
        <Window
          title="FACILITY LAYOUT"
          svgIcon={<LYIcon />}
          onClick={() => navigate('/solver/om/facility-layout')}
          altText="Facility Layout & Line Balancing Solver"
        />
        <Window
          title="FORECASTING & PLANNING"
          svgIcon={<ForecastingIcon />}
          onClick={() => navigate('/solver/om/forecasting')}
          altText="Forecasting & Aggregate Planning Solver"
        />
        <Window
          title="COST–BENEFIT ANALYSIS"
          svgIcon={<CostBenefitIcon />}
          onClick={() => navigate('/solver/om/cost-benefit')}
          altText="Cost–Benefit Analysis Solver"
        />
        <Window
          title="LEAN, MAINTENANCE & QUALITY"
          svgIcon={<LeanQualityIcon />}
          onClick={() => navigate('/solver/om/lean-quality')}
          altText="Lean, Total Productive Maintenance & Quality Solver"
        />
      </div>
    </div>
  );
};

export default OMSolverHubPage;
