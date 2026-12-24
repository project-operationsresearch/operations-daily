import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { VISUAL_MODULE_META } from '../../services/visual/visualModulesRegistry';

const TABS = [
  { id: 'quickstart', label: 'QUICK START' },
  { id: 'solvers', label: 'SOLVERS' },
  { id: 'visuals', label: 'VISUALS' },
  { id: 'challenges', label: 'CHALLENGES' },
  { id: 'history', label: 'HISTORY & SYNC' },
];

const SOLVER_CONTEXT_MAP = {
  '/solver/lp': {
    label: 'LP SOLVER',
    tip: 'Pick Big M, Dual Simplex, or Duality. Blue highlights mark the active pivot row and column.',
  },
  '/solver/ip': {
    label: 'IP SOLVER',
    tip: 'Switch between Gomory Cutting Plane and Branch & Bound for exact integer optima.',
  },
  '/solver/sensitivity': {
    label: 'SENSITIVITY ANALYSIS',
    tip: 'Check allowable ranges, shadow prices, the 100% Rule, and use Reinput to re-optimize.',
  },
  '/solver/special/transportation': {
    label: 'TRANSPORTATION',
    tip: 'Choose NWC, Least Cost, or VAM for initial allocation; dummy rows/columns auto-balance.',
  },
  '/solver/special/assignment': {
    label: 'ASSIGNMENT',
    tip: 'Runs the Hungarian Method with row/column reductions and optimal zero-line covering.',
  },
  '/solver/special/shortest-route': {
    label: 'SHORTEST ROUTE',
    tip: 'Traces Dijkstra node relaxation step-by-step from your selected origin to destination.',
  },
  '/solver/special/network-flow': {
    label: 'NETWORK FLOW',
    tip: 'Computes max flow and minimum cut via augmenting paths in Edmonds–Karp order.',
  },
  '/solver/special/project-scheduling': {
    label: 'PROJECT SCHEDULING',
    tip: 'Switch between PERT/CPM critical-path estimates and minimum-cost CPM Crashing.',
  },
  '/solver/or-2/dynamic-programming': {
    label: 'DYNAMIC PROGRAMMING',
    tip: 'Select Stagecoach, Knapsack, or Resource Allocation with Backward or Forward recursion.',
  },
  '/solver/or-2/queueing': {
    label: 'QUEUEING THEORY',
    tip: 'Supports M/M/1, M/M/s, finite-K, M/D/1, M/G/1, M/E_k/1, and G/G/c with optional cost rates.',
  },
  '/solver/or-2/markov-chains': {
    label: 'MARKOV CHAINS',
    tip: 'Each row must sum to 1. Compute n-step transitions, steady-state π*, or absorbing matrices.',
  },
  '/solver/or-2/inventory': {
    label: 'INVENTORY CONTROL',
    tip: 'Evaluate EOQ, EPQ, Quantity Discounts, or stochastic Reorder Point and Safety Stock.',
  },
  '/solver/or-2/decision-theory': {
    label: 'DECISION THEORY',
    tip: 'Analyze Certainty, Risk (EMV/EVPI), and Uncertainty (Maximax, Maximin, Hurwicz, Laplace).',
  },
  '/solver/or-2/decision-analysis': {
    label: 'DECISION THEORY',
    tip: 'Analyze Certainty, Risk (EMV/EVPI), and Uncertainty (Maximax, Maximin, Hurwicz, Laplace).',
  },
  '/solver/or-2/game-theory': {
    label: 'GAME THEORY',
    tip: 'Detects saddle points, iterated dominance, 2×2 mixed strategies, and m×n LP reductions.',
  },
  '/solver/or-2/goal-programming': {
    label: 'GOAL PROGRAMMING',
    tip: 'Set weighted or preemptive priority levels (P1 ≫ P2) for target deviation minimization.',
  },
  '/solver/or-2/nonlinear-programming': {
    label: 'NONLINEAR PROGRAMMING',
    tip: 'Covers 1D/2D parabolic KKT, Lagrange Multipliers with Bordered Hessian, and Golden-Section.',
  },
  '/solver/ahp': {
    label: 'AHP & PAIRWISE',
    tip: 'Edit the upper triangle with Saaty 1–9 values; reciprocals auto-fill and CR < 0.10 validates.',
  },
  '/solver/or-2/ahp': {
    label: 'AHP & PAIRWISE',
    tip: 'Edit the upper triangle with Saaty 1–9 values; reciprocals auto-fill and CR < 0.10 validates.',
  },
  '/solver/om/scheduling-theory': {
    label: 'SCHEDULING THEORY',
    tip: 'Run SPT, EDD, WSPT, Moore–Hodgson, Johnson’s Rule, or parallel-machine LPT heuristics.',
  },
  '/solver/om/facility-location': {
    label: 'FACILITY LOCATION',
    tip: 'Compare Center of Gravity, Rectilinear Median, Break-Even, and Weighted Factor Rating.',
  },
  '/solver/om/facility-layout': {
    label: 'FACILITY LAYOUT',
    tip: 'Optimize From–To pairwise exchanges or balance assembly lines using RPW.',
  },
  '/solver/om/forecasting': {
    label: 'FORECASTING & PLANNING',
    tip: 'Forecast with MA, WMA, SES, Holt, or Seasonality, plus Chase/Level/Mixed aggregate plans.',
  },
  '/solver/om/cost-benefit': {
    label: 'COST–BENEFIT ANALYSIS',
    tip: 'Calculate NPV, BCR, IRR, Payback, and incremental multi-alternative comparisons.',
  },
  '/solver/om/lean-quality': {
    label: 'LEAN, TPM & QUALITY',
    tip: 'Includes OEE/TEEP, Cp/Cpk/Pp/Ppk, SPC charts, TPM PM/Weibull reliability, and SMED.',
  },
  '/solver/om/six-sigma': {
    label: 'SIX SIGMA & DOE',
    tip: 'Run 1/2-sample t-tests, One-Way ANOVA, crossed Gage R&R, and 2²/2³ full factorial DOE.',
  },
};

