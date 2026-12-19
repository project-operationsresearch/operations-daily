import React, { Suspense, lazy } from 'react';
import { useParams, Navigate } from 'react-router-dom';
import Navbar from '../../components/layout/Navbar';

const Optimization2DVisual = lazy(() => import('../../components/visual/modules/Optimization2DVisual'));
const Optimization3DVisual = lazy(() => import('../../components/visual/modules/Optimization3DVisual'));
const PertCpmVisual = lazy(() => import('../../components/visual/modules/PertCpmVisual'));
const NetworkFlowVisual = lazy(() => import('../../components/visual/modules/NetworkFlowVisual'));
const DecisionTreeVisual = lazy(() => import('../../components/visual/modules/DecisionTreeVisual'));
const MarkovChainVisual = lazy(() => import('../../components/visual/modules/MarkovChainVisual'));
const QueueingSimVisual = lazy(() => import('../../components/visual/modules/QueueingSimVisual'));
const FishboneVisual = lazy(() => import('../../components/visual/modules/FishboneVisual'));
const WhyWhyVisual = lazy(() => import('../../components/visual/modules/WhyWhyVisual'));
const RelChartVisual = lazy(() => import('../../components/visual/modules/RelChartVisual'));
const FacilityLayoutVisual = lazy(() => import('../../components/visual/modules/FacilityLayoutVisual'));
const ValueStreamMapVisual = lazy(() => import('../../components/visual/modules/ValueStreamMapVisual'));
const SpcChartVisual = lazy(() => import('../../components/visual/modules/SpcChartVisual'));
const ParetoChartVisual = lazy(() => import('../../components/visual/modules/ParetoChartVisual'));
const QcStatsPlotVisual = lazy(() => import('../../components/visual/modules/QcStatsPlotVisual'));
const AffinityRelationsVisual = lazy(() => import('../../components/visual/modules/AffinityRelationsVisual'));
const TreePdpcVisual = lazy(() => import('../../components/visual/modules/TreePdpcVisual'));
const MatrixPrioritizationVisual = lazy(() => import('../../components/visual/modules/MatrixPrioritizationVisual'));
const SipocCtqVisual = lazy(() => import('../../components/visual/modules/SipocCtqVisual'));
const TpmOeeVisual = lazy(() => import('../../components/visual/modules/TpmOeeVisual'));

const MODULE_MAP = {
  'optimization-2d': Optimization2DVisual,
  'optimization-3d': Optimization3DVisual,
  'pert-cpm': PertCpmVisual,
  'network-flow': NetworkFlowVisual,
  'decision-tree': DecisionTreeVisual,
  'markov-chain': MarkovChainVisual,
  'queueing-sim': QueueingSimVisual,
  'fishbone': FishboneVisual,
  'why-why': WhyWhyVisual,
  'rel-chart': RelChartVisual,
  'facility-layout': FacilityLayoutVisual,
  'vsm': ValueStreamMapVisual,
  'spc-chart': SpcChartVisual,
  'pareto-chart': ParetoChartVisual,
  'qc-stats-plot': QcStatsPlotVisual,
  'affinity-relations': AffinityRelationsVisual,
  'tree-pdpc': TreePdpcVisual,
  'matrix-prioritization': MatrixPrioritizationVisual,
  'sipoc-ctq': SipocCtqVisual,
  'tpm-oee': TpmOeeVisual,
};

const VisualWorkspacePage = () => {
  const { module } = useParams();
  const ActiveModule = MODULE_MAP[module];

  if (!ActiveModule) {
    return <Navigate to="/visuals" replace />;
  }

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <Navbar backTo="/visuals" label="RETURN TO VISUALS" />

      <Suspense
        fallback={
          <div className="retro-window-compact" style={{ maxWidth: '420px', marginTop: '24px', textAlign: 'center' }}>
            <div className="retro-window-header">
              <div className="window-dots">
                <span className="window-dot" />
                <span className="window-dot" />
                <span className="window-dot" />
              </div>
              <div className="window-title">VISUALS</div>
            </div>
            <div className="retro-window-body" style={{ padding: '26px', color: 'var(--text-dim)', fontWeight: 700, letterSpacing: '0.12em' }}>
              LOADING DIAGRAM ENGINE...
            </div>
          </div>
        }
      >
        <ActiveModule />
      </Suspense>
    </div>
  );
};

export default VisualWorkspacePage;
