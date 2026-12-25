import React, { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { slugToTrack, trackToSlug, buildChallengePath } from '../services/challengeRoutes';
import Window from '../components/layout/Window';
import Navbar from '../components/layout/Navbar';
import CourseFilterBar, { useCourseFilter } from '../components/common/CourseFilterBar';
import HubSearchBar, {
  HubSearchEmptyState,
  HUB_COURSE_LABELS,
  matchesHubQuery,
  scoreHubQuery,
} from '../components/common/HubSearchBar';
import DailyModelDisplay from '../components/challenge/DailyModelDisplay';
import OR2ChallengeDisplay from '../components/challenge/OR2ChallengeDisplay';
import OMChallengeDisplay from '../components/challenge/OMChallengeDisplay';
import SubmissionForm from '../components/challenge/SubmissionForm';
import CountdownTimer from '../components/challenge/CountdownTimer';
import StreakBanner from '../components/challenge/StreakBanner';
import ChallengeStatsView from '../components/challenge/ChallengeStatsView';
import ChallengeLeaderboardView from '../components/challenge/ChallengeLeaderboardView';
import { DPIcon, QTIcon, ICIcon, NLPIcon, STIcon, FLIcon, LYIcon, ForecastingIcon, CostBenefitIcon, LeanQualityIcon } from '../components/common/RetroIcons';
import MathText from '../components/common/MathText';
import { formatVariable } from '../services/mathFormatting';
import { useChallengeStreaks } from '../hooks/useChallengeStreaks';
import { useAuth } from '../context/AuthContext';

import iconDailyLP from '../assets/icons/icon-lp.svg';
import iconDailyIP from '../assets/icons/icon-ip.svg';
import iconDailySA from '../assets/icons/icon-sa.svg';
import iconDailySP from '../assets/icons/icon-sp.svg';

import {
  getDailyLPModel,
  getDailyIPModel,
  getDailySAModel,
  getDailySPModel,
  getChallengeModelForDate,
  getDayKey,
  clampChallengeDateKey,
  isCurrentDailyDate,
  isPastDailyDate,
  formatDateKeyLabel,
} from '../services/dailyChallengesService';
import { solveBigM } from '../services/bigMEngine';
import { solveCuttingPlane } from '../services/cuttingPlaneEngine';
import { markChallengeAsSolved } from '../services/api';
import { toFraction } from '../services/fractionUtils';
import { FractionValue } from '../components/solver/SimplexTableau';
import { useNumberFormat } from '../context/NumberFormatContext';
import { formatNumericValue, formatEmbeddedFractions } from '../services/numberFormatService';

const REMINDER_NUDGE_DISMISSED_KEY = 'op_reminder_nudge_dismissed';

const CHALLENGE_TRACKS = [
  // OR I (4)
  {
    track: 'LP',
    course: 'OR1',
    title: 'DAILY LINEAR PROGRAMMING',
    iconSrc: iconDailyLP,
    altText: 'Daily Linear Programming Challenge',
    keywords: ['LP', 'Linear Programming', 'Simplex', 'Big M', 'Duality'],
  },
  {
    track: 'IP',
    course: 'OR1',
    title: 'DAILY INTEGER PROGRAMMING',
    iconSrc: iconDailyIP,
    altText: 'Daily Integer Programming Challenge',
    keywords: ['IP', 'Integer Programming', 'Cutting Plane', 'Branch & Bound'],
  },
  {
    track: 'SA',
    course: 'OR1',
    title: 'DAILY SENSITIVITY ANALYSIS',
    iconSrc: iconDailySA,
    altText: 'Daily Sensitivity Analysis Challenge',
    keywords: ['SA', 'Sensitivity Analysis', 'Shadow Price', 'Allowable Range'],
  },
  {
    track: 'SP',
    course: 'OR1',
    title: 'DAILY SPECIAL MODELS',
    iconSrc: iconDailySP,
    altText: 'Daily Special Models Challenge',
    keywords: ['SP', 'Special Models', 'Transportation', 'Assignment', 'Shortest Route', 'Dijkstra', 'Network Flow', 'PERT', 'CPM'],
  },
  // OR II (4)
  {
    track: 'OR2_DP',
    course: 'OR2',
    title: 'DAILY DYNAMIC & GOAL',
    Icon: DPIcon,
    altText: 'Daily Dynamic & Goal Programming Challenge',
    keywords: ['DP', 'Dynamic Programming', 'Goal Programming', 'GP', 'Knapsack'],
  },
  {
    track: 'OR2_ST',
    course: 'OR2',
    title: 'DAILY QUEUEING & MARKOV',
    Icon: QTIcon,
    altText: 'Daily Queueing & Markov Chains Challenge',
    keywords: ['Queueing', 'Queuing', 'Markov', 'Stochastic', 'M/M/1', 'M/M/s', 'Steady State'],
  },
  {
    track: 'OR2_DG',
    course: 'OR2',
    title: 'DAILY INVENTORY, DECISION & GAME',
    Icon: ICIcon,
    altText: 'Daily Inventory, Decision & Game Theory Challenge',
    keywords: ['Inventory', 'EOQ', 'Decision Theory', 'EMV', 'Game Theory', 'Nash', 'Saddle Point'],
  },
  {
    track: 'OR2_NL',
    course: 'OR2',
    title: 'DAILY NONLINEAR PROGRAMMING',
    Icon: NLPIcon,
    altText: 'Daily Nonlinear & Parabolic Programming Challenge',
    keywords: ['NLP', 'Nonlinear Programming', 'Parabolic', 'Quadratic', 'KKT'],
  },
  // OM (6)
  {
    track: 'OM_ST',
    course: 'OM',
    title: 'DAILY SCHEDULING THEORY',
    Icon: STIcon,
    altText: 'Daily Scheduling Theory Challenge',
    keywords: ['Scheduling', 'SPT', 'EDD', 'WSPT', 'Johnson', 'Moore-Hodgson', 'LPT'],
  },
  {
    track: 'OM_FL',
    course: 'OM',
    title: 'DAILY FACILITY LOCATION',
    Icon: FLIcon,
    altText: 'Daily Facility Location Challenge',
    keywords: ['Facility Location', 'Center of Gravity', 'Load-Distance', 'Factor Rating'],
  },
  {
    track: 'OM_LY',
    course: 'OM',
    title: 'DAILY FACILITY LAYOUT',
    Icon: LYIcon,
    altText: 'Daily Facility Layout & Line Balancing Challenge',
    keywords: ['Facility Layout', 'Line Balancing', 'ALDEP', 'Cycle Time', 'Workstation'],
  },
  {
    track: 'OM_FC',
    course: 'OM',
    title: 'DAILY FORECASTING & PLANNING',
    Icon: ForecastingIcon,
    altText: 'Daily Forecasting & Aggregate Planning Challenge',
    keywords: ['Forecasting', 'Aggregate Planning', 'Moving Average', 'Exponential Smoothing', 'MAPE'],
  },
  {
    track: 'OM_CB',
    course: 'OM',
    title: 'DAILY COST–BENEFIT ANALYSIS',
    Icon: CostBenefitIcon,
    altText: 'Daily Cost–Benefit Analysis Challenge',
    keywords: ['Cost-Benefit', 'CBA', 'BCR', 'NPV', 'IRR', 'Payback'],
  },
  {
    track: 'OM_LQ',
    course: 'OM',
    title: 'DAILY LEAN & QUALITY',
    Icon: LeanQualityIcon,
    altText: 'Daily Lean, Total Productive Maintenance & Quality Challenge',
    keywords: ['Lean', 'TPM', 'Maintenance', 'Quality', 'SPC', 'Cp', 'Cpk', 'OEE', 'SMED', 'Weibull'],
  },
];

const CHALLENGE_FILTER_OPTIONS = [
  { id: 'ALL', label: 'ALL (14)' },
  { id: 'OR1', label: 'OR I (4)' },
  { id: 'OR2', label: 'OR II (4)' },
  { id: 'OM', label: 'OM (6)' },
];

const DailyChallengePage = ({ initialTab = 'hub' }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { track: trackParam } = useParams();
  const [searchParams] = useSearchParams();
  const { formatConfig } = useNumberFormat();
  const { user, reminderPrefs } = useAuth();
  const streaks = useChallengeStreaks();
  const selectedChallenge = trackParam ? slugToTrack(trackParam) : null;
  const [activeCourse, setActiveCourse] = useCourseFilter({ includeAll: true });
  const activeTab = initialTab || 'hub';
  const todayKey = getDayKey();
  const activeDateKey = clampChallengeDateKey(
    selectedChallenge && searchParams.get('date') ? searchParams.get('date') : todayKey
  );
  const [feedback, setFeedback] = useState(null);
  const [userSingleAnswer, setUserSingleAnswer] = useState('');
  const [showReminderNudge, setShowReminderNudge] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const setActiveTab = (tab) => {
    navigate(tab === 'stats' ? '/challenge/stats' : tab === 'leaderboard' ? '/challenge/leaderboard' : '/challenge');
  };

  const { visibleTracks, resultSummary } = useMemo(() => {
    const courseScoped =
      activeCourse === 'ALL'
        ? CHALLENGE_TRACKS
        : CHALLENGE_TRACKS.filter((item) => item.course === activeCourse);

    if (!searchQuery.trim()) {
      return { visibleTracks: courseScoped, resultSummary: '' };
    }

    const scopedMatches = courseScoped
      .filter((item) => matchesHubQuery(item, searchQuery))
      .sort((a, b) => scoreHubQuery(b, searchQuery) - scoreHubQuery(a, searchQuery));
    if (scopedMatches.length === 0 && activeCourse !== 'ALL') {
      const allMatches = CHALLENGE_TRACKS.filter((item) => matchesHubQuery(item, searchQuery)).sort(
        (a, b) => scoreHubQuery(b, searchQuery) - scoreHubQuery(a, searchQuery)
      );
      if (allMatches.length > 0) {
        return {
          visibleTracks: allMatches,
          resultSummary: `0 in ${HUB_COURSE_LABELS[activeCourse]} · Showing ${allMatches.length} match${allMatches.length === 1 ? '' : 'es'} across ALL courses`,
        };
      }
    }

    return {
      visibleTracks: scopedMatches,
      resultSummary:
        scopedMatches.length > 0
          ? `${scopedMatches.length} match${scopedMatches.length === 1 ? '' : 'es'}`
          : '',
    };
  }, [activeCourse, searchQuery]);

  const getTrackBadge = (trackKey) => {
    const tStreak = streaks?.byTrack?.[trackKey];
    if (!tStreak) return null;
    if (tStreak.solvedToday && tStreak.currentStreak > 0) {
      return { label: `✓ ${tStreak.currentStreak}D`, tone: 'done' };
    }
    if (tStreak.solvedToday) {
      return { label: '✓ TODAY', tone: 'done' };
    }
    if (tStreak.currentStreak > 0) {
      return { label: `⚠ ${tStreak.currentStreak}D`, tone: 'at-risk' };
    }
    return null;
  };

  // Legacy location.state support -> redirect to clean URL form
  useEffect(() => {
    const st = location.state;
    if (st?.track && trackToSlug(st.track)) {
      navigate(buildChallengePath(String(st.track).toUpperCase(), st.dateKey ? clampChallengeDateKey(st.dateKey) : null, getDayKey()), { replace: true });
    } else if (st?.tab === 'stats' || st?.tab === 'leaderboard') {
      navigate(`/challenge/${st.tab}`, { replace: true });
    }
  }, [location.state, navigate]);

  // Unknown :track slug -> back to /challenge
  useEffect(() => {
    if (trackParam && !selectedChallenge) {
      navigate('/challenge', { replace: true });
    }
  }, [trackParam, selectedChallenge, navigate]);

  // Reset answer state whenever the track or date changes
  useEffect(() => {
    setFeedback(null);
    setUserSingleAnswer('');
  }, [selectedChallenge, activeDateKey]);

  const isCurrentActiveDay = isCurrentDailyDate(activeDateKey);
  const isArchivedDay = isPastDailyDate(activeDateKey);

  const handleSelectTrackFromHub = (track) => {
    navigate(buildChallengePath(track, null, todayKey));
  };

  const handleBackToTrackHub = () => {
    navigate('/challenge');
  };

  const getActiveModel = () => {
    if (!selectedChallenge) return null;
    const up = String(selectedChallenge).toUpperCase();
    if (up.startsWith('OR2_') || up.startsWith('OM_')) {
      return getChallengeModelForDate(selectedChallenge, activeDateKey);
    }
    switch (selectedChallenge) {
      case 'LP':
        return getDailyLPModel(activeDateKey);
      case 'IP':
        return getDailyIPModel(activeDateKey);
      case 'SA':
        return getDailySAModel(activeDateKey);
      case 'SP':
        return getDailySPModel(activeDateKey);
      default:
        return null;
    }
  };

  const activeModel = getActiveModel();

  // Mark in local storage & cloud
  const recordSolve = (track, modelSnap) => {
    try {
      markChallengeAsSolved(track, activeDateKey, modelSnap, { isLiveSolve: isCurrentActiveDay });
      if (isCurrentActiveDay && user && !reminderPrefs?.emailRemindersEnabled) {
        try {
          if (!localStorage.getItem(REMINDER_NUDGE_DISMISSED_KEY)) {
            setShowReminderNudge(true);
          }
        } catch {
          // ignore storage access issues
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Verification for LP / IP
  const verifyStandardChallenge = (submission) => {
    try {
      if (
        !submission ||
        String(submission.z ?? '').trim() === '' ||
        !Array.isArray(submission.vars) ||
        submission.vars.some((v) => String(v ?? '').trim() === '')
      ) {
        return { success: false, message: 'Please provide valid numerical values or fractions for Z and all variables.' };
      }

      const solver = selectedChallenge === 'IP' ? solveCuttingPlane : solveBigM;
      const solution = solver({
        isMax: activeModel.isMax,
        objective: activeModel.rawObjective,
        constraints: activeModel.constraints,
      });

      if (solution.error || !solution.variables || solution.optimalZ === undefined) {
        return {
          success: false,
          message: solution.error || 'Challenge evaluation encountered an internal error. Please try again.',
        };
      }

      const VALID_NUM_OR_FRAC_RE = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+|\d+\s*\/\s*[1-9]\d*)$/;
      const isValidNumericInput = (val) => VALID_NUM_OR_FRAC_RE.test(String(val ?? '').trim());

      if (!isValidNumericInput(submission.z) || !submission.vars.every(isValidNumericInput)) {
        return {
          success: false,
          message: 'Invalid numeric input detected. Please enter valid numbers or fractions (e.g. 12, -3.5, or 3/4).',
        };
      }

      const targetZ = toFraction(solution.optimalZ).toNumber();
      const userZ = toFraction(submission.z).toNumber();
      if (!Number.isFinite(userZ)) {
        return {
          success: false,
          message: 'Invalid objective value Z entered. Please enter a valid number or fraction (e.g. 12 or 3/4).',
        };
      }

      const matchesZ = Math.abs(userZ - targetZ) < 0.005;
      const matchesVariables = submission.vars.every((value, index) => {
        const targetVarVal = toFraction(solution.variables[`X${index + 1}`] ?? 0).toNumber();
        const userVarVal = toFraction(value).toNumber();
        return Number.isFinite(userVarVal) && Math.abs(userVarVal - targetVarVal) < 0.005;
      });

      if (!matchesZ || !matchesVariables) {
        return { success: false, message: 'INCORRECT. CHECK YOUR OBJECTIVE VALUE AND VARIABLE VALUES.' };
      }

      recordSolve(selectedChallenge, { ...activeModel, solverType: selectedChallenge });
      return { success: true, message: 'CORRECT — CHALLENGE COMPLETED AND RECORDED.' };
    } catch (err) {
      console.error(err);
      return {
        success: false,
        message: 'Error verifying solution. Please ensure all values are valid numbers or fractions.',
      };
    }
  };

  // Verification for SA / SP single-value questions
  const handleSingleSubmit = (e) => {
    e.preventDefault();
    if (!activeModel) {
      setFeedback({ success: false, message: 'No active challenge model loaded.' });
      return;
    }

    const VALID_NUM_OR_FRAC_RE = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+|\d+\s*\/\s*[1-9]\d*)$/;
    if (!VALID_NUM_OR_FRAC_RE.test(userSingleAnswer.trim())) {
      setFeedback({ success: false, message: 'Please enter a valid numeric value or fraction (e.g. 12, -3.5, or 3/4).' });
      return;
    }

    try {
      const parsed = toFraction(userSingleAnswer).toNumber();
      if (!Number.isFinite(parsed)) {
        setFeedback({ success: false, message: 'Please enter a valid number or fraction (e.g. 12 or 3/4).' });
        return;
      }

      const targetVal = toFraction(activeModel.correctValue).toNumber();
      const diff = Math.abs(parsed - targetVal);
      if (diff < 0.01) {
        recordSolve(selectedChallenge, activeModel);
        const formattedAnswer = formatNumericValue(activeModel.correctValue, formatConfig);
        const formattedExplanation = activeModel.explanation
          ? formatEmbeddedFractions(activeModel.explanation, formatConfig)
          : '';
        setFeedback({
          success: true,
          message: `CORRECT! Answer is ${formattedAnswer}.${formattedExplanation ? ` ${formattedExplanation}` : ''}`,
        });
      } else {
        setFeedback({
          success: false,
          message: 'INCORRECT. Review the tableau / matrix and recalculate.',
        });
      }
    } catch (err) {
      console.error(err);
      setFeedback({ success: false, message: 'Error evaluating challenge submission.' });
    }
  };

  if (!selectedChallenge) {
    return (
      <div className="visual-hub-wrapper">
        <Navbar backTo="/" label="RETURN TO MAIN SYSTEM" />

        <StreakBanner
          streaks={streaks}
          variant="full"
          onOpenStats={() => setActiveTab('stats')}
        />

        <div className="challenge-mode-tabs" role="tablist" aria-label="Daily challenge views">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'hub'}
            onClick={() => setActiveTab('hub')}
            className={`challenge-mode-tab-btn ${activeTab === 'hub' ? 'is-active' : ''}`}
          >
            CHALLENGES (14)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'stats'}
            onClick={() => setActiveTab('stats')}
            className={`challenge-mode-tab-btn ${activeTab === 'stats' ? 'is-active' : ''}`}
          >
            MY STATS
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'leaderboard'}
            onClick={() => setActiveTab('leaderboard')}
            className={`challenge-mode-tab-btn ${activeTab === 'leaderboard' ? 'is-active' : ''}`}
          >
            LEADERBOARD
          </button>
        </div>

        {activeTab === 'stats' ? (
          <ChallengeStatsView
            onSelectTrack={handleSelectTrackFromHub}
            onOpenLeaderboard={() => setActiveTab('leaderboard')}
          />
        ) : activeTab === 'leaderboard' ? (
          <ChallengeLeaderboardView />
        ) : (
          <>
            <CourseFilterBar
              value={activeCourse}
              onChange={setActiveCourse}
              options={CHALLENGE_FILTER_OPTIONS}
              ariaLabel="Daily challenge course categories"
            />

            <HubSearchBar
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Search daily challenges (e.g. LP, Dijkstra, EOQ, Forecasting, SPC)..."
              ariaLabel="Search daily challenges"
              resultSummary={resultSummary}
            />

            {visibleTracks.length > 0 ? (
              <div className="visual-hub-grid">
                {visibleTracks.map(({ track, title, iconSrc, Icon, altText }) => (
                  <Window
                    key={track}
                    title={title}
                    iconSrc={iconSrc}
                    svgIcon={Icon ? <Icon /> : undefined}
                    badge={getTrackBadge(track)}
                    onClick={() => handleSelectTrackFromHub(track)}
                    altText={altText}
                  />
                ))}
              </div>
            ) : (
              <HubSearchEmptyState
                entityLabel="CHALLENGES"
                query={searchQuery}
                onClear={() => setSearchQuery('')}
              />
            )}
          </>
        )}
      </div>
    );
  }

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <Navbar
        backTo={handleBackToTrackHub}
        label="RETURN TO CHALLENGE SELECTION"
      />

      {/* Active or Archived Challenge View */}
      <div style={{ width: '100%', maxWidth: '1280px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          {/* Context-Aware Date Banner */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'center',
              alignItems: 'center',
              gap: '20px',
              marginBottom: '20px',
              textAlign: 'center',
            }}
          >
            {isCurrentActiveDay ? (
              <>
                <div
                  style={{
                    fontSize: '1.05rem',
                    fontWeight: 800,
                    letterSpacing: '0.18em',
                    color: 'var(--text-main)',
                    textShadow: 'var(--glow-shadow)',
                  }}
                >
                  TODAY&apos;S DATE: {formatDateKeyLabel(activeDateKey)}
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    fontSize: '0.9rem',
                    color: 'var(--text-dim)',
                    letterSpacing: '0.12em',
                    fontWeight: 600,
                  }}
                >
                  <span>NEXT ROTATION IN:</span>
                  <CountdownTimer />
                </div>
                <StreakBanner streaks={streaks} variant="compact" showReminderShortcut={false} />
              </>
            ) : (
              <>
                <div
                  style={{
                    fontSize: '1.05rem',
                    fontWeight: 800,
                    letterSpacing: '0.18em',
                    color: 'var(--text-main)',
                    textShadow: 'var(--glow-shadow)',
                  }}
                >
                  ARCHIVED CHALLENGE: {formatDateKeyLabel(activeDateKey)}
                </div>
                {isArchivedDay && (
                  <span
                    style={{
                      fontSize: '0.78rem',
                      fontWeight: 800,
                      letterSpacing: '0.12em',
                      padding: '4px 10px',
                      borderRadius: '4px',
                      backgroundColor: 'var(--badge-bg)',
                      border: '1px solid var(--badge-border)',
                      color: 'var(--badge-text)',
                    }}
                  >
                    ARCHIVE PRACTICE MODE (NOT COUNTED IN STREAK)
                  </span>
                )}
              </>
            )}
          </div>

          <div className="retro-window">
            <div className="retro-window-header">
              <div className="window-title"><MathText text={activeModel?.title} /></div>
            </div>

            <div
              className="retro-window-body"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))',
                gap: 'clamp(20px, 3vw, 48px)',
                padding: 'clamp(16px, 3vw, 40px)',
                alignItems: 'center',
                alignContent: 'center',
                minHeight: '100%',
              }}
            >
              {/* Left Column: Problem Display */}
              {String(selectedChallenge).startsWith('OM_') ? (
                <OMChallengeDisplay model={activeModel} />
              ) : String(selectedChallenge).startsWith('OR2_') ? (
                <OR2ChallengeDisplay model={activeModel} />
              ) : selectedChallenge === 'LP' || selectedChallenge === 'IP' ? (
                <DailyModelDisplay model={activeModel} />
              ) : selectedChallenge === 'SA' ? (
                <div className="space-y-5 font-mono" style={{ color: 'var(--text-main)' }}>
                  <div className="text-sm sm:text-base uppercase tracking-widest font-bold opacity-90">
                    <MathText text={formatEmbeddedFractions(activeModel.prompt, formatConfig)} />
                  </div>

                  {/* Canonical Simplex Tableau */}
                  <div className="overflow-x-auto">
                    <table className="retro-matrix-table">
                      <thead>
                        <tr>
                          <th className="min-w-[55px] dim-header">I2</th>
                          <th className="min-w-[60px]">BV</th>
                          <th className="min-w-[50px]">Z</th>
                          <th className="min-w-[55px]">X<sub>1</sub></th>
                          <th className="min-w-[55px]">X<sub>2</sub></th>
                          <th className="min-w-[55px]">S<sub>1</sub></th>
                          <th className="min-w-[55px]">S<sub>2</sub></th>
                          <th className="min-w-[70px]">RHS</th>
                          <th className="min-w-[60px]">R</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeModel.tableau.rows.map((row, r) => (
                          <tr key={r}>
                            <td className="font-bold dim-header">{`R${r + 1}`}</td>
                            <td className="font-bold">
                              {formatVariable(row.bv)}
                            </td>
                            <td><FractionValue value={row.z} /></td>
                            <td><FractionValue value={row.x1} /></td>
                            <td><FractionValue value={row.x2} /></td>
                            <td><FractionValue value={row.s1} /></td>
                            <td><FractionValue value={row.s2} /></td>
                            <td className="font-bold dim-header">
                              <FractionValue value={row.rhs} />
                            </td>
                            <td>-</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="text-xs sm:text-sm opacity-75 pt-2">
                    * Table denotes optimal canonical simplex tableau. Structural non-negativity enforced.
                  </div>
                </div>
              ) : (
                /* Daily SP View */
                <div className="space-y-5 font-mono" style={{ color: 'var(--text-main)' }}>
                  <div className="text-sm sm:text-base uppercase tracking-widest font-bold opacity-90">
                    <MathText text={formatEmbeddedFractions(activeModel.prompt, formatConfig)} />
                  </div>

                  {/* Transportation Matrix Display */}
                  {activeModel.tableType === 'TRANSPORTATION' && (
                    <div className="overflow-x-auto">
                      <table className="retro-matrix-table">
                        <thead>
                          <tr>
                            <th>FROM / TO</th>
                            {activeModel.dests.map((d, i) => (
                              <th key={i}>{d}</th>
                            ))}
                            <th>SUPPLY</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activeModel.sources.map((s, r) => (
                            <tr key={r}>
                              <td className="font-bold dim-header">{s}</td>
                              {activeModel.costMatrix[r].map((val, c) => (
                                <td key={c}><FractionValue value={val} /></td>
                              ))}
                              <td className="font-bold">
                                <FractionValue value={activeModel.supply[r]} />
                              </td>
                            </tr>
                          ))}
                          <tr>
                            <td className="font-bold dim-header">DEMAND</td>
                            {activeModel.demand.map((dem, c) => (
                              <td key={c} className="font-bold">
                                <FractionValue value={dem} />
                              </td>
                            ))}
                            <td className="opacity-50 font-bold">Σ</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Assignment Matrix Display */}
                  {activeModel.tableType === 'ASSIGNMENT' && (
                    <div className="overflow-x-auto">
                      <table className="retro-matrix-table">
                        <thead>
                          <tr>
                            <th>FROM / TO</th>
                            {activeModel.tasks.map((t, i) => (
                              <th key={i}>{t}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {activeModel.workers.map((w, r) => (
                            <tr key={r}>
                              <td className="font-bold dim-header">{w}</td>
                              {activeModel.costMatrix[r].map((val, c) => (
                                <td key={c}><FractionValue value={val} /></td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Graph Edges Display */}
                  {(activeModel.tableType === 'EDGES' || activeModel.tableType === 'CAPACITIES') && (
                    <div className="overflow-x-auto">
                      <table className="retro-matrix-table">
                        <thead>
                          <tr>
                            <th>FROM</th>
                            <th>TO</th>
                            <th>
                              {activeModel.tableType === 'EDGES' ? 'WEIGHT / DISTANCE' : 'CAPACITY'}
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {activeModel.edges.map((e, i) => (
                            <tr key={i}>
                              <td>{e.from}</td>
                              <td>{e.to}</td>
                              <td className="font-bold">
                                <FractionValue value={e.weight ?? e.capacity} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Project Scheduling Tasks Display */}
                  {activeModel.tableType === 'TASKS' && (
                    <div className="overflow-x-auto">
                      <table className="retro-matrix-table">
                        <thead>
                          <tr>
                            <th>TASK</th>
                            <th>PREDECESSOR</th>
                            <th>a (OPT)</th>
                            <th>m (LIKELY)</th>
                            <th>b (PESS)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activeModel.tasks.map((t, i) => (
                            <tr key={i}>
                              <td className="font-bold dim-header">{t.task}</td>
                              <td>{t.predecessor}</td>
                              <td><FractionValue value={t.optTime} /></td>
                              <td><FractionValue value={t.likelyTime} /></td>
                              <td><FractionValue value={t.pessTime} /></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* Right Column: Submission Form */}
              {selectedChallenge === 'LP' || selectedChallenge === 'IP' ? (
                <SubmissionForm
                  key={`${selectedChallenge}-${activeDateKey}`}
                  numVars={activeModel.numVars}
                  onSubmitSolution={verifyStandardChallenge}
                />
              ) : (
                /* Single Input Form for SA & SP */
                <div className="flex flex-col justify-between font-mono space-y-6" style={{ color: 'var(--text-main)' }}>
                  <form onSubmit={handleSingleSubmit} className="space-y-6">
                    <div className="text-sm sm:text-base uppercase tracking-widest font-bold">
                      SUBMIT YOUR SOLUTION
                    </div>

                    <div className="flex items-center gap-5">
                      <span className="font-bold text-base sm:text-lg tracking-wider">
                        <MathText text={activeModel.inputLabel} />
                      </span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={userSingleAnswer}
                        onChange={(e) => setUserSingleAnswer(e.target.value)}
                        placeholder="enter value"
                        className="pill-input"
                        style={{ width: '160px', height: '44px', fontSize: '1.15rem', textAlign: 'center' }}
                      />
                    </div>

                    <div className="flex items-center gap-5 pt-3">
                      <button
                        type="button"
                        onClick={() => {
                          setUserSingleAnswer('');
                          setFeedback(null);
                        }}
                        className="pill-button"
                        style={{ fontSize: '0.95rem', padding: '10px 28px' }}
                      >
                        CLEAR
                      </button>
                      <button
                        type="submit"
                        className="pill-button"
                        style={{ fontSize: '0.95rem', padding: '10px 32px' }}
                      >
                        SUBMIT
                      </button>
                    </div>
                  </form>

                  {feedback && (
                    <div
                      className="mt-6 p-4 rounded text-sm border font-semibold"
                      style={
                        feedback.success
                          ? {
                              borderColor: 'var(--success-border)',
                              backgroundColor: 'var(--success-bg)',
                              color: 'var(--success-text)',
                              boxShadow: 'var(--glow-shadow)',
                            }
                          : {
                              borderColor: 'var(--error-border)',
                              backgroundColor: 'var(--error-bg)',
                              color: 'var(--error-text)',
                            }
                      }
                    >
                      <MathText text={feedback.message} />
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {showReminderNudge && user && !reminderPrefs?.emailRemindersEnabled && (
            <div className="streak-nudge-bar" role="status">
              <span className="streak-nudge-text">
                KEEP YOUR STREAK ALIVE — GET AN EMAIL REMINDER BEFORE DAILY RESET
              </span>
              <div className="streak-nudge-actions">
                <button
                  type="button"
                  className="pill-button"
                  style={{ fontSize: '0.76rem', padding: '6px 14px' }}
                  onClick={() => navigate('/settings/account')}
                >
                  ENABLE IN ACCOUNT
                </button>
                <button
                  type="button"
                  className="pill-button"
                  style={{ fontSize: '0.74rem', padding: '6px 12px', opacity: 0.78 }}
                  onClick={() => {
                    setShowReminderNudge(false);
                    try {
                      localStorage.setItem(REMINDER_NUDGE_DISMISSED_KEY, '1');
                    } catch {
                      // ignore storage access issues
                    }
                  }}
                >
                  DISMISS
                </button>
              </div>
            </div>
          )}
        </div>
    </div>
  );
};

export default DailyChallengePage;