const TAB_CONTENT = {
  quickstart: {
    cards: [
      {
        title: '4 CORE HUBS',
        text: 'Jump between SOLVER (20 engines), DAILY CHALLENGE (14 tracks), HISTORY (logs & calendars), and VISUALS (20 diagrams) from Home.',
      },
      {
        title: 'UNIFIED COURSE CHIPS',
        text: 'Filter any hub using ALL | OR I | OR II | OM chips. Your last selected course stays synced across menus.',
      },
      {
        title: 'FORMULA SPOTLIGHT',
        text: 'The equation beneath the version stays steady while you work and rotates to a new formula whenever you return to Home.',
      },
      {
        title: 'THEME & SHORTCUTS',
        text: 'Switch Dark Retro and Light Terminal in Settings. Press ? anytime for this guide, or Esc to close modals.',
      },
    ],
    jumps: [
      { label: 'OPEN SOLVERS →', route: '/solver' },
      { label: 'OPEN VISUALS →', route: '/visuals' },
    ],
  },
  solvers: {
    cards: [
      {
        title: 'FRACTIONS & DECIMALS',
        text: 'Enter exact rationals like 3/4 or decimals like 0.75. Inputs stay preserved if you open this Quick Guide.',
      },
      {
        title: 'PRESETS & RANDOMIZE',
        text: 'Use Load Example to inspect a complete worked model or Randomize to generate fresh practice problems.',
      },
      {
        title: 'STANDARDIZED OUTPUT',
        text: 'Every solver follows Given → Solution Steps → Final Answer so you can verify tableaus and formulas step by step.',
      },
      {
        title: 'NUMBER DISPLAY & REINPUT',
        text: 'Toggle Exact Fractions vs. Rounded Decimals in Settings. Sensitivity Analysis also provides a direct Reinput workbench.',
      },
    ],
    jumps: [{ label: 'OPEN SOLVER HUB →', route: '/solver' }],
  },
  visuals: {
    cards: [
      {
        title: 'MULTI-MODE MODULES',
        text: 'Switch modes inside each tool—like AHP PAIRWISE, I–MR / U-CHART, OEE WATERFALL, and SMED / 5S—right from the editor bar.',
      },
      {
        title: 'EXPLICIT SAVE',
        text: 'Click SAVE to snapshot your diagram configuration and parameters into Visuals History for later reloading.',
      },
      {
        title: 'SVG / PNG / JSON EXPORT',
        text: 'Export theme-resolved vector SVGs, crisp 2× PNG images, or portable JSON configs directly from the canvas toolbar.',
      },
      {
        title: 'JSON RE-IMPORT',
        text: 'Use IMPORT JSON to restore saved Visuals configs or load compatible Solver JSON exports into supported diagrams.',
      },
    ],
    jumps: [{ label: 'OPEN VISUALS HUB →', route: '/visuals' }],
  },
  challenges: {
    cards: [
      {
        title: '14 DAILY TRACKS',
        text: 'Solve deterministically seeded daily problems across 4 OR I, 4 OR II, and 6 OM tracks—new problems go live at local midnight.',
      },
      {
        title: 'TODAY INTEGRITY LOCKOUT',
        text: 'Active today’s challenges are locked out from direct solver execution so daily answers stay fair and unassisted.',
      },
      {
        title: 'ARCHIVE PRACTICE MODE',
        text: 'Pick any past date from August 2026 onward to practice old challenges and launch them directly in their matching solver.',
      },
      {
        title: 'STREAKS & RESET NUDGES',
        text: 'Solving 1 active daily track keeps your overall streak alive. Per-track badges and near-reset bell alerts track your momentum.',
      },
    ],
    jumps: [{ label: 'OPEN DAILY CHALLENGE →', route: '/challenge' }],
  },
  history: {
    cards: [
      {
        title: 'ONE-CLICK RELOAD',
        text: 'Reopen any saved solve or visual snapshot directly inside its editor with all inputs, modes, and parameters restored.',
      },
      {
        title: 'COURSE-SCOPED ACTIONS',
        text: 'Filter Solver and Visuals History by OR I, OR II, or OM—JSON exports and Clear actions apply strictly to your selected course.',
      },
      {
        title: 'GUEST VS. CLOUD SYNC',
        text: 'Guest records stay in browser localStorage. Sign in with Google under Settings → Account to sync across devices via Firestore.',
      },
      {
        title: 'ALERTS & REMINDERS',
        text: 'Mute or enable client-side In-App Notifications anytime, or opt in to near-reset Email Reminders with 1-click unsubscribe.',
      },
    ],
    jumps: [
      { label: 'OPEN HISTORY →', route: '/history' },
      { label: 'OPEN SETTINGS →', route: '/settings' },
    ],
  },
};

