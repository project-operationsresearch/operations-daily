import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../../components/layout/Navbar';
import Window from '../../components/layout/Window';
import CourseFilterBar, { useCourseFilter } from '../../components/common/CourseFilterBar';
import HubSearchBar, {
  HubSearchEmptyState,
  HUB_COURSE_LABELS,
  matchesHubQuery,
  scoreHubQuery,
} from '../../components/common/HubSearchBar';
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
  { slug: 'optimization-2d', title: '2D OPTIMIZATION GRAPH', Icon: Opt2DIcon, courses: ['OR1', 'OR2'], keywords: ['2D', 'LP', 'IP', 'NLP', 'Feasible Region', 'Graphical Method', 'Iso-Profit', 'Corner Points', 'Contour'] },
  { slug: 'optimization-3d', title: '3D OPTIMIZATION GRAPH', Icon: Opt3DIcon, courses: ['OR1', 'OR2'], keywords: ['3D', 'LP', 'NLP', 'Surface Plot', 'Polytope', 'Paraboloid', 'Optimization'] },
  { slug: 'pert-cpm', title: 'PERT / CPM FLOWCHART', Icon: PertCpmIcon, courses: ['OR1'], keywords: ['PERT', 'CPM', 'Activity Network', 'Critical Path', 'Arrow Diagram', 'AOA', 'AON', 'Float', 'Slack', 'Project'] },
  { slug: 'network-flow', title: 'NETWORK FLOW DIAGRAM', Icon: NetFlowIcon, courses: ['OR1'], keywords: ['Network Flow', 'Max Flow', 'Min Cut', 'Shortest Path', 'Dijkstra', 'Ford-Fulkerson', 'Graph'] },
  { slug: 'decision-tree', title: 'DECISION TREE', Icon: DecTreeIcon, courses: ['OR2'], keywords: ['Decision Tree', 'EMV', 'Rollback', 'Expected Value', 'EVPI', 'Chance Node', 'Decision Node'] },
  { slug: 'markov-chain', title: 'MARKOV CHAIN DIAGRAM', Icon: MarkovVizIcon, courses: ['OR2'], keywords: ['Markov', 'State Transition', 'Steady State', 'Directed Graph', 'Stochastic'] },
  { slug: 'queueing-sim', title: 'QUEUEING SIMULATION', Icon: QueueSimIcon, courses: ['OR2'], keywords: ['Queueing', 'Queuing', 'Simulation', 'M/M/1', 'M/M/s', 'Waiting Line', 'Utilization'] },
  { slug: 'fishbone', title: 'FISHBONE DIAGRAM', Icon: FishboneIcon, courses: ['OM'], keywords: ['Fishbone', 'Ishikawa', 'Cause and Effect', '6M', 'Root Cause', '7 QC Tools'] },
  { slug: 'why-why', title: 'WHY–WHY DIAGRAM', Icon: WhyWhyIcon, courses: ['OM'], keywords: ['Why-Why', '5 Whys', 'Root Cause', 'RCA', 'Problem Solving'] },
  { slug: 'rel-chart', title: 'ACTIVITY REL CHART', Icon: RelChartIcon, courses: ['OM'], keywords: ['REL Chart', 'Activity Relationship', 'Muther', 'AEIOUX', 'Closeness Rating', 'Layout'] },
  { slug: 'facility-layout', title: 'FACILITY BLOCK DIAGRAM', Icon: LayoutVizIcon, courses: ['OM'], keywords: ['Facility Layout', 'Block Diagram', 'Department Flow', 'From-To', 'Floor Plan'] },
  { slug: 'vsm', title: 'VALUE STREAM MAPPING', Icon: VsmIcon, courses: ['OM'], keywords: ['VSM', 'Value Stream', 'Lean', 'Lead Time', 'Cycle Time', 'Takt Time', 'Kaizen', 'Process Map'] },
  { slug: 'spc-chart', title: 'SPC CONTROL CHARTS', Icon: SpcChartIcon, courses: ['OM'], keywords: ['SPC', 'Control Chart', 'Xbar', 'X-bar', 'R-Chart', 'I-MR', 'p-Chart', 'c-Chart', 'u-Chart', 'UCL', 'LCL', 'Western Electric', '7 QC Tools'] },
  { slug: 'pareto-chart', title: 'PARETO & CHECK SHEET', Icon: ParetoChartIcon, courses: ['OM'], keywords: ['Pareto', 'Check Sheet', '80/20', 'Vital Few', 'Cumulative', 'Defects', '7 QC Tools'] },
  { slug: 'qc-stats-plot', title: 'HISTOGRAM & SCATTER PLOT', Icon: QcStatsPlotIcon, courses: ['OM'], keywords: ['Histogram', 'Scatter', 'Stratification', 'Regression', 'Pearson', 'Cp', 'Cpk', 'Distribution', '7 QC Tools'] },
  { slug: 'affinity-relations', title: 'AFFINITY & RELATIONS', Icon: AffinityRelationsIcon, courses: ['OM'], keywords: ['Affinity', 'Relations Digraph', 'Interrelationship', 'New 7 QC', 'Key Drivers', 'Clusters'] },
  { slug: 'tree-pdpc', title: 'TREE & PDPC DIAGRAM', Icon: TreePdpcIcon, courses: ['OM'], keywords: ['Tree Diagram', 'PDPC', 'Process Decision Program Chart', 'Contingency', 'Countermeasure', 'New 7 QC'] },
  { slug: 'matrix-prioritization', title: 'MATRIX & PRIORITIZATION', Icon: MatrixPrioritizationIcon, courses: ['OR2', 'OM'], keywords: ['Matrix', 'QFD', 'L-Matrix', 'Prioritization', 'AHP', 'Pairwise', 'Saaty', 'Consistency Ratio', 'New 7 QC'] },
  { slug: 'sipoc-ctq', title: 'SIPOC & CTQ TREE', Icon: SipocCtqIcon, courses: ['OM'], keywords: ['SIPOC', 'CTQ', 'Critical to Quality', 'Six Sigma', 'DMAIC', 'Suppliers', 'Inputs', 'Outputs', 'Customers'] },
  { slug: 'tpm-oee', title: 'TPM OEE & 5S / SMED', Icon: TpmOeeIcon, courses: ['OM'], keywords: ['TPM', 'OEE', 'TEEP', 'Waterfall', 'Six Big Losses', 'SMED', 'Changeover', '5S', '5S Radar', 'Audit'] },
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

  const [searchQuery, setSearchQuery] = useState('');

  const { visibleModules, resultSummary } = useMemo(() => {
    const courseScoped =
      activeCourse === 'ALL'
        ? VISUAL_MODULES
        : (() => {
            const allowedSlugs = new Set(getModulesForCourse(activeCourse));
            return VISUAL_MODULES.filter((m) => allowedSlugs.has(m.slug));
          })();

    if (!searchQuery.trim()) {
      return { visibleModules: courseScoped, resultSummary: '' };
    }

    const scopedMatches = courseScoped
      .filter((item) => matchesHubQuery(item, searchQuery))
      .sort((a, b) => scoreHubQuery(b, searchQuery) - scoreHubQuery(a, searchQuery));
    if (scopedMatches.length === 0 && activeCourse !== 'ALL') {
      const allMatches = VISUAL_MODULES.filter((item) => matchesHubQuery(item, searchQuery)).sort(
        (a, b) => scoreHubQuery(b, searchQuery) - scoreHubQuery(a, searchQuery)
      );
      if (allMatches.length > 0) {
        return {
          visibleModules: allMatches,
          resultSummary: `0 in ${HUB_COURSE_LABELS[activeCourse]} · Showing ${allMatches.length} match${allMatches.length === 1 ? '' : 'es'} across ALL courses`,
        };
      }
    }

    return {
      visibleModules: scopedMatches,
      resultSummary:
        scopedMatches.length > 0
          ? `${scopedMatches.length} match${scopedMatches.length === 1 ? '' : 'es'}`
          : '',
    };
  }, [activeCourse, searchQuery]);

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

      <HubSearchBar
        value={searchQuery}
        onChange={setSearchQuery}
        placeholder="Search diagrams, QC tools, or modes (e.g. Ishikawa, 5S, AHP, I-MR, VSM)..."
        ariaLabel="Search visuals"
        resultSummary={resultSummary}
      />

      {visibleModules.length > 0 ? (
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
      ) : (
        <HubSearchEmptyState
          entityLabel="VISUALS"
          query={searchQuery}
          onClear={() => setSearchQuery('')}
        />
      )}
    </div>
  );
};

export default VisualHubPage;
