import React, { Suspense, lazy } from 'react';
import { HashRouter as Router, Routes, Route, Navigate, useParams, useLocation } from 'react-router-dom';

import HomePage from './pages/HomePage';
import Header from './components/layout/Header';
import TopSettingsButton from './components/layout/TopSettingsButton';
import NotificationBell from './components/layout/NotificationBell';
import TutorialButton from './components/layout/TutorialButton';
import GlobalErrorBoundary from './components/common/GlobalErrorBoundary';

import retroGridBg from './assets/icons/icon-bg.svg';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { NumberFormatProvider } from './context/NumberFormatContext';

const SolverPage = lazy(() => import('./pages/SolverPage'));
const LPSolverPage = lazy(() => import('./pages/LPSolverPage'));
const IPSolverPage = lazy(() => import('./pages/IPSolverPage'));
const SensitivitySolverPage = lazy(() => import('./pages/SensitivitySolverPage'));
const SpecialSolversPage = lazy(() => import('./pages/SpecialSolversPage'));
const TransportationSolverPage = lazy(() => import('./pages/TransportationSolverPage'));
const AssignmentSolverPage = lazy(() => import('./pages/AssignmentSolverPage'));
const ShortestRouteSolverPage = lazy(() => import('./pages/ShortestRouteSolverPage'));
const NetworkFlowSolverPage = lazy(() => import('./pages/NetworkFlowSolverPage'));
const ProjectSchedulingSolverPage = lazy(() => import('./pages/ProjectSchedulingSolverPage'));
const DynamicProgrammingSolverPage = lazy(() => import('./pages/or2/DynamicProgrammingSolverPage'));
const QueueingSolverPage = lazy(() => import('./pages/or2/QueueingSolverPage'));
const MarkovChainSolverPage = lazy(() => import('./pages/or2/MarkovChainSolverPage'));
const InventorySolverPage = lazy(() => import('./pages/or2/InventorySolverPage'));
const DecisionAnalysisSolverPage = lazy(() => import('./pages/or2/DecisionAnalysisSolverPage'));
const GameTheorySolverPage = lazy(() => import('./pages/or2/GameTheorySolverPage'));
const GoalProgrammingSolverPage = lazy(() => import('./pages/or2/GoalProgrammingSolverPage'));
const NonlinearProgrammingSolverPage = lazy(() => import('./pages/or2/NonlinearProgrammingSolverPage'));
const AhpSolverPage = lazy(() => import('./pages/or2/AhpSolverPage'));
const SchedulingTheorySolverPage = lazy(() => import('./pages/om/SchedulingTheorySolverPage'));
const FacilityLocationSolverPage = lazy(() => import('./pages/om/FacilityLocationSolverPage'));
const FacilityLayoutSolverPage = lazy(() => import('./pages/om/FacilityLayoutSolverPage'));
const ForecastingSolverPage = lazy(() => import('./pages/om/ForecastingSolverPage'));
const CostBenefitSolverPage = lazy(() => import('./pages/om/CostBenefitSolverPage'));
const LeanQualitySolverPage = lazy(() => import('./pages/om/LeanQualitySolverPage'));
const SixSigmaSolverPage = lazy(() => import('./pages/om/SixSigmaSolverPage'));
const DailyChallengePage = lazy(() => import('./pages/DailyChallengePage'));
const HistoryPage = lazy(() => import('./pages/HistoryPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const VisualHubPage = lazy(() => import('./pages/visual/VisualHubPage'));
const VisualWorkspacePage = lazy(() => import('./pages/visual/VisualWorkspacePage'));

const RouteLoadingFallback = () => (
  <div
    style={{
      width: '100%',
      minHeight: '320px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '32px 16px',
    }}
  >
    <div
      className="retro-window-compact"
      style={{ maxWidth: '380px', width: '100%', textAlign: 'center' }}
    >
      <div className="retro-window-header">
        <div className="window-dots">
          <span className="window-dot" />
          <span className="window-dot" />
          <span className="window-dot" />
        </div>
        <div className="window-title">SYSTEM LOADER</div>
      </div>
      <div
        className="retro-window-body"
        style={{
          padding: '28px 20px',
          color: 'var(--text-dim)',
          fontSize: '0.88rem',
          letterSpacing: '0.14em',
          fontWeight: 700,
        }}
      >
        LOADING MODULE...
      </div>
    </div>
  </div>
);

const VisualLegacyRedirect = () => {
  const { module } = useParams();
  const location = useLocation();
  return <Navigate to={`/visuals/${module}`} state={location.state} replace />;
};

function App() {
  return (
    <ThemeProvider>
      <NumberFormatProvider>
        <AuthProvider>
          <Router>
            <div className="top-right-actions">
              <TutorialButton />
              <NotificationBell />
              <TopSettingsButton />
            </div>
            {/* Retro Perspective Grid Background Image */}
            <div className="perspective-grid-bg">
              <img
                src={retroGridBg}
                alt="Retro Grid Horizon"
                className="grid-bg-image"
                referrerPolicy="no-referrer"
              />
            </div>

            {/* Centered Application Shell */}
            <div className="page-shell">
              {/* Global Header with Logo, Subtitle, and Version */}
              <Header />

              {/* Routes — following Flowchart */}
              <GlobalErrorBoundary>
                <Suspense fallback={<RouteLoadingFallback />}>
                  <Routes>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/solver" element={<SolverPage />} />
                    <Route path="/solver/or-1" element={<Navigate to="/solver" state={{ initialCourse: 'OR1' }} replace />} />
                    <Route path="/solver/lp" element={<LPSolverPage />} />
                    <Route path="/solver/ip" element={<IPSolverPage />} />
                    <Route path="/solver/sensitivity" element={<SensitivitySolverPage />} />
                    <Route path="/solver/special" element={<SpecialSolversPage />} />
                    <Route path="/solver/special/transportation" element={<TransportationSolverPage />} />
                    <Route path="/solver/special/assignment" element={<AssignmentSolverPage />} />
                    <Route path="/solver/special/shortest-route" element={<ShortestRouteSolverPage />} />
                    <Route path="/solver/special/network-flow" element={<NetworkFlowSolverPage />} />
                    <Route path="/solver/special/project-scheduling" element={<ProjectSchedulingSolverPage />} />
                    <Route path="/solver/or-2" element={<Navigate to="/solver" state={{ initialCourse: 'OR2' }} replace />} />
                    <Route path="/solver/or-2/dynamic-programming" element={<DynamicProgrammingSolverPage />} />
                    <Route path="/solver/or-2/queueing" element={<QueueingSolverPage />} />
                    <Route path="/solver/or-2/markov-chains" element={<MarkovChainSolverPage />} />
                    <Route path="/solver/or-2/inventory" element={<InventorySolverPage />} />
                    <Route path="/solver/or-2/decision-theory" element={<DecisionAnalysisSolverPage />} />
                    <Route path="/solver/or-2/decision-analysis" element={<DecisionAnalysisSolverPage />} />
                    <Route path="/solver/or-2/game-theory" element={<GameTheorySolverPage />} />
                    <Route path="/solver/or-2/goal-programming" element={<GoalProgrammingSolverPage />} />
                    <Route path="/solver/or-2/nonlinear-programming" element={<NonlinearProgrammingSolverPage />} />
                    <Route path="/solver/ahp" element={<AhpSolverPage />} />
                    <Route path="/solver/or-2/ahp" element={<AhpSolverPage />} />
                    <Route path="/solver/om" element={<Navigate to="/solver" state={{ initialCourse: 'OM' }} replace />} />
                    <Route path="/solver/om/scheduling-theory" element={<SchedulingTheorySolverPage />} />
                    <Route path="/solver/om/facility-location" element={<FacilityLocationSolverPage />} />
                    <Route path="/solver/om/facility-layout" element={<FacilityLayoutSolverPage />} />
                    <Route path="/solver/om/forecasting" element={<ForecastingSolverPage />} />
                    <Route path="/solver/om/cost-benefit" element={<CostBenefitSolverPage />} />
                    <Route path="/solver/om/lean-quality" element={<LeanQualitySolverPage />} />
                    <Route path="/solver/om/six-sigma" element={<SixSigmaSolverPage />} />
                    <Route path="/challenge" element={<DailyChallengePage />} />
                    <Route path="/challenge/stats" element={<DailyChallengePage initialTab="stats" />} />
              <Route path="/challenge/:track" element={<DailyChallengePage />} />
                    <Route path="/challenge/leaderboard" element={<DailyChallengePage initialTab="leaderboard" />} />
                    <Route path="/daily" element={<Navigate to="/challenge" replace />} />
                    <Route path="/history/:section?" element={<HistoryPage />} />
                    <Route path="/settings/acc" element={<Navigate to="/settings/account" replace />} />
              <Route path="/settings/:section?" element={<SettingsPage />} />
                    <Route path="/visuals" element={<VisualHubPage />} />
                    <Route path="/visuals/:module" element={<VisualWorkspacePage />} />
                    <Route path="/visual" element={<Navigate to="/visuals" replace />} />
                    <Route path="/visual/:module" element={<VisualLegacyRedirect />} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </Suspense>
              </GlobalErrorBoundary>
            </div>
          </Router>
        </AuthProvider>
      </NumberFormatProvider>
    </ThemeProvider>
  );
}

export default App;
