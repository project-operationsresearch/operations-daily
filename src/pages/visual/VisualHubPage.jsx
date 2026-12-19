import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../../components/layout/Navbar';
import Window from '../../components/layout/Window';
import CourseFilterBar, { useCourseFilter } from '../../components/common/CourseFilterBar';
import { getModulesForCourse } from '../../services/visual/visualModulesRegistry';
import {
  Opt2DIcon,
  Opt3DIcon,
  PertCpmIcon,
  NetFlowIcon,
  DecTreeIcon,
  MarkovVizIcon,
  QueueSimIcon,
  FishboneIcon,
  WhyWhyIcon,
  RelChartIcon,
  LayoutVizIcon,
  VsmIcon,
  SpcChartIcon,
  ParetoChartIcon,
  QcStatsPlotIcon,
  AffinityRelationsIcon,
  TreePdpcIcon,
  MatrixPrioritizationIcon,
  SipocCtqIcon,
  TpmOeeIcon,
} from '../../components/common/RetroIcons';

const VISUAL_MODULES = [
  { slug: 'optimization-2d', title: '2D OPTIMIZATION GRAPH', Icon: Opt2DIcon },
  { slug: 'optimization-3d', title: '3D OPTIMIZATION GRAPH', Icon: Opt3DIcon },
  { slug: 'pert-cpm', title: 'PERT / CPM FLOWCHART', Icon: PertCpmIcon },
  { slug: 'network-flow', title: 'NETWORK FLOW DIAGRAM', Icon: NetFlowIcon },
  { slug: 'decision-tree', title: 'DECISION TREE', Icon: DecTreeIcon },
  { slug: 'markov-chain', title: 'MARKOV CHAIN DIAGRAM', Icon: MarkovVizIcon },
  { slug: 'queueing-sim', title: 'QUEUEING SIMULATION', Icon: QueueSimIcon },
  { slug: 'fishbone', title: 'FISHBONE DIAGRAM', Icon: FishboneIcon },
  { slug: 'why-why', title: 'WHY–WHY DIAGRAM', Icon: WhyWhyIcon },
  { slug: 'rel-chart', title: 'ACTIVITY REL CHART', Icon: RelChartIcon },
  { slug: 'facility-layout', title: 'FACILITY BLOCK DIAGRAM', Icon: LayoutVizIcon },
  { slug: 'vsm', title: 'VALUE STREAM MAPPING', Icon: VsmIcon },
  { slug: 'spc-chart', title: 'SPC CONTROL CHARTS', Icon: SpcChartIcon },
  { slug: 'pareto-chart', title: 'PARETO & CHECK SHEET', Icon: ParetoChartIcon },
  { slug: 'qc-stats-plot', title: 'HISTOGRAM & SCATTER PLOT', Icon: QcStatsPlotIcon },
  { slug: 'affinity-relations', title: 'AFFINITY & RELATIONS', Icon: AffinityRelationsIcon },
  { slug: 'tree-pdpc', title: 'TREE & PDPC DIAGRAM', Icon: TreePdpcIcon },
  { slug: 'matrix-prioritization', title: 'MATRIX & PRIORITIZATION', Icon: MatrixPrioritizationIcon },
  { slug: 'sipoc-ctq', title: 'SIPOC & CTQ TREE', Icon: SipocCtqIcon },
  { slug: 'tpm-oee', title: 'TPM OEE & 5S / SMED', Icon: TpmOeeIcon },
];

const COURSE_FILTERS = [
  { id: 'ALL', label: 'ALL (20)' },
  { id: 'OR1', label: 'OR I (4)' },
  { id: 'OR2', label: 'OR II (6)' },
  { id: 'OM', label: 'OM (13)' },
];

/**
 * VisualHubPage (/visuals)
 * Unified 20-card Visuals hub with course filter chips (ALL | OR I | OR II | OM).
 */
const VisualHubPage = () => {
  const navigate = useNavigate();
  const [activeCourse, setActiveCourse] = useCourseFilter({ includeAll: true });

  const visibleModules = useMemo(() => {
    if (activeCourse === 'ALL') return VISUAL_MODULES;
    const allowedSlugs = new Set(getModulesForCourse(activeCourse));
    return VISUAL_MODULES.filter((m) => allowedSlugs.has(m.slug));
  }, [activeCourse]);

  const handleOpenModule = (slug) => {
    if (slug === 'optimization-2d') {
      if (activeCourse === 'OR2') {
        navigate(`/visuals/${slug}`, { state: { initialMode: 'NLP_1D' } });
        return;
      }
      if (activeCourse === 'OR1') {
        navigate(`/visuals/${slug}`, { state: { initialMode: 'LP' } });
        return;
      }
    } else if (slug === 'optimization-3d') {
      if (activeCourse === 'OR2') {
        navigate(`/visuals/${slug}`, { state: { initialMode: 'NLP_3D' } });
        return;
      }
      if (activeCourse === 'OR1') {
        navigate(`/visuals/${slug}`, { state: { initialMode: 'LP_3D' } });
        return;
      }
    } else if (slug === 'matrix-prioritization') {
      if (activeCourse === 'OR2') {
        navigate(`/visuals/${slug}`, { state: { initialMode: 'AHP_PAIRWISE' } });
        return;
      }
    }
    navigate(`/visuals/${slug}`);
  };

  return (
    <div className="visual-hub-wrapper">
      <Navbar backTo="/" label="RETURN TO MAIN SYSTEM" />

      <CourseFilterBar
        value={activeCourse}
        onChange={setActiveCourse}
        options={COURSE_FILTERS}
        ariaLabel="Visuals course categories"
      />

      <div className="visual-hub-grid">
        {visibleModules.map(({ slug, title, Icon }) => (
          <Window
            key={slug}
            title={title}
            svgIcon={<Icon />}
            onClick={() => handleOpenModule(slug)}
            altText={title}
          />
        ))}
      </div>
    </div>
  );
};

export default VisualHubPage;
