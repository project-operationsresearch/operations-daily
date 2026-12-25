import React, { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Window from '../components/layout/Window';
import Navbar from '../components/layout/Navbar';
import CourseFilterBar, { useCourseFilter } from '../components/common/CourseFilterBar';
import HubSearchBar, {
  HubSearchEmptyState,
  HUB_COURSE_LABELS,
  matchesHubQuery,
  scoreHubQuery,
} from '../components/common/HubSearchBar';

import iconLP from '../assets/icons/icon-lp.svg';
import iconIP from '../assets/icons/icon-ip.svg';
import iconSA from '../assets/icons/icon-sa.svg';
import iconTP from '../assets/icons/icon-tp.svg';
import iconAS from '../assets/icons/icon-as.svg';
import iconSR from '../assets/icons/icon-sr.svg';
import iconNF from '../assets/icons/icon-nf.svg';
import iconPS from '../assets/icons/icon-ps.svg';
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
  // OR I (8)
  {
    id: 'lp',
    course: 'OR1',
    title: 'LINEAR PROGRAMMING',
    iconSrc: iconLP,
    route: '/solver/lp',
    altText: 'Linear Programming Solver',
    keywords: ['LP', 'Simplex', 'Big M', 'Dual Simplex', 'Duality', 'Linear', 'Tableau', 'Maximization', 'Minimization'],
  },
  {
    id: 'ip',
    course: 'OR1',
    title: 'INTEGER PROGRAMMING',
    iconSrc: iconIP,
    route: '/solver/ip',
    altText: 'Integer Programming Solver',
    keywords: ['IP', 'ILP', 'MILP', 'Cutting Plane', 'Gomory', 'Branch & Bound', 'Branch and Bound', 'Integer'],
  },
  {
    id: 'sensitivity',
    course: 'OR1',
    title: 'SENSITIVITY ANALYSIS',
    iconSrc: iconSA,
    route: '/solver/sensitivity',
    altText: 'Sensitivity Analysis Solver',
    keywords: ['SA', 'Sensitivity', 'Shadow Price', 'Dual Price', 'Allowable Range', 'RHS', 'Reduced Cost', '100% Rule'],
  },
  {
    id: 'transportation',
    course: 'OR1',
    title: 'TRANSPORTATION',
    iconSrc: iconTP,
    route: '/solver/special/transportation',
    altText: 'Transportation Problem Solver',
    keywords: ['Transportation', 'TP', 'NWCR', 'Northwest Corner', 'Least Cost', 'VAM', 'Vogel', 'MODI', 'Stepping Stone', 'Supply', 'Demand'],
  },
  {
    id: 'assignment',
    course: 'OR1',
    title: 'ASSIGNMENT',
    iconSrc: iconAS,
    route: '/solver/special/assignment',
    altText: 'Assignment Problem Solver',
    keywords: ['Assignment', 'AS', 'Hungarian', 'Job Assignment', 'Bipartite', 'Minimization', 'Maximization'],
  },
  {
    id: 'shortest-route',
    course: 'OR1',
    title: 'SHORTEST ROUTE',
    iconSrc: iconSR,
    route: '/solver/special/shortest-route',
    altText: 'Shortest Route Problem Solver',
    keywords: ['Shortest Route', 'Shortest Path', 'SR', 'Dijkstra', 'Network', 'Graph'],
  },
  {
    id: 'network-flow',
    course: 'OR1',
    title: 'NETWORK FLOW',
    iconSrc: iconNF,
    route: '/solver/special/network-flow',
    altText: 'Network Flow Problem Solver',
    keywords: ['Network Flow', 'NF', 'Max Flow', 'Min Cut', 'Ford-Fulkerson', 'Edmonds-Karp', 'Augmenting Path'],
  },
  {
    id: 'project-scheduling',
    course: 'OR1',
    title: 'PROJECT SCHEDULING',
    iconSrc: iconPS,
    route: '/solver/special/project-scheduling',
    altText: 'Project Scheduling Solver',
    keywords: ['Project Scheduling', 'PS', 'PERT', 'CPM', 'Critical Path', 'Crashing', 'Slack', 'Float', 'Time-Cost'],
  },
  // OR II (9)
  {
    id: 'dp',
    course: 'OR2',
    title: 'DYNAMIC PROGRAMMING',
    Icon: DPIcon,
    route: '/solver/or-2/dynamic-programming',
    altText: 'Dynamic Programming Solver',
    keywords: ['DP', 'Dynamic Programming', 'Knapsack', 'Stagecoach', 'Bellman', 'Backward Recursion', 'Shortest Path'],
  },
  {
    id: 'qt',
    course: 'OR2',
    title: 'QUEUEING THEORY',
    Icon: QTIcon,
    route: '/solver/or-2/queueing',
    altText: 'Queueing Theory Solver',
    keywords: ['QT', 'Queueing', 'Queuing', 'M/M/1', 'M/M/s', 'M/M/1/K', 'M/M/s/K', 'M/D/1', 'M/G/1', 'Erlang', 'G/G/c', 'Little Law', 'Waiting Line'],
  },
  {
    id: 'mc',
    course: 'OR2',
    title: 'MARKOV CHAINS',
    Icon: MCIcon,
    route: '/solver/or-2/markov-chains',
    altText: 'Markov Chains Solver',
    keywords: ['MC', 'Markov', 'Transition Matrix', 'Steady State', 'Absorbing', 'Stochastic', 'Chapman-Kolmogorov'],
  },
  {
    id: 'ic',
    course: 'OR2',
    title: 'INVENTORY CONTROL',
    Icon: ICIcon,
    route: '/solver/or-2/inventory',
    altText: 'Inventory Control Solver',
    keywords: ['IC', 'Inventory', 'EOQ', 'EPQ', 'Quantity Discount', 'Newsvendor', 'Reorder Point', 'ROP', 'Safety Stock', 'ABC'],
  },
  {
    id: 'dt',
    course: 'OR2',
    title: 'DECISION THEORY',
    Icon: DTIcon,
    route: '/solver/or-2/decision-theory',
    altText: 'Decision Theory Solver',
    keywords: ['DT', 'Decision Theory', 'Decision Analysis', 'EMV', 'EOL', 'EVPI', 'Maximax', 'Maximin', 'Minimax Regret', 'Hurwicz', 'Laplace', 'Payoff'],
  },
  {
    id: 'gt',
    course: 'OR2',
    title: 'GAME THEORY',
    Icon: GTIcon,
    route: '/solver/or-2/game-theory',
    altText: 'Game Theory Solver',
    keywords: ['GT', 'Game Theory', 'Nash', 'Saddle Point', 'Dominance', 'Mixed Strategy', 'Zero Sum', 'Minimax', 'Payoff Matrix'],
  },
  {
    id: 'gp',
    course: 'OR2',
    title: 'GOAL PROGRAMMING',
    Icon: GPIcon,
    route: '/solver/or-2/goal-programming',
    altText: 'Goal Programming Solver',
    keywords: ['GP', 'Goal Programming', 'Preemptive', 'Lexicographic', 'Weighted Goal', 'Deviational Variables'],
  },
  {
    id: 'nlp',
    course: 'OR2',
    title: 'NONLINEAR PROGRAMMING',
    Icon: NLPIcon,
    route: '/solver/or-2/nonlinear-programming',
    altText: 'Nonlinear & Parabolic Programming Solver',
    keywords: ['NLP', 'Nonlinear', 'Parabolic', 'Quadratic', 'KKT', 'Karush-Kuhn-Tucker', 'Lagrange', 'Hessian', 'Gradient', 'Convex'],
  },
  {
    id: 'ahp',
    course: 'OR2',
    title: 'AHP & PAIRWISE',
    Icon: AhpIcon,
    route: '/solver/ahp',
    altText: 'Analytic Hierarchy Process & Pairwise Comparison Solver',
    keywords: ['AHP', 'Analytic Hierarchy Process', 'Pairwise', 'Saaty', 'Consistency Ratio', 'CR', 'Priority Vector', 'Eigenvalue', 'MCDM'],
  },
  // OM (7)
  {
    id: 'st',
    course: 'OM',
    title: 'SCHEDULING THEORY',
    Icon: STIcon,
    route: '/solver/om/scheduling-theory',
    altText: 'Scheduling Theory Solver',
    keywords: ['ST', 'Scheduling', 'SPT', 'EDD', 'WSPT', 'LPT', 'LDD', 'FIFO', 'FCFS', 'LIFO', 'Critical Ratio', 'CR', 'Moore-Hodgson', 'Johnson', 'Flow Shop', 'Makespan', 'Tardiness'],
  },
  {
    id: 'fl',
    course: 'OM',
    title: 'FACILITY LOCATION',
    Icon: FLIcon,
    route: '/solver/om/facility-location',
    altText: 'Facility Location Solver',
    keywords: ['FL', 'Facility Location', 'Center of Gravity', 'Centroid', 'Load-Distance', 'Factor Rating', 'Break-Even', 'Rectilinear', 'Euclidean'],
  },
  {
    id: 'ly',
    course: 'OM',
    title: 'FACILITY LAYOUT',
    Icon: LYIcon,
    route: '/solver/om/facility-layout',
    altText: 'Facility Layout & Line Balancing Solver',
    keywords: ['LY', 'Facility Layout', 'Line Balancing', 'ALDEP', 'CORELAP', 'CRAFT', 'RPW', 'Cycle Time', 'Workstation', 'Assembly Line', 'Takt Time'],
  },
  {
    id: 'fc',
    course: 'OM',
    title: 'FORECASTING & PLANNING',
    Icon: ForecastingIcon,
    route: '/solver/om/forecasting',
    altText: 'Forecasting & Aggregate Planning Solver',
    keywords: ['FC', 'Forecasting', 'Aggregate Planning', 'Moving Average', 'Exponential Smoothing', 'Holt', 'Seasonality', 'Linear Regression', 'MAD', 'MSE', 'RMSE', 'MAPE'],
  },
  {
    id: 'cb',
    course: 'OM',
    title: 'COST–BENEFIT ANALYSIS',
    Icon: CostBenefitIcon,
    route: '/solver/om/cost-benefit',
    altText: 'Cost–Benefit Analysis Solver',
    keywords: ['CB', 'Cost-Benefit', 'CBA', 'BCR', 'NPV', 'IRR', 'Payback', 'Engineering Economy', 'Equivalent Uniform Annual', 'EUAC', 'Discount Rate'],
  },
  {
    id: 'lq',
    course: 'OM',
    title: 'LEAN, MAINTENANCE & QUALITY',
    Icon: LeanQualityIcon,
    route: '/solver/om/lean-quality',
    altText: 'Lean, Total Productive Maintenance & Quality Solver',
    keywords: ['LQ', 'Lean', 'TPM', 'Maintenance', 'Quality', 'Cp', 'Cpk', 'Pp', 'Ppk', 'Process Capability', 'SPC', 'Xbar', 'X-bar', 'R-Chart', 'I-MR', 'p-Chart', 'c-Chart', 'u-Chart', 'Weibull', 'Reliability', 'MTBF', 'SMED', 'OEE', 'TEEP', 'Takt'],
  },
  {
    id: 'ss',
    course: 'OM',
    title: 'SIX SIGMA & DOE',
    Icon: SixSigmaIcon,
    route: '/solver/om/six-sigma',
    altText: 'Six Sigma Statistics, ANOVA, Gage R&R & Factorial DOE Solver',
    keywords: ['SS', 'Six Sigma', 'DMAIC', 'DOE', 'Hypothesis', 't-Test', 'ANOVA', 'F-Test', 'p-Value', 'Gage R&R', 'MSA', 'Repeatability', 'Reproducibility', 'Factorial', '2^2', '2^3', 'Interaction'],
  },
];

