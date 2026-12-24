import React, { useRef, useState, useEffect, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  exportDiagramSVG,
  exportDiagramPNG,
  exportVisualConfigJSON,
  parseImportedVisualJSON,
} from '../../services/exportService';
import { saveVisualRecord } from '../../services/api';
import MathText from '../common/MathText';

/**
 * DiagramCanvas
 * Shared interactive retro window container for all 20 Visuals modules.
 * Supports zoom/pan, grid/legend toggles, fullscreen mode, floating MathText tooltips,
 * theme-resolved SVG + 2x PNG export, and Visuals/Solver JSON export + import.
 */
const DiagramCanvas = ({
  title,
  moduleId,
  exportPrefix = 'operations_visual',
  viewBoxWidth = 900,
  viewBoxHeight = 560,
  statusBadge = null,
  statusVariant = 'normal', // 'normal' | 'optimal' | 'warning' | 'error'
  legendItems = [],
  metrics = [],
  tooltip = null, // { x, y, title, lines: [...] } in viewport-relative pixels or null
  configData = null,
  onImportConfig = null,
  onImportError = null,
  disablePan = false,
  showGridToggle = true,
  showGrid: externalShowGrid = null,
  onToggleGrid = null,
  extraToolbar = null,
  children, // render function ({ showGrid, zoom, pan, svgRef, resetView }) or ReactNode
}) => {
  const svgRef = useRef(null);
  const viewportRef = useRef(null);
  const fileInputRef = useRef(null);
  const consumedRecordIdRef = useRef(null);
  const saveTimerRef = useRef(null);
  const bannerTimerRef = useRef(null);

  const location = useLocation();
  const navigate = useNavigate();

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panOriginRef = useRef({ clientX: 0, clientY: 0, panX: 0, panY: 0 });

  const [internalShowGrid, setInternalShowGrid] = useState(true);
  const [showLegend, setShowLegend] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState(''); // '' | 'saved' | 'exists'
  const [loadedBanner, setLoadedBanner] = useState('');
  const [viewportWidth, setViewportWidth] = useState(720);

  const showGrid = externalShowGrid !== null ? externalShowGrid : internalShowGrid;
  const isLocked = statusBadge === 'DAILY CHALLENGE LOCKED';

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return undefined;
    const updateWidth = () => setViewportWidth(el.clientWidth || 720);
    updateWidth();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(updateWidth);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    };
  }, []);

  const visualRecord = location.state?.visualRecord;
  useEffect(() => {
    if (
      visualRecord &&
      visualRecord.moduleId === moduleId &&
      visualRecord.config &&
      onImportConfig &&
      consumedRecordIdRef.current !== visualRecord.id
    ) {
      consumedRecordIdRef.current = visualRecord.id;
      onImportConfig({ kind: 'VISUAL_CONFIG', moduleId, config: visualRecord.config });
      setLoadedBanner('LOADED FROM VISUALS HISTORY');
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = setTimeout(() => setLoadedBanner(''), 2600);
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [visualRecord, moduleId, onImportConfig, navigate, location.pathname]);

  const recordVisualSnapshot = useCallback(
    (source = 'SAVE') => {
      if (!moduleId || !configData || isLocked) return null;
      return saveVisualRecord({
        moduleId,
        title,
        source,
        config: configData,
        statusBadge,
        metrics,
      });
    },
    [moduleId, configData, isLocked, title, statusBadge, metrics]
  );

  const handleManualSave = () => {
    const res = recordVisualSnapshot('SAVE');
    if (!res) return;
    setSaveFeedback(res.deduplicated ? 'exists' : 'saved');
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => setSaveFeedback(''), 1800);
  };

  const resetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    if (!isFullscreen) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isFullscreen]);

  const handleZoomStep = (delta) => {
    setZoom((z) => Math.max(0.45, Math.min(3.5, Number((z + delta).toFixed(2)))));
  };

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return undefined;
    const onNativeWheel = (e) => {
      if (!e.ctrlKey && !e.metaKey && disablePan) return;
      if (e.ctrlKey || Math.abs(e.deltaY) > 0) {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 0.1 : -0.1;
        setZoom((z) => Math.max(0.45, Math.min(3.5, Number((z + factor).toFixed(2)))));
      }
    };
    el.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => el.removeEventListener('wheel', onNativeWheel);
  }, [disablePan]);

  const handlePointerDown = (e) => {
    if (disablePan || e.button !== 0) return;
    // Ignore drags starting on interactive elements marked data-no-pan
    if (e.target && e.target.closest && e.target.closest('[data-no-pan="true"]')) return;
    setIsPanning(true);
    panOriginRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
  };

  const handlePointerMove = (e) => {
    if (!isPanning) return;
    const rect = viewportRef.current?.getBoundingClientRect();
    const scaleX = rect && rect.width > 0 ? viewBoxWidth / rect.width : 1;
    const scaleY = rect && rect.height > 0 ? viewBoxHeight / rect.height : 1;
    const dx = ((e.clientX - panOriginRef.current.clientX) * scaleX) / zoom;
    const dy = ((e.clientY - panOriginRef.current.clientY) * scaleY) / zoom;
    setPan({
      x: panOriginRef.current.panX + dx,
      y: panOriginRef.current.panY + dy,
    });
  };

  const handlePointerUp = () => {
    if (isPanning) setIsPanning(false);
  };

  const handleExportPNG = async () => {
    if (!svgRef.current || isExportingPng) return;
    setIsExportingPng(true);
    try {
      const ok = await exportDiagramPNG(svgRef.current, exportPrefix, 2);
      if (ok) {
        recordVisualSnapshot('EXPORT_PNG');
      }
    } finally {
      setIsExportingPng(false);
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onImportConfig) return;
    try {
      const text = await file.text();
      const result = parseImportedVisualJSON(text, moduleId);
      if (result.error) {
        if (onImportError) onImportError(result.error);
        return;
      }
      onImportConfig(result);
    } catch {
      if (onImportError) onImportError('Failed to read JSON file.');
    }
  };

  // Compute viewBox adjusted by zoom & pan
  const vbWidth = viewBoxWidth / zoom;
  const vbHeight = viewBoxHeight / zoom;
  const vbX = (viewBoxWidth - vbWidth) / 2 - pan.x;
  const vbY = (viewBoxHeight - vbHeight) / 2 - pan.y;

  const badgeColors = {
    optimal: {
      bg: 'var(--success-bg)',
      border: 'var(--success-border)',
      text: 'var(--success-text)',
    },
    warning: {
      bg: 'var(--warning-bg)',
      border: 'var(--warning-border)',
      text: 'var(--warning-text)',
    },
    error: {
      bg: 'var(--error-bg)',
      border: 'var(--error-border)',
      text: 'var(--error-text)',
    },
    normal: {
      bg: 'var(--badge-bg)',
      border: 'var(--badge-border)',
      text: 'var(--badge-text)',
    },
  }[statusVariant] || {
    bg: 'var(--badge-bg)',
    border: 'var(--badge-border)',
    text: 'var(--badge-text)',
  };

  return (
    <div className={`viz-canvas-frame ${isFullscreen ? 'is-fullscreen' : ''}`}>
      {/* Window Header */}
      <div className="retro-window-header" style={{ justifyContent: 'space-between', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
          <div className="window-dots">
            <span className="window-dot" />
            <span className="window-dot" />
            <span className="window-dot" />
          </div>
          <div className="window-title" style={{ minWidth: 0 }}>
            <MathText text={title} />
          </div>
        </div>
        {statusBadge && (
          <span
            style={{
              fontSize: '0.72rem',
              fontWeight: 800,
              letterSpacing: '0.08em',
              padding: '3px 10px',
              borderRadius: '999px',
              border: `1px solid ${badgeColors.border}`,
              background: badgeColors.bg,
              color: badgeColors.text,
              whiteSpace: 'nowrap',
            }}
          >
            <MathText text={statusBadge} />
          </span>
        )}
      </div>

      {/* Toolbar */}
      <div className="viz-toolbar">
        <div className="viz-toolbar-group">
          <button
            type="button"
            className="viz-toolbar-btn"
            onClick={() => handleZoomStep(-0.15)}
            title="Zoom Out"
            aria-label="Zoom Out"
          >
            −
          </button>
          <span style={{ fontSize: '0.75rem', fontWeight: 700, minWidth: '46px', textAlign: 'center', color: 'var(--text-main)' }}>
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            className="viz-toolbar-btn"
            onClick={() => handleZoomStep(0.15)}
            title="Zoom In"
            aria-label="Zoom In"
          >
            +
          </button>
          <button type="button" className="viz-toolbar-btn" onClick={resetView}>
            RESET VIEW
          </button>

          {showGridToggle && (
            <button
              type="button"
              className={`viz-toolbar-btn ${showGrid ? 'is-active' : ''}`}
              onClick={() => {
                if (onToggleGrid) onToggleGrid(!showGrid);
                else setInternalShowGrid((v) => !v);
              }}
            >
              GRID
            </button>
          )}

          {legendItems.length > 0 && (
            <button
              type="button"
              className={`viz-toolbar-btn ${showLegend ? 'is-active' : ''}`}
              onClick={() => setShowLegend((v) => !v)}
            >
              LEGEND
            </button>
          )}

          {extraToolbar}
        </div>

        <div className="viz-toolbar-group">
          {moduleId && configData && (
            <button
              type="button"
              className={`viz-toolbar-btn ${saveFeedback ? 'is-active' : ''}`}
              onClick={handleManualSave}
              disabled={isLocked}
              title={isLocked ? 'Saving disabled while Daily Challenge is active' : 'Save diagram snapshot to Visuals History'}
            >
              {saveFeedback === 'saved'
                ? '✔ SAVED'
                : saveFeedback === 'exists'
                ? '✔ IN HISTORY'
                : 'SAVE'}
            </button>
          )}
          {onImportConfig && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                style={{ display: 'none' }}
                onChange={handleFileChange}
              />
              <button
                type="button"
                className="viz-toolbar-btn"
                onClick={() => fileInputRef.current?.click()}
                title="Import Visuals Config or Compatible Solver JSON"
              >
                IMPORT JSON ⤒
              </button>
            </>
          )}
          {configData && (
            <button
              type="button"
              className="viz-toolbar-btn"
              onClick={() => {
                exportVisualConfigJSON(moduleId, configData, exportPrefix);
                recordVisualSnapshot('EXPORT_JSON');
              }}
              title="Export Visuals JSON Config"
            >
              JSON ⤓
            </button>
          )}
          <button
            type="button"
            className="viz-toolbar-btn"
            onClick={() => {
              if (exportDiagramSVG(svgRef.current, exportPrefix)) {
                recordVisualSnapshot('EXPORT_SVG');
              }
            }}
            title="Export Theme-Resolved SVG"
          >
            SVG ⤓
          </button>
          <button
            type="button"
            className="viz-toolbar-btn"
            onClick={handleExportPNG}
            disabled={isExportingPng}
            title="Export 2x High-DPI PNG"
          >
            {isExportingPng ? 'PNG...' : 'PNG ⤓'}
          </button>
          <button
            type="button"
            className={`viz-toolbar-btn ${isFullscreen ? 'is-active' : ''}`}
            onClick={() => setIsFullscreen((f) => !f)}
            title={isFullscreen ? 'Exit Fullscreen (Esc)' : 'Expand Fullscreen'}
          >
            {isFullscreen ? 'EXIT FULL' : 'FULLSCREEN'}
          </button>
        </div>
      </div>

      {/* Loaded From History Banner */}
      {loadedBanner && (
        <div
          role="status"
          style={{
            padding: '6px 14px',
            fontSize: '0.76rem',
            fontWeight: 700,
            letterSpacing: '0.1em',
            color: 'var(--success-text)',
            backgroundColor: 'var(--success-bg)',
            borderBottom: '1px solid var(--success-border)',
            textAlign: 'center',
          }}
        >
          ✔ {loadedBanner}
        </div>
      )}

      {/* SVG Viewport */}
      <div
        ref={viewportRef}
        className="viz-svg-viewport"
        style={{ cursor: disablePan ? 'default' : isPanning ? 'grabbing' : 'grab' }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
      >
        <svg
          ref={svgRef}
          className="viz-svg-root"
          viewBox={`${vbX.toFixed(2)} ${vbY.toFixed(2)} ${vbWidth.toFixed(2)} ${vbHeight.toFixed(2)}`}
          preserveAspectRatio="xMidYMid meet"
        >
          {typeof children === 'function'
            ? children({ showGrid, zoom, pan, resetView })
            : children}
        </svg>

        {tooltip && (
          <div
            className="viz-tooltip"
            style={{
              left: `${Math.min(
                Math.max(tooltip.x + 14, 8),
                Math.max(8, viewportWidth - 220)
              )}px`,
              top: `${Math.max(tooltip.y - 14, 8)}px`,
            }}
          >
            {tooltip.title && (
              <div style={{ fontWeight: 800, color: 'var(--text-main)', marginBottom: '3px' }}>
                <MathText text={tooltip.title} />
              </div>
            )}
            {(tooltip.lines || []).map((line, i) => (
              <div key={i} style={{ color: 'var(--text-dim)' }}>
                <MathText text={line} />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Metrics Strip */}
      {metrics.length > 0 && (
        <div className="viz-metrics-strip">
          {metrics.map((m, idx) => (
            <div key={idx} className="viz-metric-pill">
              <span style={{ color: 'var(--text-dim)', fontWeight: 700 }}>
                <MathText text={m.label} />:
              </span>
              <span style={{ color: m.highlight ? 'var(--viz-optimal)' : 'var(--text-main)', fontWeight: 800 }}>
                <MathText text={String(m.value)} />
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Legend */}
      {showLegend && legendItems.length > 0 && (
        <div className="viz-legend">
          {legendItems.map((item, idx) => (
            <div key={idx} className="viz-legend-item">
              <span
                className="viz-legend-swatch"
                style={{
                  background: item.dashed ? 'transparent' : item.color,
                  borderColor: item.color,
                  borderStyle: item.dashed ? 'dashed' : 'solid',
                  borderWidth: item.dashed ? '2px' : '1px',
                  borderRadius: item.circle ? '50%' : '2px',
                }}
              />
              <span>
                <MathText text={item.label} />
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default DiagramCanvas;
