import React, { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Window from '../components/layout/Window';
import Navbar from '../components/layout/Navbar';
import CourseFilterBar, { useCourseFilter } from '../components/common/CourseFilterBar';

import iconLP from '../assets/icons/icon-lp.svg';
import iconIP from '../assets/icons/icon-ip.svg';
import iconSA from '../assets/icons/icon-sa.svg';
import iconSP from '../assets/icons/icon-sp.svg';
import {
  DPIcon,
  QTIcon,
  MCIcon,
  ICIcon,
  DTIcon,
  GTIcon,
  GPIcon,
  NLPIcon,
  AhpIcon,
  STIcon,
  FLIcon,
  LYIcon,
  ForecastingIcon,
  CostBenefitIcon,
  LeanQualityIcon,
  SixSigmaIcon,
} from '../components/common/RetroIcons';

const SOLVER_MODULES = [
  // OR I (4)
  {
    id: 'lp',
    course: 'OR1',
    title: 'LINEAR PROGRAMMING',
    iconSrc: iconLP,
    route: '/solver/lp',
    altText: 'Linear Programming Solver',
  },
  {
    id: 'ip',
    course: 'OR1',
    title: 'INTEGER PROGRAMMING',
    iconSrc: iconIP,
    route: '/solver/ip',
    altText: 'Integer Programming Solver',
  },
  {
    id: 'sensitivity',
    course: 'OR1',
    title: 'SENSITIVITY ANALYSIS',
    iconSrc: iconSA,
    route: '/solver/sensitivity',
    altText: 'Sensitivity Analysis Solver',
  },
  {
    id: 'special',
    course: 'OR1',
    title: 'SPECIAL MODELS',
    iconSrc: iconSP,
    route: '/solver/special',
    altText: 'Special Models Solver',
  },
  // OR II (9)
  {
    id: 'dp',
    course: 'OR2',
    title: 'DYNAMIC PROGRAMMING',
    Icon: DPIcon,
    route: '/solver/or-2/dynamic-programming',
    altText: 'Dynamic Programming Solver',
  },
  {
    id: 'qt',
    course: 'OR2',
    title: 'QUEUEING THEORY',
    Icon: QTIcon,
    route: '/solver/or-2/queueing',
    altText: 'Queueing Theory Solver',
  },
  {
    id: 'mc',
    course: 'OR2',
    title: 'MARKOV CHAINS',
    Icon: MCIcon,
    route: '/solver/or-2/markov-chains',
    altText: 'Markov Chains Solver',
  },
  {
    id: 'ic',
    course: 'OR2',
    title: 'INVENTORY CONTROL',
    Icon: ICIcon,
    route: '/solver/or-2/inventory',
    altText: 'Inventory Control Solver',
  },
  {
    id: 'dt',
    course: 'OR2',
    title: 'DECISION THEORY',
    Icon: DTIcon,
    route: '/solver/or-2/decision-theory',
    altText: 'Decision Theory Solver',
  },
  {
    id: 'gt',
    course: 'OR2',
    title: 'GAME THEORY',
    Icon: GTIcon,
    route: '/solver/or-2/game-theory',
    altText: 'Game Theory Solver',
  },
  {
    id: 'gp',
    course: 'OR2',
    title: 'GOAL PROGRAMMING',
    Icon: GPIcon,
    route: '/solver/or-2/goal-programming',
    altText: 'Goal Programming Solver',
  },
  {
    id: 'nlp',
    course: 'OR2',
    title: 'NONLINEAR PROGRAMMING',
    Icon: NLPIcon,
    route: '/solver/or-2/nonlinear-programming',
    altText: 'Nonlinear & Parabolic Programming Solver',
  },
  {
    id: 'ahp',
    course: 'OR2',
    title: 'AHP & PAIRWISE',
    Icon: AhpIcon,
    route: '/solver/ahp',
    altText: 'Analytic Hierarchy Process & Pairwise Comparison Solver',
  },
  // OM (7)
  {
    id: 'st',
    course: 'OM',
    title: 'SCHEDULING THEORY',
    Icon: STIcon,
    route: '/solver/om/scheduling-theory',
    altText: 'Scheduling Theory Solver',
  },
  {
    id: 'fl',
    course: 'OM',
    title: 'FACILITY LOCATION',
    Icon: FLIcon,
    route: '/solver/om/facility-location',
    altText: 'Facility Location Solver',
  },
  {
    id: 'ly',
    course: 'OM',
    title: 'FACILITY LAYOUT',
    Icon: LYIcon,
    route: '/solver/om/facility-layout',
    altText: 'Facility Layout & Line Balancing Solver',
  },
  {
    id: 'fc',
    course: 'OM',
    title: 'FORECASTING & PLANNING',
    Icon: ForecastingIcon,
    route: '/solver/om/forecasting',
    altText: 'Forecasting & Aggregate Planning Solver',
  },
  {
    id: 'cb',
    course: 'OM',
    title: 'COST–BENEFIT ANALYSIS',
    Icon: CostBenefitIcon,
    route: '/solver/om/cost-benefit',
    altText: 'Cost–Benefit Analysis Solver',
  },
  {
    id: 'lq',
    course: 'OM',
    title: 'LEAN, MAINTENANCE & QUALITY',
    Icon: LeanQualityIcon,
    route: '/solver/om/lean-quality',
    altText: 'Lean, Total Productive Maintenance & Quality Solver',
  },
  {
    id: 'ss',
    course: 'OM',
    title: 'SIX SIGMA & DOE',
    Icon: SixSigmaIcon,
    route: '/solver/om/six-sigma',
    altText: 'Six Sigma Statistics, ANOVA, Gage R&R & Factorial DOE Solver',
  },
];

const SOLVER_FILTER_OPTIONS = [
  { id: 'ALL', label: 'ALL (20)' },
  { id: 'OR1', label: 'OR I (4)' },
  { id: 'OR2', label: 'OR II (9)' },
  { id: 'OM', label: 'OM (7)' },
];

/**
 * SolverPage (/solver)
 * Unified 20-card Solver hub with course filter chips (ALL | OR I | OR II | OM).
 */
const SolverPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [activeCourse, setActiveCourse] = useCourseFilter({
    includeAll: true,
    initialCourse: location.state?.initialCourse || null,
  });

  const visibleSolvers = useMemo(() => {
    if (activeCourse === 'ALL') return SOLVER_MODULES;
    return SOLVER_MODULES.filter((item) => item.course === activeCourse);
  }, [activeCourse]);

  return (
    <div className="visual-hub-wrapper">
      <Navbar backTo="/" label="RETURN TO MAIN SYSTEM" />

      <CourseFilterBar
        value={activeCourse}
        onChange={setActiveCourse}
        options={SOLVER_FILTER_OPTIONS}
        ariaLabel="Solver course categories"
      />

      <div className="visual-hub-grid">
        {visibleSolvers.map(({ id, title, iconSrc, Icon, route, altText }) => (
          <Window
            key={id}
            title={title}
            iconSrc={iconSrc}
            svgIcon={Icon ? <Icon /> : undefined}
            onClick={() => navigate(route)}
            altText={altText}
          />
        ))}
      </div>
    </div>
  );
};

export default SolverPage;
