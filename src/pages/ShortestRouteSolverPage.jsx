import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import ActionLimitModal from '../components/common/ActionLimitModal';
import { TrashIcon } from '../components/common/RetroIcons';
import { solveShortestPath } from '../services/specialSolversEngine';
import { saveSolveRecord } from '../services/api';
import { generateRandomShortestRouteProblem } from '../services/problemGenerators';
import { checkMatchesCurrentDailyProblem, isPastDailyDate } from '../services/dailyChallengesService';
import ShortestRouteResults from '../components/solver/ShortestRouteResults';

const ShortestRouteSolverPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const verifiedArchiveDateKeyRef = useRef(null);
  const [method, setMethod] = useState("DIJKSTRA'S METHOD");
  const [startNode, setStartNode] = useState('');
  const [targetNode, setTargetNode] = useState('');

  const [edges, setEdges] = useState([
    { from: '', to: '', weight: '' },
    { from: '', to: '', weight: '' },
  ]);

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

  const handleAddRow = () => {
    if (edges.length >= 15) {
      setLimitModal({
        isOpen: true,
        title: 'NETWORK CAPACITY CEILING REACHED',
        actionType: 'EDGE EXPANSION',
        limitType: 'MAX',
        currentValue: edges.length,
        boundaryValue: 15,
        message: 'Cannot add more network edges. Maximum capacity is 15 edges.',
        explanation: "Dijkstra's shortest route solver supports networks up to 15 edges to ensure efficient relaxation trace execution.",
      });
      return;
    }
    setEdges(prev => [...prev, { from: '', to: '', weight: '' }]);
  };

  const handleEdgeChange = (index, field, value) => {
    const updated = [...edges];
    updated[index][field] = value;
    setEdges(updated);
  };

  const handleRemoveRow = (index) => {
    if (edges.length <= 1) {
      setLimitModal({
        isOpen: true,
        title: 'MINIMUM NETWORK EDGE THRESHOLD',
        actionType: 'EDGE REDUCTION',
        limitType: 'MIN',
        currentValue: edges.length,
        boundaryValue: 1,
        message: 'Cannot remove network edge. A minimum of 1 edge is required.',
        explanation: 'A network path algorithm requires at least one directional edge to compute distance connectivity.',
      });
      return;
    }
    setEdges(prev => prev.filter((_, i) => i !== index));
  };

  const executeShortestRouteSolve = ({
    methodVal,
    startVal,
    targetVal,
    edgesVal,
    archiveDateKey,
  }) => {
    setErrorMsg(null);
    setResults(null);

    const sNode = startVal?.trim().toUpperCase();
    const tNode = targetVal?.trim().toUpperCase();

    if (!sNode || !tNode) {
      setErrorMsg('Please specify both a starting node (FROM) and target destination node (TO).');
      return;
    }

    if (sNode === tNode) {
      setErrorMsg('Starting node and destination node must be distinct nodes.');
      return;
    }

    const hasEmptyEdge = edgesVal.some(
      (e) =>
        !e.from?.trim() ||
        !e.to?.trim() ||
        String(e.weight ?? '').trim() === '' ||
        !Number.isFinite(Number(e.weight))
    );
    if (hasEmptyEdge) {
      setErrorMsg('Please complete all edge entries with valid FROM nodes, TO nodes, and finite numerical weights.');
      return;
    }

    const validEdges = edgesVal.map((e) => ({
      from: e.from.trim().toUpperCase(),
      to: e.to.trim().toUpperCase(),
      weight: Number(e.weight),
    }));

    if (validEdges.length === 0) {
      setErrorMsg('Please specify at least one valid edge connecting two nodes.');
      return;
    }

    if (validEdges.some((e) => e.from === e.to)) {
      setErrorMsg('Self-loops (FROM node equal to TO node) are not permitted in shortest route graphs.');
      return;
    }

    if (validEdges.some((e) => e.weight < 0)) {
      setErrorMsg("Dijkstra's shortest path algorithm requires non-negative edge weights.");
      return;
    }

    const allGraphNodes = new Set();
    validEdges.forEach((e) => {
      allGraphNodes.add(e.from);
      allGraphNodes.add(e.to);
    });

    if (!allGraphNodes.has(sNode)) {
      setErrorMsg(`Starting node "${sNode}" does not appear in any edge connections.`);
      return;
    }

    if (!allGraphNodes.has(tNode)) {
      setErrorMsg(`Destination node "${tNode}" does not appear in any edge connections.`);
      return;
    }

    const lockoutCheck = checkMatchesCurrentDailyProblem(
      'SR',
      {
        edges: validEdges,
        startNode: sNode,
        targetNode: tNode,
      },
      { verifiedArchiveDateKey: archiveDateKey }
    );
    if (lockoutCheck.isMatch) {
      setErrorMsg(lockoutCheck.message);
      return;
    }

    try {
      const res = solveShortestPath({
        edges: validEdges,
        startNode: sNode,
        targetNode: tNode,
      });

      if (res.error) {
        setErrorMsg(res.error);
        return;
      }

      setResults(res);

      saveSolveRecord('SR', {
        title: 'SHORTEST ROUTE PROBLEM',
        method: methodVal,
        path: res.path,
        totalDistance: res.totalDistance,
        model: {
          method: methodVal,
          startNode: startVal,
          targetNode: targetVal,
          edges: edgesVal.map((e) => ({ ...e })),
        },
      });
    } catch (err) {
      setErrorMsg(err.message || 'Failed to compute shortest route analysis.');
    }
  };

  // Preload model from navigation state (History reload or Archive Direct Run)
  useEffect(() => {
    if (location.state?.model) {
      const m = location.state.model;
      const shouldAutoRun = Boolean(location.state.autoRun);
      const validArchiveKey = isPastDailyDate(location.state.archiveDateKey)
        ? location.state.archiveDateKey
        : null;
      verifiedArchiveDateKeyRef.current = validArchiveKey;

      const nextMethod = m.method || method;
      const nextStart = m.startNode !== undefined ? m.startNode : startNode;
      const nextTarget = m.targetNode !== undefined ? m.targetNode : targetNode;
      const nextEdges =
        m.edges && Array.isArray(m.edges)
          ? m.edges.map((e) => ({
              from: String(e.from ?? ''),
              to: String(e.to ?? ''),
              weight: String(e.weight ?? ''),
            }))
          : edges;

      setMethod(nextMethod);
      setStartNode(nextStart);
      setTargetNode(nextTarget);
      setEdges(nextEdges);

      if (shouldAutoRun && validArchiveKey) {
        executeShortestRouteSolve({
          methodVal: nextMethod,
          startVal: nextStart,
          targetVal: nextTarget,
          edgesVal: nextEdges,
          archiveDateKey: validArchiveKey,
        });
      }

      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRunAnalysis = () => {
    executeShortestRouteSolve({
      methodVal: method,
      startVal: startNode,
      targetVal: targetNode,
      edgesVal: edges,
      archiveDateKey: verifiedArchiveDateKeyRef.current,
    });
  };

  /* ── Random Problem Generator ── */
  const handleRandomProblem = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    setResults(null);
    const prob = generateRandomShortestRouteProblem();
    setMethod(prob.method);
    setStartNode(prob.startNode);
    setTargetNode(prob.targetNode);
    setEdges(prob.edges);
  };

  /* ── Reset Form ── */
  const handleReset = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    setResults(null);
    setMethod("DIJKSTRA'S METHOD");
    setStartNode('');
    setTargetNode('');
    setEdges([
      { from: '', to: '', weight: '' },
      { from: '', to: '', weight: '' },
    ]);
  };

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <Navbar
        backTo={results ? () => setResults(null) : "/solver/special"}
        label={results ? "RETURN TO INPUT FORM" : "RETURN TO SPECIAL SOLVERS"}
      />

      {/* Main Retro Window matching Shortest Route Solver.png */}
      <div className="retro-window">
        {/* Header */}
        <div className="retro-window-header">
          <div className="window-title">SHORTEST ROUTE SOLVER</div>
        </div>

        {/* Body: Dedicated Results or Input Form */}
        <div className="retro-window-body" style={{ gap: '20px' }}>
          {results ? (
            <ShortestRouteResults
              results={results}
              edges={edges}
            />
          ) : (
            <>
              {/* Standardized Top Controls: METHOD [] [-] EDGES [+] FROM [] TO [] */}
              <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '20px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '14px' }}>
                {/* Method Dropdown */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 700, letterSpacing: '0.12em', color: 'var(--text-main)' }}>METHOD</span>
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value)}
                    className="pill-select"
                    style={{ minWidth: '180px' }}
                  >
                    <option value="DIJKSTRA'S METHOD">DIJKSTRA'S METHOD</option>
                  </select>
                </div>

                {/* Edges Steppers */}
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <button
                    type="button"
                    className="pill-button"
                    onClick={() => handleRemoveRow(edges.length - 1)}
                    style={{ fontSize: '0.85rem', padding: '3px 10px', minWidth: '28px', lineHeight: 1 }}
                    title="Remove Edge (-)"
                    disabled={edges.length <= 1}
                  >
                    -
                  </button>
                  <span style={{ fontSize: '0.78rem', letterSpacing: '0.08em', color: 'var(--text-main)', fontWeight: 700 }}>
                    EDGES
                  </span>
                  <button
                    type="button"
                    className="pill-button"
                    onClick={handleAddRow}
                    style={{ fontSize: '0.85rem', padding: '3px 10px', minWidth: '28px', lineHeight: 1 }}
                    title="Add Edge (+)"
                  >
                    +
                  </button>
                </div>

                {/* Start and Target Nodes */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)' }}>
                  <span>FROM:</span>
                  <input
                    type="text"
                    value={startNode}
                    onChange={(e) => setStartNode(e.target.value.toUpperCase())}
                    className="pill-input"
                    style={{ width: '56px', textAlign: 'center', padding: '3px 8px' }}
                  />
                  <span style={{ marginLeft: '6px' }}>TO:</span>
                  <input
                    type="text"
                    value={targetNode}
                    onChange={(e) => setTargetNode(e.target.value.toUpperCase())}
                    className="pill-input"
                    style={{ width: '56px', textAlign: 'center', padding: '3px 8px' }}
                  />
                </div>
              </div>

          {/* Table matching Shortest Path Solver */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '16px' }}>
            <div style={{ overflowX: 'auto', paddingBottom: '8px', width: '100%' }}>
              <table style={{ width: '100%', minWidth: '480px' }}>
                <thead>
                  <tr>
                    <th style={{ letterSpacing: '0.1em', fontSize: '0.85rem', textTransform: 'uppercase', width: '40px' }}>
                      #
                    </th>
                    <th style={{ letterSpacing: '0.1em', fontSize: '0.85rem', textTransform: 'uppercase' }}>
                      FROM NODE
                    </th>
                    <th style={{ letterSpacing: '0.1em', fontSize: '0.85rem', textTransform: 'uppercase' }}>
                      TO NODE
                    </th>
                    <th style={{ letterSpacing: '0.1em', fontSize: '0.85rem', textTransform: 'uppercase' }}>
                      EDGE VALUE
                    </th>
                    <th style={{ letterSpacing: '0.1em', fontSize: '0.85rem', textTransform: 'uppercase', width: '50px' }}>
                      ACTION
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {edges.map((edge, i) => (
                    <tr key={i}>
                      <td style={{ padding: '6px', textAlign: 'center', fontSize: '0.86rem', color: 'var(--text-dim)', fontWeight: 600 }}>
                        {i + 1}
                      </td>
                      <td style={{ padding: '6px' }}>
                        <input
                          type="text"
                          value={edge.from}
                          onChange={(e) => handleEdgeChange(i, 'from', e.target.value.toUpperCase())}
                          className="pill-input"
                          style={{ width: '100%', textAlign: 'center', padding: '3px', textTransform: 'uppercase' }}
                        />
                      </td>
                      <td style={{ padding: '6px' }}>
                        <input
                          type="text"
                          value={edge.to}
                          onChange={(e) => handleEdgeChange(i, 'to', e.target.value.toUpperCase())}
                          className="pill-input"
                          style={{ width: '100%', textAlign: 'center', padding: '3px', textTransform: 'uppercase' }}
                        />
                      </td>
                      <td style={{ padding: '6px' }}>
                        <input
                          type="number"
                          value={edge.weight}
                          onChange={(e) => handleEdgeChange(i, 'weight', e.target.value)}
                          className="pill-input"
                          style={{ width: '100%', textAlign: 'center', padding: '3px' }}
                        />
                      </td>
                      <td style={{ padding: '6px', textAlign: 'center' }}>
                        <button
                          type="button"
                          onClick={() => handleRemoveRow(i)}
                          className="row-del-btn"
                          style={{
                            opacity: edges.length <= 1 ? 0.4 : 1,
                          }}
                          title={`Remove edge ${i + 1}`}
                          disabled={edges.length <= 1}
                        >
                          <TrashIcon className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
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
                title="Reset Shortest Route Form"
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
                title="Randomize Shortest Route Problem"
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

export default ShortestRouteSolverPage;
