import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import SensitivityResults from '../components/solver/SensitivityResults';
import ActionLimitModal from '../components/common/ActionLimitModal';
import { TrashIcon } from '../components/common/RetroIcons';
import { solveSensitivity } from '../services/sensitivityEngine';
import { saveSolveRecord } from '../services/api';
import { generateRandomSensitivityProblem } from '../services/problemGenerators';
import { checkMatchesCurrentDailyProblem, isPastDailyDate } from '../services/dailyChallengesService';
import { toSubscriptDigits } from '../services/mathFormatting';

const LABEL_STYLE = {
  fontSize: '0.85rem',
  fontWeight: 700,
  letterSpacing: '0.15em',
  color: 'var(--text-main)',
  textTransform: 'uppercase',
};

const ROW = { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px' };

/**
 * SensitivitySolverPage
 * Corresponds to Sensitivity Analysis.png in GUI mockups.
 * Allows post-optimality analysis for LP and IP formulations.
 */
const SensitivitySolverPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const verifiedArchiveDateKeyRef = useRef(null);

  // Model parameters
  const [modelType, setModelType] = useState('LP'); // 'LP' or 'IP'
  const [method, setMethod] = useState('BIG M');
  const [numVars, setNumVars] = useState(2);
  const [isMax, setIsMax] = useState(true);

  const handleModelChange = (newType) => {
    setModelType(newType);
    if (newType === 'LP') {
      if (!['BIG M', 'DUALITY'].includes(method)) {
        setMethod('BIG M');
      }
    } else {
      if (!['CUTTING PLANE', 'BRANCH & BOUND'].includes(method)) {
        setMethod('CUTTING PLANE');
      }
    }
  };

  // Objective coefficients
  const [objective, setObjective] = useState(['', '']);

  // Constraints matrix
  const [constraints, setConstraints] = useState([
    { id: 1, coefficients: ['', ''], relation: '<=', rhs: '' },
  ]);

  // Solver outputs
  const [results, setResults] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  // Boundary limitation modal state
  const [limitModal, setLimitModal] = useState({
    isOpen: false,
    title: '',
    actionType: '',
    limitType: 'MAX',
    currentValue: 0,
    boundaryValue: 0,
    message: '',
    explanation: '',
  });

  // Update variables count
  const handleVarCountChange = (delta) => {
    if (delta > 0 && numVars >= 8) {
      setLimitModal({
        isOpen: true,
        title: 'VARIABLE CAPACITY LIMIT REACHED',
        actionType: 'DECISION VARIABLES',
        limitType: 'MAX',
        currentValue: numVars,
        boundaryValue: 8,
        message: 'Cannot add more decision variables. Maximum sensitivity capacity is 8 variables.',
        explanation: 'Sensitivity analysis supports up to 8 decision variables to maintain clear allowable range tabulations and dual evaluation clarity.',
      });
      return;
    }
    if (delta < 0 && numVars <= 2) {
      setLimitModal({
        isOpen: true,
        title: 'MINIMUM VARIABLE THRESHOLD REACHED',
        actionType: 'DECISION VARIABLES',
        limitType: 'MIN',
        currentValue: numVars,
        boundaryValue: 2,
        message: 'Cannot remove variable. A minimum of 2 decision variables is required.',
        explanation: 'Sensitivity analysis requires at least two decision variables to establish non-trivial allowable range computations.',
      });
      return;
    }

    const nextCount = numVars + delta;
    setNumVars(nextCount);

    // Adjust objective
    setObjective((prev) => {
      const next = [...prev];
      while (next.length < nextCount) next.push('');
      return next.slice(0, nextCount);
    });

    // Adjust constraints
    setConstraints((prev) =>
      prev.map((c) => {
        const nextCoeffs = [...c.coefficients];
        while (nextCoeffs.length < nextCount) nextCoeffs.push('');
        return {
          ...c,
          coefficients: nextCoeffs.slice(0, nextCount),
        };
      })
    );
  };

  const removeSpecificVariable = (varIndex) => {
    if (numVars <= 2) {
      setLimitModal({
        isOpen: true,
        title: 'MINIMUM VARIABLE THRESHOLD REACHED',
        actionType: 'DECISION VARIABLES',
        limitType: 'MIN',
        currentValue: numVars,
        boundaryValue: 2,
        message: 'Cannot eliminate variable. A minimum of 2 decision variables is required.',
        explanation: 'Sensitivity analysis requires at least two decision variables to establish non-trivial allowable range computations.',
      });
      return;
    }

    const nextCount = numVars - 1;
    setNumVars(nextCount);
    setObjective((prev) => prev.filter((_, idx) => idx !== varIndex));
    setConstraints((prev) =>
      prev.map((c) => ({
        ...c,
        coefficients: c.coefficients.filter((_, idx) => idx !== varIndex),
      }))
    );
  };

  const handleObjectiveChange = (index, value) => {
    const updated = [...objective];
    updated[index] = value;
    setObjective(updated);
  };

  const handleConstraintCoeffChange = (constraintIndex, varIndex, value) => {
    const updated = [...constraints];
    updated[constraintIndex].coefficients[varIndex] = value;
    setConstraints(updated);
  };

  const handleRelationChange = (constraintIndex, relation) => {
    const updated = [...constraints];
    updated[constraintIndex].relation = relation;
    setConstraints(updated);
  };

  const handleRhsChange = (constraintIndex, value) => {
    const updated = [...constraints];
    updated[constraintIndex].rhs = value;
    setConstraints(updated);
  };

  const addConstraint = () => {
    if (constraints.length >= 10) {
      setLimitModal({
        isOpen: true,
        title: 'CONSTRAINT CAPACITY CEILING REACHED',
        actionType: 'CONSTRAINTS',
        limitType: 'MAX',
        currentValue: constraints.length,
        boundaryValue: 10,
        message: 'Cannot add more constraints. Maximum capacity of 10 constraints reached.',
        explanation: 'The sensitivity analysis engine supports up to 10 constraints for shadow price and RHS feasibility range calculations.',
      });
      return;
    }
    setConstraints((prev) => [
      ...prev,
      {
        id: Date.now(),
        coefficients: new Array(numVars).fill(''),
        relation: '<=',
        rhs: '',
      },
    ]);
  };

  const removeConstraint = (index) => {
    if (constraints.length <= 1) {
      setLimitModal({
        isOpen: true,
        title: 'MINIMUM CONSTRAINT THRESHOLD REACHED',
        actionType: 'CONSTRAINTS',
        limitType: 'MIN',
        currentValue: constraints.length,
        boundaryValue: 1,
        message: 'Cannot remove constraint. A minimum of 1 constraint is required.',
        explanation: 'Sensitivity analysis requires at least one constraint boundary to calculate shadow prices and allowable RHS ranges.',
      });
      return;
    }
    setConstraints((prev) => prev.filter((_, i) => i !== index));
  };


  // Execute Sensitivity Analysis on explicit payload
  const executeSensitivitySolve = ({
    isMaxVal,
    objectiveVal,
    constraintsVal,
    modelTypeVal,
    methodVal,
    numVarsVal,
    archiveDateKey,
  }) => {
    setErrorMsg(null);
    setResults(null);

    // Objective function validation
    if (objectiveVal.some((v) => String(v ?? '').trim() === '' || !Number.isFinite(Number(v)))) {
      setErrorMsg('Please complete all objective function coefficients with valid finite numbers.');
      return;
    }

    const parsedObj = objectiveVal.map((v) => Number(v));
    if (parsedObj.every((v) => v === 0)) {
      setErrorMsg('Please specify at least one non-zero coefficient in the objective function (Z).');
      return;
    }

    // Constraints validation
    for (let i = 0; i < constraintsVal.length; i++) {
      const c = constraintsVal[i];
      if (c.coefficients.some((v) => String(v ?? '').trim() === '' || !Number.isFinite(Number(v)))) {
        setErrorMsg(`Constraint ${i + 1} has incomplete or invalid variable coefficients.`);
        return;
      }
      if (String(c.rhs ?? '').trim() === '' || !Number.isFinite(Number(c.rhs))) {
        setErrorMsg(`Constraint ${i + 1} has an empty or invalid RHS value.`);
        return;
      }
      if (c.coefficients.every((v) => Number(v) === 0)) {
        setErrorMsg(`Constraint ${i + 1} contains all zero coefficients. Each row must have at least one non-zero variable.`);
        return;
      }
    }

    const parsedConstraints = constraintsVal.map((c) => ({
      coefficients: c.coefficients.map((v) => Number(v)),
      relation: c.relation || '<=',
      rhs: Number(c.rhs),
    }));

    const lockoutCheck = checkMatchesCurrentDailyProblem(
      'SA',
      {
        isMax: isMaxVal,
        objective: parsedObj,
        constraints: parsedConstraints,
      },
      { verifiedArchiveDateKey: archiveDateKey }
    );
    if (lockoutCheck.isMatch) {
      setErrorMsg(lockoutCheck.message);
      setResults(null);
      return;
    }

    try {
      const output = solveSensitivity({
        isMax: isMaxVal,
        objective: parsedObj,
        constraints: parsedConstraints,
        isInteger: modelTypeVal === 'IP',
        method: methodVal,
      });

      if (output.error) {
        setErrorMsg(output.error);
        setResults(null);
      } else {
        setResults(output);

        // Record in Solver History
        saveSolveRecord('SENSITIVITY', {
          model: {
            title: `SENSITIVITY (${modelTypeVal})`,
            isMax: isMaxVal,
            rawObjective: parsedObj,
            constraints: parsedConstraints,
            numVars: numVarsVal,
            isInteger: modelTypeVal === 'IP',
            solverType: 'SENSITIVITY',
          },
          optimalZ: output.optimalZ,
        });

        // Smooth scroll to results
        setTimeout(() => {
          const resultsElem = document.getElementById('sa-results-section');
          if (resultsElem) {
            resultsElem.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }, 100);
      }
    } catch (e) {
      console.error(e);
      setErrorMsg(e?.message || 'Computation error occurred while evaluating sensitivity.');
    }
  };

  // Preload from navigation state (History reload or Archive Direct Run)
  useEffect(() => {
    if (location.state?.model) {
      const m = location.state.model;
      const shouldAutoRun = Boolean(location.state.autoRun);
      const validArchiveKey = isPastDailyDate(location.state.archiveDateKey)
        ? location.state.archiveDateKey
        : null;
      verifiedArchiveDateKeyRef.current = validArchiveKey;

      const rawObj = m.rawObjective || m.objective;
      const nextNumVars = m.numVars || (rawObj?.length ?? 2);
      const nextIsMax = typeof m.isMax === 'boolean' ? m.isMax : true;
      const nextObjective = rawObj ? rawObj.map(String) : ['', ''];
      const nextConstraints = m.constraints
        ? m.constraints.map((c, i) => ({
            id: i + 1,
            coefficients: c.coefficients.map(String),
            relation: c.relation || '<=',
            rhs: String(c.rhs ?? ''),
          }))
        : [{ id: 1, coefficients: ['', ''], relation: '<=', rhs: '' }];
      const nextModelType = m.isInteger ? 'IP' : 'LP';
      const nextMethod = nextModelType === 'IP' ? 'CUTTING PLANE' : 'BIG M';

      setNumVars(nextNumVars);
      setIsMax(nextIsMax);
      setObjective(nextObjective);
      setConstraints(nextConstraints);
      setModelType(nextModelType);
      setMethod(nextMethod);

      if (shouldAutoRun && validArchiveKey) {
        executeSensitivitySolve({
          isMaxVal: nextIsMax,
          objectiveVal: nextObjective,
          constraintsVal: nextConstraints,
          modelTypeVal: nextModelType,
          methodVal: nextMethod,
          numVarsVal: nextNumVars,
          archiveDateKey: validArchiveKey,
        });
      }

      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state]); // eslint-disable-line react-hooks/exhaustive-deps

  // Run Sensitivity Analysis
  const handleRunAnalysis = () => {
    executeSensitivitySolve({
      isMaxVal: isMax,
      objectiveVal: objective,
      constraintsVal: constraints,
      modelTypeVal: modelType,
      methodVal: method,
      numVarsVal: numVars,
      archiveDateKey: verifiedArchiveDateKeyRef.current,
    });
  };

  /* ── Random Problem Generator ── */
  const handleRandomProblem = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    setResults(null);
    const prob = generateRandomSensitivityProblem();
    setModelType(prob.modelType || 'LP');
    setMethod(prob.method || 'BIG M');
    setNumVars(prob.numVars);
    setIsMax(prob.isMax);
    setObjective(prob.objective);
    setConstraints(prob.constraints);
  };

  /* ── Reset Form ── */
  const handleReset = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    setResults(null);
    setModelType('LP');
    setMethod('BIG M');
    setNumVars(2);
    setIsMax(true);
    setObjective(['', '']);
    setConstraints([{ id: 1, coefficients: ['', ''], relation: '<=', rhs: '' }]);
  };

  /* ── Apply Parameter Reinput Shifts (Δcⱼ, Δbᵢ) & Re-Solve ── */
  const handleApplyReinput = (deltaC = [], deltaB = []) => {
    setErrorMsg(null);
    const updatedObjNums = objective.map((v, idx) => {
      const base = Number(v);
      const shift = Number(deltaC[idx]) || 0;
      return Number(((Number.isFinite(base) ? base : 0) + shift).toFixed(6));
    });
    const updatedConstraints = constraints.map((c, idx) => {
      const baseRhs = Number(c.rhs);
      const shift = Number(deltaB[idx]) || 0;
      return {
        ...c,
        rhs: String(Number(((Number.isFinite(baseRhs) ? baseRhs : 0) + shift).toFixed(6))),
      };
    });

    const parsedConstraints = updatedConstraints.map((c) => ({
      coefficients: c.coefficients.map((v) => Number(v)),
      relation: c.relation || '<=',
      rhs: Number(c.rhs),
    }));

    // Prevent shifting parameters into today's active daily challenge
    const lockoutCheck = checkMatchesCurrentDailyProblem('SA', {
      isMax,
      objective: updatedObjNums,
      constraints: parsedConstraints,
    });
    if (lockoutCheck.isMatch) {
      setErrorMsg(lockoutCheck.message);
      setResults(null);
      return;
    }

    verifiedArchiveDateKeyRef.current = null;
    setObjective(updatedObjNums.map(String));
    setConstraints(updatedConstraints);

    try {
      const output = solveSensitivity({
        isMax,
        objective: updatedObjNums,
        constraints: parsedConstraints,
        isInteger: modelType === 'IP',
        method,
      });
      if (output.error) {
        setErrorMsg(output.error);
        setResults(null);
      } else {
        setResults(output);
      }
    } catch (e) {
      console.error(e);
      setErrorMsg(e?.message || 'Computation error occurred while re-solving shifted parameters.');
      setResults(null);
    }
  };

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', paddingBottom: '4rem' }}>
      <Navbar
        backTo={results ? () => setResults(null) : "/solver/or-1"}
        label={results ? "RETURN TO INPUT FORM" : "RETURN TO SOLVER SELECTION"}
      />

      {/* Main Solver Window — matches standard retro-window template */}
      <div className="retro-window">
        {/* Header */}
        <div className="retro-window-header">
          <div className="window-title">SENSITIVITY ANALYSIS SOLVER</div>
        </div>

        {/* Body */}
        <div className="retro-window-body" style={{ gap: '22px' }}>
          {results ? (
            <div id="sa-results-section" className="w-full">
              <SensitivityResults results={results} onApplyReinput={handleApplyReinput} />
            </div>
          ) : (
            <>
              {/* Top Controls: Method + Top Addition Controls + Model + Randomize */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '14px' }}>
            <div style={{ ...ROW, gap: '16px', flexWrap: 'wrap' }}>
              {/* Method Dropdown */}
              <div style={ROW}>
                <span style={LABEL_STYLE}>METHOD</span>
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value)}
                  className="pill-select"
                  style={{ minWidth: '140px' }}
                >
                  {modelType === 'LP' ? (
                    <>
                      <option value="BIG M">BIG M</option>
                      <option value="DUALITY">DUALITY</option>
                    </>
                  ) : (
                    <>
                      <option value="CUTTING PLANE">CUTTING PLANE</option>
                      <option value="BRANCH & BOUND">BRANCH & BOUND</option>
                    </>
                  )}
                </select>
              </div>

              {/* Model Dropdown */}
              <div style={ROW}>
                <span style={LABEL_STYLE}>MODEL</span>
                <select
                  value={modelType}
                  onChange={(e) => handleModelChange(e.target.value)}
                  className="pill-select"
                  style={{ minWidth: '85px' }}
                >
                  <option value="LP">LP</option>
                  <option value="IP">IP</option>
                </select>
              </div>

              {/* Top Controls: [-] VARIABLES [+] and [-] CONSTRAINTS [+] */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                {/* Variables Controls */}
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <button
                    type="button"
                    className="pill-button"
                    onClick={() => handleVarCountChange(-1)}
                    style={{ fontSize: '0.85rem', padding: '3px 10px', minWidth: '28px', lineHeight: 1 }}
                    title="Remove Variable (-)"
                  >
                    -
                  </button>
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-main)', letterSpacing: '0.08em' }}>
                    VARIABLES
                  </span>
                  <button
                    type="button"
                    className="pill-button"
                    onClick={() => handleVarCountChange(1)}
                    style={{ fontSize: '0.85rem', padding: '3px 10px', minWidth: '28px', lineHeight: 1 }}
                    title="Add Variable (+)"
                  >
                    +
                  </button>
                </div>

                {/* Constraints Controls */}
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <button
                    type="button"
                    className="pill-button"
                    onClick={() => removeConstraint(constraints.length - 1)}
                    style={{ fontSize: '0.85rem', padding: '3px 10px', minWidth: '28px', lineHeight: 1 }}
                    title="Remove Constraint (-)"
                  >
                    -
                  </button>
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-main)', letterSpacing: '0.08em' }}>
                    CONSTRAINTS
                  </span>
                  <button
                    type="button"
                    className="pill-button"
                    onClick={addConstraint}
                    style={{ fontSize: '0.85rem', padding: '3px 10px', minWidth: '28px', lineHeight: 1 }}
                    title="Add Constraint (+)"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Objective Dropdown */}
              <div style={ROW}>
                <span style={LABEL_STYLE}>OBJECTIVE</span>
                <select
                  value={isMax ? 'MAX' : 'MIN'}
                  onChange={(e) => setIsMax(e.target.value === 'MAX')}
                  className="pill-select"
                  style={{ minWidth: '85px' }}
                >
                  <option value="MAX">MAX</option>
                  <option value="MIN">MIN</option>
                </select>
              </div>
            </div>
          </div>

          {/* ── Objective Function (Z =) ── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={ROW}>
              <span style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main, #4ade80)' }}>Z =</span>

              {/* Coefficient Inputs per variable with targeted trash button */}
              {Array.from({ length: numVars }).map((_, j) => (
                <div key={j} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <input
                    type="number"
                    step="any"
                    placeholder="0"
                    value={objective[j] ?? ''}
                    onChange={(e) => handleObjectiveChange(j, e.target.value)}
                    className="pill-input"
                    style={{ width: '72px', textAlign: 'center' }}
                    aria-label={`Objective X${j + 1}`}
                  />
                  <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-main, #4ade80)' }}>
                    X<sub>{j + 1}</sub>
                  </span>
                  <button
                    type="button"
                    onClick={() => removeSpecificVariable(j)}
                    className="row-del-btn"
                    style={{
                      padding: '3px 4px',
                      minWidth: '22px',
                      height: '22px',
                      opacity: numVars <= 2 ? 0.3 : 1,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                    title={numVars <= 2 ? 'Minimum 2 variables required' : `Eliminate variable X${j + 1}`}
                    aria-label={`Eliminate variable X${j + 1}`}
                    disabled={numVars <= 2}
                  >
                    <TrashIcon className="w-3 h-3" />
                  </button>
                  {j < numVars - 1 && (
                    <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-main, #4ade80)', margin: '0 2px' }}>
                      +
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* ── Constraints ── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
              <span style={LABEL_STYLE}>CONSTRAINTS (SUBJECT TO)</span>
            </div>

            {/* Dynamic bracket enclosing subjective + structural constraints */}
            <div style={{ display: 'flex', alignItems: 'stretch', gap: '10px' }}>
              {/* Scalable Vector Curly Bracket */}
              <div style={{ display: 'flex', alignItems: 'center', width: '22px', flexShrink: 0 }}>
                <svg
                  viewBox="0 0 20 100"
                  preserveAspectRatio="none"
                  style={{ width: '100%', height: '100%', minHeight: '110px' }}
                >
                  <path
                    d="M 18,2 C 10,2 8,24 8,44 C 8,48 4,50 1,50 C 4,50 8,52 8,56 C 8,76 10,98 18,98"
                    fill="none"
                    stroke="var(--border-panel)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                </svg>
              </div>

              {/* All Constraints Inside Bracket */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
                {constraints.map((c, i) => (
                  <div key={c.id || i} style={{ ...ROW, padding: '2px 0' }}>
                    {/* Row number */}
                    <span style={{ width: '20px', fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-main)' }}>
                      {i + 1}.
                    </span>

                    {/* Coefficient inputs */}
                    {Array.from({ length: numVars }).map((_, j) => (
                      <div key={j} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <input
                          type="number"
                          step="any"
                          value={c.coefficients[j] ?? ''}
                          onChange={(e) => handleConstraintCoeffChange(i, j, e.target.value)}
                          placeholder="0"
                          className="pill-input"
                          style={{ width: '68px', textAlign: 'center' }}
                          aria-label={`Constraint ${i + 1} X${j + 1}`}
                        />
                        <span style={{ fontSize: '0.82rem', color: 'var(--text-dim)' }}>
                          X<sub>{j + 1}</sub>{j < numVars - 1 ? ' +' : ''}
                        </span>
                      </div>
                    ))}

                    {/* Relation */}
                    <select
                      value={c.relation || '<='}
                      onChange={(e) => handleRelationChange(i, e.target.value)}
                      className="pill-select"
                      style={{ minWidth: '60px' }}
                    >
                      <option value="<=">≤</option>
                      <option value=">=">≥</option>
                      <option value="=">=</option>
                    </select>

                    {/* RHS */}
                    <input
                      type="number"
                      step="any"
                      value={c.rhs ?? ''}
                      onChange={(e) => handleRhsChange(i, e.target.value)}
                      placeholder="0"
                      className="pill-input"
                      style={{ width: '72px', textAlign: 'center' }}
                      aria-label={`Constraint ${i + 1} RHS`}
                    />

                    {/* Inline Delete Button */}
                    <button
                      type="button"
                      onClick={() => removeConstraint(i)}
                      className="row-del-btn"
                      style={{
                        marginLeft: '4px',
                        opacity: constraints.length <= 1 ? 0.3 : 1,
                      }}
                      title={`Remove constraint ${i + 1}`}
                      disabled={constraints.length <= 1}
                    >
                      <TrashIcon className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}

                {/* Hardcoded Structural Constraints */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', paddingTop: '4px', borderTop: '1px dashed var(--border-subtle)' }}>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-main)', letterSpacing: '0.05em' }}>
                    {Array.from({ length: numVars }, (_, idx) => `X${toSubscriptDigits(idx + 1)}`).join(', ')} ≥ 0{' '}
                    <span style={{ fontSize: '0.82rem', color: 'var(--text-dim)' }}>[Structural: Non-Negativity]</span>
                  </div>
                  {modelType === 'IP' && (
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-main)', letterSpacing: '0.05em' }}>
                      {Array.from({ length: numVars }, (_, idx) => `X${toSubscriptDigits(idx + 1)}`).join(', ')} ∈ ℤ{' '}
                      <span style={{ fontSize: '0.82rem', color: 'var(--text-dim)' }}>[Structural: Integer]</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* ── Action Bar: RUN ANALYSIS (Left) & RESET / RANDOMIZE (Right) ── */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px', width: '100%', marginTop: '6px' }}>
            <button
              type="button"
              onClick={handleRunAnalysis}
              className="run-analysis-btn"
            >
              RUN ANALYSIS
            </button>

            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={handleReset}
                className="pill-button"
                style={{
                  fontSize: '0.78rem',
                  padding: '8px 16px',
                  whiteSpace: 'nowrap',
                }}
                title="Reset Sensitivity Analysis Form"
              >
                RESET
              </button>

              <button
                type="button"
                onClick={handleRandomProblem}
                className="pill-button"
                style={{
                  fontSize: '0.78rem',
                  padding: '8px 18px',
                  whiteSpace: 'nowrap',
                }}
                title="Randomize Sensitivity Analysis Problem"
              >
                RANDOMIZE
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="status-banner-error" role="alert">
              ⚠ {errorMsg}
            </div>
          )}
            </>
          )}
        </div>
      </div>

      {/* Operational Boundary Pop-Up Modal */}
      <ActionLimitModal
        isOpen={limitModal.isOpen}
        onClose={() => setLimitModal((prev) => ({ ...prev, isOpen: false }))}
        title={limitModal.title}
        actionType={limitModal.actionType}
        limitType={limitModal.limitType}
        currentValue={limitModal.currentValue}
        boundaryValue={limitModal.boundaryValue}
        message={limitModal.message}
        explanation={limitModal.explanation}
      />
    </div>
  );
};

export default SensitivitySolverPage;
