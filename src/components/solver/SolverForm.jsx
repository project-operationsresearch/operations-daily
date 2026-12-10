import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import SolverResults from './SolverResults';
import ActionLimitModal from '../common/ActionLimitModal';
import MathText from '../common/MathText';
import { TrashIcon } from '../common/RetroIcons';
import { solveBigM } from '../../services/bigMEngine';
import { solveCuttingPlane, solveBranchAndBound } from '../../services/cuttingPlaneEngine';
import { solveDuality } from '../../services/dualityEngine';
import { saveSolveRecord } from '../../services/api';
import { generateRandomLPProblem, generateRandomIPProblem } from '../../services/problemGenerators';
import { checkMatchesCurrentDailyProblem, isPastDailyDate } from '../../services/dailyChallengesService';
import { toSubscriptDigits } from '../../services/mathFormatting';

const LABEL_STYLE = {
  fontSize: '0.85rem',
  fontWeight: 700,
  letterSpacing: '0.15em',
  color: 'var(--text-main)',
  textTransform: 'uppercase',
};

const ROW = { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px' };

/**
 * SolverForm — PDF Pages 3 & 4
 * Full dynamic state for variables (2–6) and constraints (add/delete).
 * Accepts optional preloaded model from route state (for Solver History reload).
 */
const SolverForm = ({
  solverType = 'LP',
  defaultMethod = null,
  onHasResultsChange,
  resetRef,
}) => {
  const location = useLocation();
  const navigate = useNavigate();

  // Allow reloading a model from Solver History via navigate state
  const preload = location.state?.model || null;

  const [numVars, setNumVars] = useState(preload?.numVars || 2);
  const [isMax, setIsMax] = useState(preload?.isMax !== undefined ? preload.isMax : true);

  // Dynamic available methods per revised flowchart and instructions
  const availableMethods = React.useMemo(() => {
    if (solverType === 'IP') {
      return ['CUTTING PLANE', 'BRANCH & BOUND'];
    }
    return ['BIG M', 'DUALITY'];
  }, [solverType]);

  const [method, setMethod] = useState(() => {
    if (preload?.method) {
      if (preload.method === 'BRANCH AND BOUND') return 'BRANCH & BOUND';
      if (preload.method === 'DUAL SIMPLEX' || preload.method === 'DUAL-SIMPLEX') return 'BIG M';
      if (preload.method === 'PRIMAL DUAL' || preload.method === 'PRIMAL-DUAL' || preload.method === 'DUALITY') return 'DUALITY';
      if (availableMethods.includes(preload.method)) return preload.method;
    }
    return defaultMethod && availableMethods.includes(defaultMethod)
      ? defaultMethod
      : availableMethods[0];
  });

  // Automatically update method if it becomes invalid under current mode
  useEffect(() => {
    if (!availableMethods.includes(method)) {
      setMethod(availableMethods[0]);
    }
  }, [availableMethods, method]);

  const [objective, setObjective] = useState(preload?.objective || ['', '']);
  const [constraints, setConstraints] = useState(
    preload?.constraints || [
      { coefficients: ['', ''], relation: '<=', rhs: '' },
      { coefficients: ['', ''], relation: '<=', rhs: '' },
    ]
  );
  const [results, setResults] = useState(null);
  const [error, setError] = useState(null);
  const verifiedArchiveDateKeyRef = useRef(null);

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

  /* ── Variable Count ── */
  const adjustVarCount = (delta) => {
    if (delta > 0 && numVars >= 10) {
      setLimitModal({
        isOpen: true,
        title: 'VARIABLE CAPACITY LIMIT REACHED',
        actionType: 'DECISION VARIABLES',
        limitType: 'MAX',
        currentValue: numVars,
        boundaryValue: 10,
        message: 'Cannot add more decision variables. Maximum capacity of 10 variables reached.',
        explanation: 'The simplex solver supports formulations up to 10 decision variables (X₁ through X₁₀) to maintain matrix invertibility and optimal layout.',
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
        explanation: 'Mathematical optimization formulations require at least two decision variables (X₁ and X₂) to establish an objective hyper-plane.',
      });
      return;
    }

    const next = numVars + delta;
    setNumVars(next);
    setObjective((prev) => {
      const arr = [...prev];
      while (arr.length < next) arr.push('');
      return arr.slice(0, next);
    });
    setConstraints((prev) =>
      prev.map((c) => {
        const coeffs = [...c.coefficients];
        while (coeffs.length < next) coeffs.push('');
        return { ...c, coefficients: coeffs.slice(0, next) };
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
        explanation: 'Mathematical optimization formulations require at least two decision variables (X₁ and X₂) to establish an objective hyper-plane.',
      });
      return;
    }

    const next = numVars - 1;
    setNumVars(next);
    setObjective((prev) => prev.filter((_, idx) => idx !== varIndex));
    setConstraints((prev) =>
      prev.map((c) => ({
        ...c,
        coefficients: c.coefficients.filter((_, idx) => idx !== varIndex),
      }))
    );
  };

  /* ── Objective ── */
  const setObjCoeff = (idx, val) =>
    setObjective((prev) => { const a = [...prev]; a[idx] = val; return a; });

  /* ── Constraints (Subjective rows) ── */
  const setConstraintCoeff = (ci, vi, val) =>
    setConstraints((prev) => {
      const a = [...prev];
      const coeffs = [...a[ci].coefficients];
      coeffs[vi] = val;
      a[ci] = { ...a[ci], coefficients: coeffs };
      return a;
    });

  const setConstraintRelation = (ci, rel) =>
    setConstraints((prev) => {
      const a = [...prev]; a[ci] = { ...a[ci], relation: rel }; return a;
    });

  const setConstraintRhs = (ci, val) =>
    setConstraints((prev) => {
      const a = [...prev]; a[ci] = { ...a[ci], rhs: val }; return a;
    });

  const adjustConstraintCount = (delta) => {
    if (delta > 0 && constraints.length >= 10) {
      setLimitModal({
        isOpen: true,
        title: 'CONSTRAINT CAPACITY CEILING REACHED',
        actionType: 'CONSTRAINTS',
        limitType: 'MAX',
        currentValue: constraints.length,
        boundaryValue: 10,
        message: 'Cannot add more constraints. Maximum capacity of 10 constraints reached.',
        explanation: 'The simplex tableau engine enforces a limit of 10 simultaneous constraints to preserve numerical stability and tableau responsiveness.',
      });
      return;
    }
    if (delta < 0 && constraints.length <= 1) {
      setLimitModal({
        isOpen: true,
        title: 'MINIMUM CONSTRAINT THRESHOLD REACHED',
        actionType: 'CONSTRAINTS',
        limitType: 'MIN',
        currentValue: constraints.length,
        boundaryValue: 1,
        message: 'Cannot remove constraint. A minimum of 1 constraint is required.',
        explanation: 'A linear or integer program requires at least one constraint boundary to define a bounded feasible solution space.',
      });
      return;
    }

    if (delta > 0) {
      setConstraints((prev) => [
        ...prev,
        { coefficients: new Array(numVars).fill(''), relation: '<=', rhs: '' },
      ]);
    } else {
      setConstraints((prev) => prev.slice(0, -1));
    }
  };

  const removeSpecificConstraint = (constraintIndex) => {
    if (constraints.length <= 1) {
      setLimitModal({
        isOpen: true,
        title: 'MINIMUM CONSTRAINT THRESHOLD REACHED',
        actionType: 'CONSTRAINTS',
        limitType: 'MIN',
        currentValue: constraints.length,
        boundaryValue: 1,
        message: 'Cannot remove constraint. A minimum of 1 constraint is required.',
        explanation: 'A linear or integer program requires at least one constraint boundary to define a bounded feasible solution space.',
      });
      return;
    }
    setConstraints((prev) => prev.filter((_, idx) => idx !== constraintIndex));
  };

  /* ── Run Analysis ── */
  // Connect resetRef for universal back button
  useEffect(() => {
    if (resetRef) {
      resetRef.current = () => {
        setResults(null);
        onHasResultsChange?.(false);
      };
    }
  }, [resetRef, onHasResultsChange]);

  const updateResults = (res) => {
    setResults(res);
    onHasResultsChange?.(Boolean(res));
  };

  const executeSolve = ({
    isMaxVal,
    objectiveVal,
    constraintsVal,
    methodVal,
    numVarsVal,
    archiveDateKey,
  }) => {
    setError(null);
    updateResults(null);

    const allValues = [
      ...objectiveVal,
      ...constraintsVal.flatMap((constraint) => [...constraint.coefficients, constraint.rhs]),
    ];
    if (allValues.some((value) => String(value ?? '').trim() === '' || !Number.isFinite(Number(value)))) {
      setError('Complete every objective and constraint field with a valid finite number before running analysis.');
      return;
    }

    if (objectiveVal.every((v) => Number(v) === 0)) {
      setError('Please provide at least one non-zero coefficient in the objective function (Z).');
      return;
    }

    const hasEmptyRow = constraintsVal.some((c) => c.coefficients.every((v) => Number(v) === 0));
    if (hasEmptyRow) {
      setError('Each constraint row must contain at least one non-zero variable coefficient.');
      return;
    }

    // Lockout: Prevent running today's active daily challenge problem in general solvers
    const lockoutCheck = checkMatchesCurrentDailyProblem(
      solverType,
      { isMax: isMaxVal, objective: objectiveVal, constraints: constraintsVal },
      { verifiedArchiveDateKey: archiveDateKey }
    );
    if (lockoutCheck.isMatch) {
      setError(lockoutCheck.message);
      return;
    }

    try {
      let result;
      if (solverType === 'IP') {
        if (methodVal === 'BRANCH & BOUND' || methodVal === 'BRANCH AND BOUND') {
          result = solveBranchAndBound({
            isMax: isMaxVal,
            objective: objectiveVal,
            constraints: constraintsVal,
          });
        } else {
          result = solveCuttingPlane({
            isMax: isMaxVal,
            objective: objectiveVal,
            constraints: constraintsVal,
          });
        }
      } else {
        if (methodVal === 'DUALITY' || methodVal === 'PRIMAL-DUAL' || methodVal === 'PRIMAL DUAL') {
          result = solveDuality({
            isMax: isMaxVal,
            objective: objectiveVal,
            constraints: constraintsVal,
          });
        } else {
          result = solveBigM({
            isMax: isMaxVal,
            objective: objectiveVal,
            constraints: constraintsVal,
          });
        }
      }

      if (result.error) {
        setError(result.error);
        return;
      }

      updateResults(result);

      // Persist compact model snapshot + optimal objective summary to localStorage & cloud
      const modelSnapshot = {
        method: methodVal,
        numVars: numVarsVal,
        isMax: isMaxVal,
        objective: objectiveVal,
        constraints: constraintsVal,
        solverType,
      };
      saveSolveRecord(solverType, {
        method: methodVal,
        isMax: isMaxVal,
        objective: objectiveVal,
        constraints: constraintsVal,
        numVars: numVarsVal,
        optimalZ: result.optimalZ,
        model: modelSnapshot,
      });
    } catch (err) {
      setError(String(err));
    }
  };

  // Preload model dynamically if location.state changes (History reload or Archive Direct Run)
  useEffect(() => {
    if (location.state?.model) {
      const p = location.state.model;
      const shouldAutoRun = Boolean(location.state.autoRun);
      const validArchiveKey = isPastDailyDate(location.state.archiveDateKey)
        ? location.state.archiveDateKey
        : null;
      verifiedArchiveDateKeyRef.current = validArchiveKey;

      const nextNumVars = p.numVars || (p.objective?.length ?? 2);
      const nextIsMax = typeof p.isMax === 'boolean' ? p.isMax : true;
      const nextObjective = p.objective ? p.objective.map(String) : ['', ''];
      const nextConstraints = p.constraints
        ? p.constraints.map((c) => ({
            coefficients: c.coefficients.map(String),
            relation: c.relation || '<=',
            rhs: String(c.rhs ?? ''),
          }))
        : [
            { coefficients: ['', ''], relation: '<=', rhs: '' },
            { coefficients: ['', ''], relation: '<=', rhs: '' },
          ];
      let nextMethod = method;
      if (p.method && availableMethods.includes(p.method)) {
        nextMethod = p.method;
      } else if (availableMethods.length > 0) {
        nextMethod = availableMethods[0];
      }

      setNumVars(nextNumVars);
      setIsMax(nextIsMax);
      setObjective(nextObjective);
      setConstraints(nextConstraints);
      setMethod(nextMethod);

      if (shouldAutoRun && validArchiveKey) {
        executeSolve({
          isMaxVal: nextIsMax,
          objectiveVal: nextObjective,
          constraintsVal: nextConstraints,
          methodVal: nextMethod,
          numVarsVal: nextNumVars,
          archiveDateKey: validArchiveKey,
        });
      } else if (p.results) {
        const lockout = checkMatchesCurrentDailyProblem(solverType, {
          isMax: nextIsMax,
          objective: nextObjective,
          constraints: nextConstraints,
        });
        if (!lockout.isMatch) {
          setResults(p.results);
          if (onHasResultsChange) onHasResultsChange(true);
        }
      }

      navigate(location.pathname, { replace: true, state: {} });
    } else if (results && onHasResultsChange) {
      onHasResultsChange(true);
    }
  }, [location.state]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRun = (e) => {
    e.preventDefault();
    executeSolve({
      isMaxVal: isMax,
      objectiveVal: objective,
      constraintsVal: constraints,
      methodVal: method,
      numVarsVal: numVars,
      archiveDateKey: verifiedArchiveDateKeyRef.current,
    });
  };

  /* ── Random Problem Generator ── */
  const handleRandomProblem = () => {
    verifiedArchiveDateKeyRef.current = null;
    setError(null);
    updateResults(null);
    const problem = solverType === 'IP' ? generateRandomIPProblem() : generateRandomLPProblem();
    setNumVars(problem.numVars);
    setIsMax(problem.isMax);
    if (problem.method && availableMethods.includes(problem.method)) {
      setMethod(problem.method);
    }
    setObjective(problem.objective);
    setConstraints(problem.constraints);
  };

  /* ── Reset Form ── */
  const handleReset = () => {
    verifiedArchiveDateKeyRef.current = null;
    setError(null);
    updateResults(null);
    setNumVars(2);
    setIsMax(true);
    setMethod(
      defaultMethod && availableMethods.includes(defaultMethod)
        ? defaultMethod
        : availableMethods[0]
    );
    setObjective(['', '']);
    setConstraints([
      { coefficients: ['', ''], relation: '<=', rhs: '' },
      { coefficients: ['', ''], relation: '<=', rhs: '' },
    ]);
  };

  /* ── Render ── */
  if (results) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', width: '100%' }}>
        <SolverResults
          key={`${isMax ? 'MAX' : 'MIN'}-${method}-${results.optimalZ || ''}-${results.steps?.length || 0}`}
          results={results}
          isMax={isMax}
        />
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>

      {/* ── Standardized Top Controls: METHOD [] [-] VARIABLES [+] [-] CONSTRAINTS [+] OBJECTIVE [] ── */}
      <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '20px' }}>
        {/* Method Dropdown */}
        <div style={ROW}>
          <span style={LABEL_STYLE}>METHOD</span>
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value)}
            className="pill-select"
            style={{ minWidth: '155px' }}
          >
            {availableMethods.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>

        {/* Variables Controls */}
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <button
            type="button"
            className="pill-button"
            onClick={() => adjustVarCount(-1)}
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
            onClick={() => adjustVarCount(1)}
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
            onClick={() => adjustConstraintCount(-1)}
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
            onClick={() => adjustConstraintCount(1)}
            style={{ fontSize: '0.85rem', padding: '3px 10px', minWidth: '28px', lineHeight: 1 }}
            title="Add Constraint (+)"
          >
            +
          </button>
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

      {/* ── Objective Function (Z =) ── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={ROW}>
          <span style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)' }}>Z =</span>

          {/* Coefficient Inputs per variable with targeted trash button */}
          {Array.from({ length: numVars }).map((_, idx) => (
            <div key={idx} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <input
                type="number"
                value={objective[idx] ?? ''}
                onChange={(e) => setObjCoeff(idx, e.target.value)}
                placeholder="0"
                className="pill-input"
                style={{ width: '72px', textAlign: 'center' }}
                aria-label={`Objective X${idx + 1}`}
              />
              <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-main)' }}>
                X<sub>{idx + 1}</sub>
              </span>
              <button
                type="button"
                onClick={() => removeSpecificVariable(idx)}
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
                title={numVars <= 2 ? 'Minimum 2 variables required' : `Eliminate variable X${idx + 1}`}
                aria-label={`Eliminate variable X${idx + 1}`}
                disabled={numVars <= 2}
              >
                <TrashIcon className="w-3 h-3" />
              </button>
              {idx < numVars - 1 && (
                <span style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--text-main)', margin: '0 2px' }}>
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

        {/* Dynamic bracket enclosing subjective + hardcoded structural constraints */}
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
                stroke="var(--border-panel, #4ade80)"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
          </div>

          {/* All Constraints Inside Bracket */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
            {/* Subjective Constraints */}
            {constraints.map((c, ci) => (
              <div key={ci} style={{ ...ROW, padding: '2px 0' }}>
                {/* Row number */}
                <span style={{ width: '20px', fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-main)' }}>
                  {ci + 1}.
                </span>

                {/* Coefficient inputs */}
                {Array.from({ length: numVars }).map((_, vi) => (
                  <div key={vi} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <input
                      type="number"
                      value={c.coefficients[vi] ?? ''}
                      onChange={(e) => setConstraintCoeff(ci, vi, e.target.value)}
                      placeholder="0"
                      className="pill-input"
                      style={{ width: '68px', textAlign: 'center' }}
                      aria-label={`Constraint ${ci + 1} X${vi + 1}`}
                    />
                    <span style={{ fontSize: '0.82rem', color: 'var(--text-dim)' }}>
                      X<sub>{vi + 1}</sub>{vi < numVars - 1 ? ' +' : ''}
                    </span>
                  </div>
                ))}

                {/* Relation */}
                <select
                  value={c.relation || '<='}
                  onChange={(e) => setConstraintRelation(ci, e.target.value)}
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
                  value={c.rhs ?? ''}
                  onChange={(e) => setConstraintRhs(ci, e.target.value)}
                  placeholder="0"
                  className="pill-input"
                  style={{ width: '72px', textAlign: 'center' }}
                  aria-label={`Constraint ${ci + 1} RHS`}
                />

                {/* Inline Delete Button (green idle, red hover) */}
                <button
                  type="button"
                  onClick={() => removeSpecificConstraint(ci)}
                  className="row-del-btn"
                  style={{
                    marginLeft: '4px',
                    opacity: constraints.length <= 1 ? 0.3 : 1,
                  }}
                  title={`Remove constraint ${ci + 1}`}
                  disabled={constraints.length <= 1}
                >
                  <TrashIcon className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}

            {/* Hardcoded Structural Constraints */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', paddingTop: '4px', borderTop: '1px dashed var(--border-subtle)' }}>
              {/* Non-negativity */}
              <div style={{ fontSize: '0.85rem', color: 'var(--text-main)', letterSpacing: '0.05em' }}>
                {Array.from({ length: numVars }, (_, i) => `X${toSubscriptDigits(i + 1)}`).join(', ')} ≥ 0{' '}
                <span style={{ fontSize: '0.82rem', color: 'var(--text-dim)' }}>[Structural: Non-Negativity]</span>
              </div>

              {/* Integer constraint for IP */}
              {solverType === 'IP' && (
                <div style={{ fontSize: '0.85rem', color: 'var(--text-main)', letterSpacing: '0.05em' }}>
                  {Array.from({ length: numVars }, (_, i) => `X${toSubscriptDigits(i + 1)}`).join(', ')} ∈ ℤ{' '}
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
          onClick={handleRun}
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
            title={`Reset ${solverType} Form`}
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
            title={`Randomize ${solverType} Problem`}
          >
            RANDOMIZE
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="status-banner-error" role="alert">
          ⚠ <MathText text={error} />
        </div>
      )}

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

export default SolverForm;