const SOLVER_FILTER_OPTIONS = [
  { id: 'ALL', label: 'ALL (24)' },
  { id: 'OR1', label: 'OR I (8)' },
  { id: 'OR2', label: 'OR II (9)' },
  { id: 'OM', label: 'OM (7)' },
];

/**
 * SolverPage (/solver)
 * Unified 24-card Solver hub with course filter chips (ALL | OR I | OR II | OM).
 */
const SolverPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [activeCourse, setActiveCourse] = useCourseFilter({
    includeAll: true,
    initialCourse: location.state?.initialCourse || null,
  });

  const [searchQuery, setSearchQuery] = useState('');

  const { visibleSolvers, resultSummary } = useMemo(() => {
    const courseScoped =
      activeCourse === 'ALL'
        ? SOLVER_MODULES
        : SOLVER_MODULES.filter((item) => item.course === activeCourse);

    if (!searchQuery.trim()) {
      return { visibleSolvers: courseScoped, resultSummary: '' };
    }

    const scopedMatches = courseScoped
      .filter((item) => matchesHubQuery(item, searchQuery))
      .sort((a, b) => scoreHubQuery(b, searchQuery) - scoreHubQuery(a, searchQuery));
    if (scopedMatches.length === 0 && activeCourse !== 'ALL') {
      const allMatches = SOLVER_MODULES.filter((item) => matchesHubQuery(item, searchQuery)).sort(
        (a, b) => scoreHubQuery(b, searchQuery) - scoreHubQuery(a, searchQuery)
      );
      if (allMatches.length > 0) {
        return {
          visibleSolvers: allMatches,
          resultSummary: `0 in ${HUB_COURSE_LABELS[activeCourse]} · Showing ${allMatches.length} match${allMatches.length === 1 ? '' : 'es'} across ALL courses`,
        };
      }
    }

    return {
      visibleSolvers: scopedMatches,
      resultSummary:
        scopedMatches.length > 0
          ? `${scopedMatches.length} match${scopedMatches.length === 1 ? '' : 'es'}`
          : '',
    };
  }, [activeCourse, searchQuery]);

  return (
    <div className="visual-hub-wrapper">
      <Navbar backTo="/" label="RETURN TO MAIN SYSTEM" />

      <CourseFilterBar
        value={activeCourse}
        onChange={setActiveCourse}
        options={SOLVER_FILTER_OPTIONS}
        ariaLabel="Solver course categories"
      />

      <HubSearchBar
        value={searchQuery}
        onChange={setSearchQuery}
        placeholder="Search solvers, methods, or acronyms (e.g. Big M, Dijkstra, ANOVA, SMED)..."
        ariaLabel="Search solvers"
        resultSummary={resultSummary}
      />

      {visibleSolvers.length > 0 ? (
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
      ) : (
        <HubSearchEmptyState
          entityLabel="SOLVERS"
          query={searchQuery}
          onClear={() => setSearchQuery('')}
        />
      )}
    </div>
  );
};

export default SolverPage;
