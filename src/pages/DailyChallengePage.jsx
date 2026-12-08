import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import Window from '../components/layout/Window';
import Navbar from '../components/layout/Navbar';
import CourseSelectionHub from '../components/layout/CourseSelectionHub';
import DailyModelDisplay from '../components/challenge/DailyModelDisplay';
import SubmissionForm from '../components/challenge/SubmissionForm';
import CountdownTimer from '../components/challenge/CountdownTimer';

import iconDailyLP from '../assets/icons/icon-lp.png';
import iconDailyIP from '../assets/icons/icon-ip.png';
import iconDailySA from '../assets/icons/icon-sa.png';
import iconDailySP from '../assets/icons/icon-sp.png';

import {
  getDailyLPModel,
  getDailyIPModel,
  getDailySAModel,
  getDailySPModel,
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

const DailyChallengePage = () => {
  const location = useLocation();
  const { formatConfig } = useNumberFormat();
  const [selectedCourse, setSelectedCourse] = useState(() => (location.state?.track ? 'OR1' : null));
  const [selectedChallenge, setSelectedChallenge] = useState(() => location.state?.track || null);
  const [activeDateKey, setActiveDateKey] = useState(() =>
    clampChallengeDateKey(location.state?.dateKey || getDayKey())
  );
  const [feedback, setFeedback] = useState(null);
  const [userSingleAnswer, setUserSingleAnswer] = useState('');

  useEffect(() => {
    if (location.state?.track) {
      setSelectedCourse('OR1');
      setSelectedChallenge(location.state.track);
      setFeedback(null);
      setUserSingleAnswer('');
    }
    if (location.state?.dateKey) {
      setActiveDateKey(clampChallengeDateKey(location.state.dateKey));
    }
  }, [location.state]);

  const isCurrentActiveDay = isCurrentDailyDate(activeDateKey);
  const isArchivedDay = isPastDailyDate(activeDateKey);

  const handleSelectTrackFromHub = (track) => {
    setActiveDateKey(getDayKey());
    setSelectedChallenge(track);
    setFeedback(null);
    setUserSingleAnswer('');
  };

  const handleBackToTrackHub = () => {
    setSelectedChallenge(null);
    setActiveDateKey(getDayKey());
    setFeedback(null);
    setUserSingleAnswer('');
  };

  const getActiveModel = () => {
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
      markChallengeAsSolved(track, activeDateKey, modelSnap);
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

    if (userSingleAnswer.trim() === '') {
      setFeedback({ success: false, message: 'Please enter a valid numeric value or fraction.' });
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

  if (!selectedCourse) {
    return (
      <CourseSelectionHub
        section="challenge"
        onSelectOR1={() => setSelectedCourse('OR1')}
        backTo="/"
        backLabel="RETURN TO MAIN SYSTEM"
      />
    );
  }

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <Navbar
        backTo={selectedChallenge ? handleBackToTrackHub : () => setSelectedCourse(null)}
        label={selectedChallenge ? 'RETURN TO CHALLENGE SELECTION' : 'RETURN TO COURSE SELECTION'}
      />

      {!selectedChallenge ? (
        /* 4-Card Daily Challenge Selection */
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div className="daily-challenge-grid px-4">
            <Window
              title="DAILY LP"
              iconSrc={iconDailyLP}
              onClick={() => handleSelectTrackFromHub('LP')}
              altText="Daily LP Challenge"
            />

            <Window
              title="DAILY IP"
              iconSrc={iconDailyIP}
              onClick={() => handleSelectTrackFromHub('IP')}
              altText="Daily IP Challenge"
            />

            <Window
              title="DAILY SA"
              iconSrc={iconDailySA}
              onClick={() => handleSelectTrackFromHub('SA')}
              altText="Daily SA Challenge"
            />

            <Window
              title="DAILY SP"
              iconSrc={iconDailySP}
              onClick={() => handleSelectTrackFromHub('SP')}
              altText="Daily SP Challenge"
            />
          </div>
        </div>
      ) : (
        /* Active or Archived Challenge View */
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
                    ARCHIVE PRACTICE MODE
                  </span>
                )}
              </>
            )}
          </div>

          <div className="retro-window">
            <div className="retro-window-header">
              <div className="window-title">{activeModel?.title}</div>
            </div>

            <div
              className="retro-window-body"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
                gap: 'clamp(28px, 4vw, 56px)',
                padding: 'clamp(28px, 3.5vw, 44px)',
                alignItems: 'center',
                alignContent: 'center',
                minHeight: '100%',
              }}
            >
              {/* Left Column: Problem Display */}
              {selectedChallenge === 'LP' || selectedChallenge === 'IP' ? (
                <DailyModelDisplay model={activeModel} />
              ) : selectedChallenge === 'SA' ? (
                <div className="space-y-5 font-mono" style={{ color: 'var(--text-main)' }}>
                  <div className="text-sm sm:text-base uppercase tracking-widest font-bold opacity-90">
                    {formatEmbeddedFractions(activeModel.prompt, formatConfig)}
                  </div>

                  {/* Canonical Simplex Tableau */}
                  <div className="overflow-x-auto">
                    <table className="retro-matrix-table">
                      <thead>
                        <tr>
                          <th className="min-w-[55px] dim-header">I2</th>
                          <th className="min-w-[60px]">BV</th>
                          <th className="min-w-[50px]">Z</th>
                          <th className="min-w-[55px]">X1</th>
                          <th className="min-w-[55px]">X2</th>
                          <th className="min-w-[55px]">S1</th>
                          <th className="min-w-[55px]">S2</th>
                          <th className="min-w-[70px]">RHS</th>
                          <th className="min-w-[60px]">R</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeModel.tableau.rows.map((row, r) => (
                          <tr key={r}>
                            <td className="font-bold dim-header">{`R${r + 1}`}</td>
                            <td className="font-bold">
                              {row.bv === 'X₁' ? 'X1' : row.bv === 'X₂' ? 'X2' : row.bv}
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
                    {formatEmbeddedFractions(activeModel.prompt, formatConfig)}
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
                        {activeModel.inputLabel}
                      </span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={userSingleAnswer}
                        onChange={(e) => setUserSingleAnswer(e.target.value)}
                        placeholder="0 or 3/4"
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
                      {feedback.message}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DailyChallengePage;
