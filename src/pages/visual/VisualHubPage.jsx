import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../../components/layout/Navbar';
import Window from '../../components/layout/Window';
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
} from '../../components/common/RetroIcons';

const VISUAL_MODULES = [
  { slug: 'optimization-2d', title: '2D OPTIMIZATION GRAPH', category: 'OR', Icon: Opt2DIcon },
  { slug: 'optimization-3d', title: '3D OPTIMIZATION GRAPH', category: 'OR', Icon: Opt3DIcon },
  { slug: 'pert-cpm', title: 'PERT / CPM FLOWCHART', category: 'OR', Icon: PertCpmIcon },
  { slug: 'network-flow', title: 'NETWORK FLOW DIAGRAM', category: 'OR', Icon: NetFlowIcon },
  { slug: 'decision-tree', title: 'DECISION TREE', category: 'STOCHASTIC', Icon: DecTreeIcon },
  { slug: 'markov-chain', title: 'MARKOV CHAIN DIAGRAM', category: 'STOCHASTIC', Icon: MarkovVizIcon },
  { slug: 'queueing-sim', title: 'QUEUEING SIMULATION', category: 'STOCHASTIC', Icon: QueueSimIcon },
  { slug: 'fishbone', title: 'FISHBONE DIAGRAM', category: 'OM & IE', Icon: FishboneIcon },
  { slug: 'why-why', title: 'WHY–WHY DIAGRAM', category: 'OM & IE', Icon: WhyWhyIcon },
  { slug: 'rel-chart', title: 'ACTIVITY REL CHART', category: 'OM & IE', Icon: RelChartIcon },
  { slug: 'facility-layout', title: 'FACILITY BLOCK DIAGRAM', category: 'OM & IE', Icon: LayoutVizIcon },
  { slug: 'vsm', title: 'VALUE STREAM MAPPING', category: 'OM & IE', Icon: VsmIcon },
];

const CATEGORY_FILTERS = [
  { id: 'ALL', label: 'ALL (12)' },
  { id: 'OR', label: 'OR (4)' },
  { id: 'STOCHASTIC', label: 'STOCHASTIC (3)' },
  { id: 'OM & IE', label: 'OM & IE (5)' },
];

/**
 * VisualHubPage (/visual)
 * Unified 12-card Visual Studio hub with category filter chips.
 */
const VisualHubPage = () => {
  const navigate = useNavigate();
  const [activeCategory, setActiveCategory] = useState('ALL');

  const visibleModules = useMemo(() => {
    if (activeCategory === 'ALL') return VISUAL_MODULES;
    return VISUAL_MODULES.filter((m) => m.category === activeCategory);
  }, [activeCategory]);

  return (
    <div className="visual-hub-wrapper">
      <Navbar backTo="/" label="RETURN TO MAIN SYSTEM" />

      <div className="visual-filter-bar" role="tablist" aria-label="Visual module categories">
        {CATEGORY_FILTERS.map((cat) => {
          const isActive = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveCategory(cat.id)}
              className={`visual-filter-chip ${isActive ? 'is-active' : ''}`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      <div className="visual-hub-grid">
        {visibleModules.map(({ slug, title, Icon }) => (
          <Window
            key={slug}
            title={title}
            svgIcon={<Icon />}
            onClick={() => navigate(`/visual/${slug}`)}
            altText={title}
          />
        ))}
      </div>
    </div>
  );
};

export default VisualHubPage;
