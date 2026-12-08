import React, { Suspense, lazy } from 'react';
import { HashRouter as Router, Routes, Route, Navigate } from 'react-router-dom';

import HomePage from './pages/HomePage';
import Header from './components/layout/Header';
import GlobalErrorBoundary from './components/common/GlobalErrorBoundary';

import retroGridBg from './assets/icons/icon-bg.png';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { NumberFormatProvider } from './context/NumberFormatContext';

const SolverCoursePage = lazy(() =>
  import('./pages/SolverPage').then((mod) => ({ default: mod.SolverCoursePage }))
);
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
const DailyChallengePage = lazy(() => import('./pages/DailyChallengePage'));
const HistoryPage = lazy(() => import('./pages/HistoryPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));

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

function App() {
  return (
    <ThemeProvider>
      <NumberFormatProvider>
        <AuthProvider>
          <Router>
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
                    <Route path="/solver" element={<SolverCoursePage />} />
                    <Route path="/solver/or-1" element={<SolverPage />} />
                    <Route path="/solver/lp" element={<LPSolverPage />} />
                    <Route path="/solver/ip" element={<IPSolverPage />} />
                    <Route path="/solver/sensitivity" element={<SensitivitySolverPage />} />
                    <Route path="/solver/special" element={<SpecialSolversPage />} />
                    <Route path="/solver/special/transportation" element={<TransportationSolverPage />} />
                    <Route path="/solver/special/assignment" element={<AssignmentSolverPage />} />
                    <Route path="/solver/special/shortest-route" element={<ShortestRouteSolverPage />} />
                    <Route path="/solver/special/network-flow" element={<NetworkFlowSolverPage />} />
                    <Route path="/solver/special/project-scheduling" element={<ProjectSchedulingSolverPage />} />
                    <Route path="/challenge" element={<DailyChallengePage />} />
                    <Route path="/history" element={<HistoryPage />} />
                    <Route path="/settings" element={<SettingsPage />} />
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