function resolveDefaultTab(pathname) {
  if (pathname.startsWith('/solver')) return 'solvers';
  if (pathname.startsWith('/visuals') || pathname.startsWith('/visual')) return 'visuals';
  if (pathname.startsWith('/challenge') || pathname.startsWith('/daily')) return 'challenges';
  return 'quickstart';
}

function resolveCurrentViewContext(pathname) {
  if (SOLVER_CONTEXT_MAP[pathname]) {
    return SOLVER_CONTEXT_MAP[pathname];
  }
  const visualMatch = pathname.match(/^\/visuals?\/([^/]+)$/);
  if (visualMatch) {
    const slug = visualMatch[1];
    const meta = VISUAL_MODULE_META[slug];
    if (meta?.title) {
      return {
        label: meta.title,
        tip: 'Adjust parameters live, export SVG/PNG/JSON, or click SAVE to store a snapshot in Visuals History.',
      };
    }
  }
  return null;
}

function isEditableElement(el) {
  if (!el || typeof el !== 'object') return false;
  const tag = (el.tagName || '').toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (el.isContentEditable) return true;
  return false;
}

const TutorialButton = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState(() => resolveDefaultTab(location.pathname));
  const triggerRef = useRef(null);
  const closeBtnRef = useRef(null);
  const tabRefs = useRef({});
  const wasOpenRef = useRef(false);

  const openModal = useCallback(() => {
    setActiveTab(resolveDefaultTab(location.pathname));
    setOpen(true);
  }, [location.pathname]);

  const closeModal = useCallback(() => {
    setOpen(false);
  }, []);

  // Listen for custom event dispatched by NotificationBell's v4.7.0 What's New card
  useEffect(() => {
    const handleOpenEvent = () => openModal();
    window.addEventListener('od:open-tutorial', handleOpenEvent);
    return () => window.removeEventListener('od:open-tutorial', handleOpenEvent);
  }, [openModal]);

  // Global keyboard shortcuts: ? to toggle (outside form fields), Escape to close
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && open) {
        e.preventDefault();
        closeModal();
        return;
      }
      if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (isEditableElement(e.target) || isEditableElement(document.activeElement)) {
          return;
        }
        e.preventDefault();
        if (open) {
          closeModal();
        } else {
          openModal();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, openModal, closeModal]);

  // Body scroll lock + focus management
  useEffect(() => {
    if (open) {
      wasOpenRef.current = true;
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      const timer = setTimeout(() => {
        closeBtnRef.current?.focus();
      }, 0);
      return () => {
        clearTimeout(timer);
        document.body.style.overflow = prevOverflow;
      };
    }
    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      triggerRef.current?.focus();
    }
    return undefined;
  }, [open]);

  const handleTabKeyDown = (e, idx) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const delta = e.key === 'ArrowRight' ? 1 : -1;
    const nextIdx = (idx + delta + TABS.length) % TABS.length;
    const nextTab = TABS[nextIdx];
    setActiveTab(nextTab.id);
    tabRefs.current[nextTab.id]?.focus();
  };

  const handleJump = (route) => {
    closeModal();
    navigate(route);
  };

  const currentContext = resolveCurrentViewContext(location.pathname);
  const tabData = TAB_CONTENT[activeTab] || TAB_CONTENT.quickstart;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => (open ? closeModal() : openModal())}
        className={`top-help-btn ${open ? 'is-open' : ''}`}
        title="Quick Guide (?)"
        aria-label="Open Quick Guide"
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="top-help-svg"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9.5" />
          <path d="M9.4 9.2a2.7 2.7 0 0 1 5.2.9c0 1.8-2.6 2.3-2.6 4.1" />
          <circle cx="12" cy="17.2" r="0.6" fill="currentColor" stroke="none" />
        </svg>
      </button>

      {open &&
        createPortal(
          <div
            className="tutorial-backdrop"
            onClick={(e) => {
              if (e.target === e.currentTarget) closeModal();
            }}
          >
            <div
              className="retro-window tutorial-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="tutorial-modal-title"
            >
              <div className="retro-window-header tutorial-modal-header">
                <div className="window-dots" aria-hidden="true">
                  <span className="window-dot" />
                  <span className="window-dot" />
                  <span className="window-dot" />
                </div>
                <div id="tutorial-modal-title" className="window-title">
                  QUICK GUIDE
                </div>
                <button
                  ref={closeBtnRef}
                  type="button"
                  onClick={closeModal}
                  className="tutorial-close-btn"
                  aria-label="Close Quick Guide"
                  title="Close (Esc)"
                >
                  ×
                </button>
              </div>

              <div className="tutorial-tabs" role="tablist" aria-label="Quick Guide Sections">
                {TABS.map((tab, idx) => {
                  const selected = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      ref={(el) => {
                        tabRefs.current[tab.id] = el;
                      }}
                      type="button"
                      role="tab"
                      id={`tutorial-tab-${tab.id}`}
                      aria-selected={selected}
                      aria-controls={`tutorial-panel-${tab.id}`}
                      tabIndex={selected ? 0 : -1}
                      onClick={() => setActiveTab(tab.id)}
                      onKeyDown={(e) => handleTabKeyDown(e, idx)}
                      className={`tutorial-tab ${selected ? 'is-active' : ''}`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div
                className="tutorial-modal-body"
                role="tabpanel"
                id={`tutorial-panel-${activeTab}`}
                aria-labelledby={`tutorial-tab-${activeTab}`}
              >
                {currentContext && (
                  <div className="tutorial-context-banner">
                    <span className="tutorial-context-label">CURRENT VIEW · {currentContext.label}:</span>{' '}
                    <span className="tutorial-context-tip">{currentContext.tip}</span>
                  </div>
                )}

                <div className="tutorial-card-list">
                  {tabData.cards.map((card) => (
                    <div key={card.title} className="tutorial-card">
                      <div className="tutorial-card-title">{card.title}</div>
                      <div className="tutorial-card-text">{card.text}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="tutorial-footer">
                <div className="tutorial-footer-jumps">
                  {tabData.jumps.map((jump) => {
                    const isHere = location.pathname === jump.route;
                    if (isHere) {
                      return (
                        <span key={jump.route} className="tutorial-here-badge">
                          YOU ARE HERE
                        </span>
                      );
                    }
                    return (
                      <button
                        key={jump.route}
                        type="button"
                        onClick={() => handleJump(jump.route)}
                        className="tutorial-jump-btn"
                      >
                        {jump.label}
                      </button>
                    );
                  })}
                </div>

                <div className="tutorial-footer-right">
                  <span className="tutorial-shortcut-hint">
                    PRESS <kbd className="tutorial-kbd">?</kbd> TOGGLE ·{' '}
                    <kbd className="tutorial-kbd">ESC</kbd> CLOSE
                  </span>
                  <button type="button" onClick={closeModal} className="tutorial-gotit-btn">
                    GOT IT
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

export default TutorialButton;
