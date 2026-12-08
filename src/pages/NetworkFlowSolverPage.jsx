import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import ActionLimitModal from '../components/common/ActionLimitModal';
import { TrashIcon } from '../components/common/RetroIcons';
import { solveNetworkFlow } from '../services/specialSolversEngine';
import { saveSolveRecord } from '../services/api';
import { generateRandomNetworkFlowProblem } from '../services/problemGenerators';
import { checkMatchesCurrentDailyProblem, isPastDailyDate } from '../services/dailyChallengesService';
import NetworkFlowResults from '../components/solver/NetworkFlowResults';

const NetworkFlowSolverPage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const verifiedArchiveDateKeyRef = useRef(null);
  const [method, setMethod] = useState('MAXIMUM FLOW/ MINIMUM CUT');
  const [sourceNode, setSourceNode] = useState('');
  const [sinkNode, setSinkNode] = useState('');

  const [edges, setEdges] = useState([
    { from: '', to: '', capacity: '' },
    { from: '', to: '', capacity: '' },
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
        actionType: 'ARC EXPANSION',
        limitType: 'MAX',
        currentValue: edges.length,
        boundaryValue: 15,
        message: 'Cannot add more network arcs. Maximum capacity is 15 arc connections.',
        explanation: 'The maximum flow algorithm supports networks up to 15 capacity arcs to compute augmenting paths reliably.',
      });
      return;
    }
    setEdges(prev => [...prev, { from: '', to: '', capacity: '' }]);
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
        title: 'MINIMUM NETWORK ARC THRESHOLD',
        actionType: 'ARC REDUCTION',
        limitType: 'MIN',
        currentValue: edges.length,
        boundaryValue: 1,
        message: 'Cannot remove network arc. A minimum of 1 arc is required.',
        explanation: 'A network flow model requires at least one capacity arc to establish flow between source and sink.',
      });
      return;
    }
    setEdges(prev => prev.filter((_, i) => i !== index));
  };

  const executeNetworkFlowSolve = ({
    methodVal,
    sourceVal,
    sinkVal,
    edgesVal,
    archiveDateKey,
  }) => {
    setErrorMsg(null);
    setResults(null);

    const src = sourceVal?.trim().toUpperCase();
    const snk = sinkVal?.trim().toUpperCase();

    if (!src || !snk) {
      setErrorMsg('Please specify both a SOURCE node and a SINK node.');
      return;
    }

    if (src === snk) {
      setErrorMsg('Source node and sink node cannot be identical.');
      return;
    }

    const hasEmptyEdge = edgesVal.some(
      (e) =>
        !e.from?.trim() ||
        !e.to?.trim() ||
        String(e.capacity ?? '').trim() === '' ||
        !Number.isFinite(Number(e.capacity))
    );
    if (hasEmptyEdge) {
      setErrorMsg('Please complete all network edges with valid FROM nodes, TO nodes, and finite numerical capacities.');
      return;
    }

    const validEdges = edgesVal.map((e) => ({
      from: e.from.trim().toUpperCase(),
      to: e.to.trim().toUpperCase(),
      capacity: Number(e.capacity),
    }));

    if (validEdges.length === 0) {
      setErrorMsg('Please specify at least one valid network edge.');
      return;
    }

    if (validEdges.some((e) => e.from === e.to)) {
      setErrorMsg('Self-loops (FROM node equal to TO node) are not permitted in network flow arcs.');
      return;
    }

    if (validEdges.some((e) => e.capacity < 0)) {
      setErrorMsg('Network flow capacities must be non-negative numbers.');
      return;
    }

    const allGraphNodes = new Set();
    validEdges.forEach((e) => {
      allGraphNodes.add(e.from);
      allGraphNodes.add(e.to);
    });

    if (!allGraphNodes.has(src)) {
      setErrorMsg(`Source node "${src}" does not connect to any edges in the network.`);
      return;
    }

    if (!allGraphNodes.has(snk)) {
      setErrorMsg(`Sink node "${snk}" does not connect to any edges in the network.`);
      return;
    }

    const lockoutCheck = checkMatchesCurrentDailyProblem(
      'NF',
      {
        edges: validEdges,
        sourceNode: src,
        sinkNode: snk,
      },
      { verifiedArchiveDateKey: archiveDateKey }
    );
    if (lockoutCheck.isMatch) {
      setErrorMsg(lockoutCheck.message);
      return;
    }

    try {
      const res = solveNetworkFlow({
        edges: validEdges,
        sourceNode: src,
        sinkNode: snk,
      });

      if (res.error) {
        setErrorMsg(res.error);
        return;
      }

      setResults(res);

      saveSolveRecord('NF', {
        title: 'NETWORK FLOW PROBLEM',
        method: methodVal,
        maxFlow: res.maxFlow,
        cutCapacity: res.cutCapacity,
        model: {
          method: methodVal,
          sourceNode: sourceVal,
          sinkNode: sinkVal,
          edges: edgesVal.map((e) => ({ ...e })),
        },
      });
    } catch (err) {
      setErrorMsg(err.message || 'Failed to compute network flow analysis.');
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
      const nextSource = m.sourceNode !== undefined ? m.sourceNode : sourceNode;
      const nextSink = m.sinkNode !== undefined ? m.sinkNode : sinkNode;
      const nextEdges =
        m.edges && Array.isArray(m.edges)
          ? m.edges.map((e) => ({
              from: String(e.from ?? ''),
              to: String(e.to ?? ''),
              capacity: String(e.capacity ?? ''),
            }))
          : edges;

      setMethod(nextMethod);
      setSourceNode(nextSource);
      setSinkNode(nextSink);
      setEdges(nextEdges);

      if (shouldAutoRun && validArchiveKey) {
        executeNetworkFlowSolve({
          methodVal: nextMethod,
          sourceVal: nextSource,
          sinkVal: nextSink,
          edgesVal: nextEdges,
          archiveDateKey: validArchiveKey,
        });
      }

      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRunAnalysis = () => {
    executeNetworkFlowSolve({
      methodVal: method,
      sourceVal: sourceNode,
      sinkVal: sinkNode,
      edgesVal: edges,
      archiveDateKey: verifiedArchiveDateKeyRef.current,
    });
  };

  /* ── Random Problem Generator ── */
  const handleRandomProblem = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    setResults(null);
    const prob = generateRandomNetworkFlowProblem();
    setMethod(prob.method);
    setSourceNode(prob.sourceNode);
    setSinkNode(prob.sinkNode);
    setEdges(prob.edges);
  };

  /* ── Reset Form ── */
  const handleReset = () => {
    verifiedArchiveDateKeyRef.current = null;
    setErrorMsg(null);
    setResults(null);
    setMethod('MAXIMUM FLOW/ MINIMUM CUT');
    setSourceNode('');
    setSinkNode('');
    setEdges([
      { from: '', to: '', capacity: '' },
      { from: '', to: '', capacity: '' },
    ]);
  };

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <Navbar
        backTo={results ? () => setResults(null) : "/solver/special"}
        label={results ? "RETURN TO INPUT FORM" : "RETURN TO SPECIAL SOLVERS"}
      />

      {/* Main Retro Window matching network Flow Solver.png */}
      <div className="retro-window">
        {/* Header */}
        <div className="retro-window-header">
          <div className="window-title">NETWORK FLOW SOLVER</div>
        </div>

        {/* Body */}
        <div className="retro-window-body" style={{ gap: '20px' }}>
          {!results ? (
            <>
              {/* Standardized Top Controls: METHOD [] [-] EDGES [+] SOURCE [] SINK [] */}
              <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '20px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '14px' }}>
                {/* Method Dropdown */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '0.82rem', fontWeight: 700, letterSpacing: '0.12em', color: 'var(--text-main)' }}>METHOD</span>
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value)}
                    className="pill-select"
                    style={{ minWidth: '220px' }}
                  >
                    <option value="MAXIMUM FLOW/ MINIMUM CUT">MAXIMUM FLOW/ MINIMUM CUT</option>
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

                {/* Source / Sink Inputs */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)' }}>
                  <span>SOURCE:</span>
                  <input
                    type="text"
                    value={sourceNode}
                    onChange={(e) => setSourceNode(e.target.value.toUpperCase())}
                    className="pill-input"
                    style={{ width: '56px', textAlign: 'center', padding: '3px 8px', textTransform: 'uppercase' }}
                  />
                  <span style={{ marginLeft: '6px' }}>SINK:</span>
                  <input
                    type="text"
                    value={sinkNode}
                    onChange={(e) => setSinkNode(e.target.value.toUpperCase())}
                    className="pill-input"
                    style={{ width: '56px', textAlign: 'center', padding: '3px 8px', textTransform: 'uppercase' }}
                  />
                </div>
              </div>

          {/* Table matching network Flow Solver */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '16px' }}>
            <div style={{ overflowX: 'auto', paddingBottom: '8px', width: '100%' }}>
              <table style={{ width: '100%', minWidth: '480px' }}>
                <thead>
                  <tr>
                    <th style={{ letterSpacing: '0.1em', fontSize: '0.82rem', textTransform: 'uppercase', width: '40px' }}>
                      #
                    </th>
                    <th style={{ letterSpacing: '0.1em', fontSize: '0.82rem', textTransform: 'uppercase' }}>
                      FROM NODE
                    </th>
                    <th style={{ letterSpacing: '0.1em', fontSize: '0.82rem', textTransform: 'uppercase' }}>
                      TO NODE
                    </th>
                    <th style={{ letterSpacing: '0.1em', fontSize: '0.82rem', textTransform: 'uppercase' }}>
                      EDGE VALUE (CAPACITY)
                    </th>
                    <th style={{ letterSpacing: '0.1em', fontSize: '0.82rem', textTransform: 'uppercase', width: '50px' }}>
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
                          value={edge.capacity}
                          onChange={(e) => handleEdgeChange(i, 'capacity', e.target.value)}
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
                title="Reset Network Flow Form"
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
                title="Randomize Network Flow Problem"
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
          ) : (
            <NetworkFlowResults results={results} edges={edges} />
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

export default NetworkFlowSolverPage;
