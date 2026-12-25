/**
 * referencesCatalog.js
 * Curated directory of official textbooks, online optimization solvers,
 * and open academic/documentation resources for Operations Research (OR I & OR II)
 * and Operations Management (OM).
 */

import { matchesSearchQuery, scoreSearchMatch } from './searchMatcher.js';

export const REFERENCE_CATEGORIES = [
  { id: 'ALL', label: 'ALL' },
  { id: 'BOOKS', label: 'REFERENCE BOOKS' },
  { id: 'SOLVERS', label: 'SOFTWARES & WEBAPPS' },
  { id: 'COURSES', label: 'OPEN COURSES & DOCS' },
];

export const REFERENCE_COURSES = [
  { id: 'ALL', label: 'ALL' },
  { id: 'OR I', label: 'OR I' },
  { id: 'OR II', label: 'OR II' },
  { id: 'OM', label: 'OM' },
  { id: 'VISUALS', label: 'VISUALS' },
];

export const REFERENCES_CATALOG = [
  // ─── REFERENCE BOOKS ───
  {
    id: 'hillier-lieberman',
    title: 'Introduction to Operations Research',
    authorOrOrg: 'Frederick S. Hillier & Gerald J. Lieberman · McGraw-Hill',
    category: 'BOOKS',
    courses: ['OR I', 'OR II'],
    summary:
      'Classic foundational textbook covering simplex LP, duality, sensitivity analysis, integer programming, network flows, dynamic programming, queueing theory, and Markov chains.',
    url: 'https://www.mheducation.com/highered/product/introduction-operations-research-hillier-lieberman/M9781260575873.html',
    tags: ['Simplex', 'LP/IP', 'Sensitivity', 'Dynamic Programming', 'Queueing', 'Markov'],
  },
  {
    id: 'taha-or',
    title: 'Operations Research: An Introduction',
    authorOrOrg: 'Hamdy A. Taha · Pearson',
    category: 'BOOKS',
    courses: ['OR I', 'OR II'],
    summary:
      'Step-by-step coverage of Big-M, Dual Simplex, Transportation, Assignment, PERT/CPM, Goal Programming, Game Theory, Decision Analysis, and stochastic models.',
    url: 'https://www.pearson.com/en-us/subject-catalog/p/operations-research-an-introduction/P200000003373',
    tags: ['Big-M', 'Transportation', 'PERT/CPM', 'Goal Programming', 'Game Theory'],
  },
  {
    id: 'winston-or',
    title: 'Operations Research: Applications and Algorithms',
    authorOrOrg: 'Wayne L. Winston · Cengage',
    category: 'BOOKS',
    courses: ['OR I', 'OR II'],
    summary:
      'Applied formulation and algorithmic reference spanning LP, Branch & Bound, Cutting Planes, Inventory models, Nonlinear Programming, KKT conditions, and queueing systems.',
    url: 'https://www.cengage.com/c/ebook-operations-research-applications-and-algorithms-4e-winston/9780357337769/',
    tags: ['Branch & Bound', 'Cutting Plane', 'Inventory', 'NLP', 'KKT'],
  },
  {
    id: 'heizer-render-munson',
    title: 'Operations Management: Sustainability and Supply Chain Management',
    authorOrOrg: 'Jay Heizer, Barry Render & Chuck Munson · Pearson',
    category: 'BOOKS',
    courses: ['OM'],
    summary:
      'Comprehensive OM text covering forecasting, facility location, process & assembly-line layout balancing, job scheduling, lean operations, TPM, and quality control.',
    url: 'https://www.pearson.com/en-us/subject-catalog/p/operations-management-sustainability-and-supply-chain-management/P200000009096',
    tags: ['Forecasting', 'Location', 'Layout', 'Scheduling', 'Lean', 'SPC'],
  },
  {
    id: 'stevenson-om',
    title: 'Operations Management',
    authorOrOrg: 'William J. Stevenson · McGraw-Hill',
    category: 'BOOKS',
    courses: ['OM'],
    summary:
      'Core production and operations management reference for aggregate planning, EOQ/EPQ inventory control, Johnson’s flow-shop rule, process capability (Cp/Cpk), and control charts.',
    url: 'https://www.mheducation.com/highered/product/operations-management-stevenson/M9781260238891.html',
    tags: ['Aggregate Planning', 'Scheduling', 'Capability', 'Kanban', 'OEE'],
  },
  {
    id: 'blank-tarquin',
    title: 'Engineering Economy',
    authorOrOrg: 'Leland Blank & Anthony Tarquin · McGraw-Hill',
    category: 'BOOKS',
    courses: ['OM'],
    summary:
      'Standard engineering economics reference for time-value-of-money, NPV/PW, Annual Worth, Rate of Return (IRR), Benefit–Cost Ratio (BCR), incremental ΔB/ΔC, and sensitivity analysis.',
    url: 'https://www.mheducation.com/highered/product/engineering-economy-blank-tarquin/M9781260083255.html',
    tags: ['NPV', 'IRR', 'BCR', 'Payback', 'Cost-Benefit'],
  },
  {
    id: 'boyd-vandenberghe',
    title: 'Convex Optimization (Open Edition)',
    authorOrOrg: 'Stephen Boyd & Lieven Vandenberghe · Stanford University',
    category: 'BOOKS',
    courses: ['OR II'],
    summary:
      'Free open-access textbook on convex sets, quadratic & nonlinear optimization, Lagrangian duality, KKT optimality conditions, and interior-point methods.',
    url: 'https://web.stanford.edu/~boyd/cvxbook/',
    tags: ['Convexity', 'Lagrange', 'KKT', 'Nonlinear Programming', 'Open Access'],
  },
  {
    id: 'vanderbei-lp',
    title: 'Linear Programming: Foundations and Extensions',
    authorOrOrg: 'Robert J. Vanderbei · Princeton University',
    category: 'BOOKS',
    courses: ['OR I'],
    summary:
      'Rigorous treatment of simplex geometry, primal-dual theory, sensitivity analysis, network simplex, and integer formulations hosted on the author’s Princeton book page.',
    url: 'https://vanderbei.princeton.edu/LPbook/',
    tags: ['Simplex', 'Duality', 'Sensitivity', 'Network Flow'],
  },
  {
    id: 'rother-shook-vsm',
    title: 'Learning to See',
    authorOrOrg: 'Mike Rother & John Shook · Lean Enterprise Institute',
    category: 'BOOKS',
    courses: ['OM', 'VISUALS'],
    summary:
      'Canonical Value Stream Mapping (VSM) workbook covering Takt time, Pacemaker, Heijunka, Supermarkets, and Current/Future-State mapping.',
    url: 'https://books.google.com/books?vid=ISBN9780966784305',
    tags: ['VSM', 'Takt Time', 'Heijunka', 'Supermarket', 'Lean'],
  },
  {
    id: 'tompkins-facilities-planning',
    title: 'Facilities Planning',
    authorOrOrg: 'James A. Tompkins, John A. White, Yavuz A. Bozer & J. M. A. Tanchoco · Wiley',
    category: 'BOOKS',
    courses: ['OM', 'VISUALS'],
    summary:
      'Industrial Engineering standard for Muther Activity Relationship (REL) Charts, Systematic Layout Planning (SLP), From–To charts, and CRAFT layout optimization.',
    url: 'https://www.wiley.com/en-us/Facilities+Planning%2C+4th+Edition-p-9780470444047',
    tags: ['REL Chart', 'SLP', 'CRAFT', 'From-To', 'Facility Layout'],
  },
  {
    id: 'hopp-spearman-factory-physics',
    title: 'Factory Physics',
    authorOrOrg: 'Wallace J. Hopp & Mark L. Spearman · Waveland Press',
    category: 'BOOKS',
    courses: ['OR II', 'OM'],
    summary:
      'Connects queueing theory (Little’s Law, Kingman’s VUT equation) with WIP, lead time, bottlenecks, and Lean pull/CONWIP systems.',
    url: 'https://www.waveland.com/browse.php?t=608',
    tags: ['Factory Physics', 'Queueing', 'WIP', 'CONWIP', 'Lead Time'],
  },
  {
    id: 'montgomery-sqc',
    title: 'Introduction to Statistical Quality Control',
    authorOrOrg: 'Douglas C. Montgomery · Wiley',
    category: 'BOOKS',
    courses: ['OM', 'VISUALS'],
    summary:
      'Authoritative textbook covering Six Sigma DMAIC, SPC control charts (X̄–R, I–MR, p, c, u), process capability (Cp/Cpk, Pp/Ppk), Gage R&R measurement system analysis, ANOVA, and factorial DOE.',
    url: 'https://www.wiley.com/en-us/Introduction+to+Statistical+Quality+Control%2C+8th+Edition-p-9781119399308',
    tags: ['Six Sigma', 'SPC', 'I-MR', 'u-Chart', 'Gage R&R', 'ANOVA', 'DOE'],
  },
  {
    id: 'tague-quality-toolbox',
    title: 'The Quality Toolbox',
    authorOrOrg: 'Nancy R. Tague · ASQ Quality Press',
    category: 'BOOKS',
    courses: ['OM', 'VISUALS'],
    summary:
      'Comprehensive handbook covering both the 7 Basic QC Tools (Fishbone, Pareto, SPC, Histogram, Scatter, Check Sheet) and the New 7 Management & Planning Tools (Affinity, Relations Digraph, Tree, Matrix, Prioritization, PDPC, Activity Network).',
    url: 'https://books.google.com/books?vid=ISBN9780873896399',
    tags: ['New 7 QC', '7 QC Tools', 'Affinity', 'PDPC', 'Matrix', 'Fishbone'],
  },
  {
    id: 'mizuno-new-7-qc',
    title: 'Management for Quality Improvement: The 7 New QC Tools',
    authorOrOrg: 'Shigeru Mizuno · Productivity Press',
    category: 'BOOKS',
    courses: ['OM', 'VISUALS'],
    summary:
      'Foundational reference defining the Seven Management and Planning Tools—Affinity Diagrams, Interrelationship Digraphs, Tree Diagrams, Matrix & Prioritization Grids, PDPC, and Arrow Diagrams.',
    url: 'https://www.routledge.com/Management-for-Quality-Improvement-The-7-New-QC-Tools/Mizuno/p/book/9780915299294',
    tags: ['New 7 QC', 'Affinity', 'Relations', 'Tree', 'PDPC', 'Prioritization'],
  },
  {
    id: 'hyndman-fpp3',
    title: 'Forecasting: Principles and Practice (FPP3 — Open Edition)',
    authorOrOrg: 'Rob J. Hyndman & George Athanasopoulos · OTexts',
    category: 'BOOKS',
    courses: ['OM'],
    summary:
      'Free open-access textbook covering moving averages, single and Holt exponential smoothing, multiplicative seasonality, regression forecasting, and error/bias accuracy metrics (MAD, MSE, RMSE, MAPE).',
    url: 'https://otexts.com/fpp3/',
    tags: ['Forecasting', 'Exponential Smoothing', 'Seasonality', 'MAPE', 'Open Access'],
  },
  {
    id: 'pinedo-scheduling',
    title: 'Scheduling: Theory, Algorithms, and Systems',
    authorOrOrg: 'Michael L. Pinedo · Springer',
    category: 'BOOKS',
    courses: ['OM', 'OR I'],
    summary:
      'Canonical textbook for deterministic and stochastic scheduling—SPT, EDD, WSPT, Moore–Hodgson minimum tardy jobs, Johnson’s flow-shop rule, and parallel-machine LPT heuristics.',
    url: 'https://books.google.com/books?vid=ISBN9783031059216',
    tags: ['Scheduling', 'SPT/EDD', 'Moore-Hodgson', 'Johnson Rule', 'LPT'],
  },
  {
    id: 'clemen-reilly-decisions',
    title: 'Making Hard Decisions',
    authorOrOrg: 'Robert T. Clemen & Terence Reilly · Cengage',
    category: 'BOOKS',
    courses: ['OR II', 'VISUALS'],
    summary:
      'Standard decision-analysis reference covering decision trees, expected monetary value (EMV), expected opportunity loss (EOL), EVPI, and decision-making under risk and uncertainty.',
    url: 'https://www.cengage.com/c/making-hard-decisions-with-decisiontools-3e-clemen-reilly/9780538797573/',
    tags: ['Decision Tree', 'EMV', 'EVPI', 'Risk', 'Uncertainty'],
  },
  {
    id: 'ahuja-network-flows',
    title: 'Network Flows: Theory, Algorithms, and Applications',
    authorOrOrg: 'Ravindra K. Ahuja, Thomas L. Magnanti & James B. Orlin · Pearson',
    category: 'BOOKS',
    courses: ['OR I', 'VISUALS'],
    summary:
      'Authoritative text on shortest paths (Dijkstra), maximum flow / minimum cut (Ford–Fulkerson & Edmonds–Karp), transportation, assignment, and minimum-cost network flow algorithms.',
    url: 'https://www.pearson.com/en-us/subject-catalog/p/network-flows-theory-algorithms-and-applications/P200000003715/9780136175490',
    tags: ['Network Flow', 'Dijkstra', 'Max Flow', 'Transportation', 'Assignment'],
  },
  {
    id: 'shortle-gross-queueing',
    title: 'Fundamentals of Queueing Theory',
    authorOrOrg: 'John F. Shortle, James M. Thompson, Donald Gross & Carl M. Harris · Wiley',
    category: 'BOOKS',
    courses: ['OR II'],
    summary:
      'Comprehensive reference for Markovian (M/M/1, M/M/s, M/M/1/K, M/M/s/K), deterministic (M/D/1), Pollaczek–Khinchine (M/G/1), Erlang-k, and G/G/c queueing systems.',
    url: 'https://www.wiley.com/en-us/Fundamentals+of+Queueing+Theory%2C+5th+Edition-p-9781118943526',
    tags: ['Queueing', 'M/M/s', 'M/G/1', 'Erlang', 'G/G/c'],
  },
  {
    id: 'saaty-ahp',
    title: 'Decision Making for Leaders: The Analytic Hierarchy Process for Decisions in a Complex World',
    authorOrOrg: 'Thomas L. Saaty · RWS Publications',
    category: 'BOOKS',
    courses: ['OR II', 'OM', 'VISUALS'],
    summary:
      'Definitive guide to the Analytic Hierarchy Process (AHP), Saaty 1–9 fundamental pairwise comparison scale, eigenvector priority derivation, consistency ratios (CR < 0.10), and hierarchy synthesis.',
    url: 'https://www.rwspublications.com/books/ahp/decision-making-for-leaders/',
    tags: ['AHP', 'Pairwise Comparison', 'Saaty Scale', 'Consistency Ratio', 'Prioritization'],
  },
  {
    id: 'nakajima-tpm',
    title: 'Introduction to TPM: Total Productive Maintenance',
    authorOrOrg: 'Seiichi Nakajima · Productivity Press / Routledge',
    category: 'BOOKS',
    courses: ['OM', 'VISUALS'],
    summary:
      'Foundational TPM reference introducing Overall Equipment Effectiveness (OEE), Six Big Losses, autonomous & preventive maintenance, SMED quick changeovers, and 5S workplace standardization.',
    url: 'https://www.routledge.com/search?kw=Nakajima+TPM',
    tags: ['TPM', 'OEE', 'Six Big Losses', 'SMED', '5S', 'Preventive Maintenance'],
  },

  // ─── ONLINE SOLVERS & VISUALIZERS ───
  {
    id: 'phpsimplex',
    title: 'PHPSimplex',
    authorOrOrg: 'PHPSimplex · Web Optimization Tool',
    category: 'SOLVERS',
    platform: 'WEB',
    courses: ['OR I'],
    summary:
      'Interactive web solver for two-phase Simplex, Big-M, and 2-variable graphical linear programming with tableau-by-tableau verification.',
    url: 'https://www.phpsimplex.com/en/',
    tags: ['Simplex', 'Graphical LP', 'Two-Phase', 'Tableaus'],
  },
  {
    id: 'atozmath-or',
    title: 'ATOZMath — Operations Research',
    authorOrOrg: 'ATOZMath · Step-by-Step Calculators',
    category: 'SOLVERS',
    platform: 'WEB',
    courses: ['OR I', 'OR II'],
    summary:
      'Step-by-step online calculators covering Simplex, Dual Simplex, Transportation (NWCM/VAM), Assignment, Game Theory, PERT/CPM, and Queueing.',
    url: 'https://atozmath.com/default.aspx?q=or',
    tags: ['Simplex', 'Transportation', 'Assignment', 'Game Theory', 'PERT/CPM'],
  },
  {
    id: 'neos-server',
    title: 'NEOS Server',
    authorOrOrg: 'University of Wisconsin–Madison · Optimization Service',
    category: 'SOLVERS',
    platform: 'WEB',
    courses: ['OR I', 'OR II'],
    summary:
      'Free internet-based service for solving large-scale LP, MILP, nonlinear, and stochastic optimization problems with state-of-the-art academic and commercial solvers.',
    url: 'https://neos-server.org/neos/',
    tags: ['LP', 'MILP', 'NLP', 'AMPL', 'GAMS'],
  },
  {
    id: 'desmos',
    title: 'Desmos Graphing Calculator',
    authorOrOrg: 'Desmos · Interactive Geometry & Plotting',
    category: 'SOLVERS',
    platform: 'WEB',
    courses: ['OR I', 'OR II'],
    summary:
      'Fast browser-based graphing tool ideal for plotting 2D LP feasible regions, half-space inequalities, iso-profit lines, and parabolic/quadratic curves.',
    url: 'https://www.desmos.com/calculator',
    tags: ['Feasible Region', '2D Plotting', 'Inequalities', 'Parabolic'],
  },
  {
    id: 'wolframalpha',
    title: 'Wolfram|Alpha',
    authorOrOrg: 'Wolfram Research · Computational Knowledge Engine',
    category: 'SOLVERS',
    platform: 'WEB',
    courses: ['OR I', 'OR II', 'OM'],
    summary:
      'Symbolic and numeric computation engine for linear optimization, matrix powers, steady-state Markov eigenvectors, derivatives, Lagrange multipliers, and statistics.',
    url: 'https://www.wolframalpha.com/',
    tags: ['Calculus', 'Matrix', 'Lagrange', 'Eigenvalues', 'Statistics'],
  },
  {
    id: 'graph-online',
    title: 'Graph Online',
    authorOrOrg: 'Graph Online · Network & Graph Visualizer',
    category: 'SOLVERS',
    platform: 'WEB',
    courses: ['OR I', 'OR II'],
    summary:
      'Interactive browser canvas to construct directed/weighted graphs and visualize shortest paths, maximum flows, spanning trees, and stagecoach networks.',
    url: 'https://graphonline.top/en/',
    tags: ['Shortest Path', 'Dijkstra', 'Max Flow', 'Graphs', 'Stagecoach'],
  },
  {
    id: 'minitab',
    title: 'Minitab',
    authorOrOrg: 'Minitab · Statistical & Quality Software',
    category: 'SOLVERS',
    platform: 'DESKTOP',
    courses: ['OM', 'OR II'],
    summary:
      'Industry-standard statistical and Six Sigma software for SPC control charts, process capability (Cp/Cpk), regression, time-series forecasting, and reliability analysis.',
    url: 'https://www.minitab.com/',
    tags: ['SPC', 'Capability', 'Six Sigma', 'Forecasting', 'Statistics'],
  },
  {
    id: 'pom-qm',
    title: 'POM-QM for Windows',
    authorOrOrg: 'Howard J. Weiss · Pearson Education',
    category: 'SOLVERS',
    platform: 'DESKTOP',
    courses: ['OR I', 'OR II', 'OM'],
    summary:
      'Classic academic decision-sciences and operations management software covering LP/IP, transportation, assignment, PERT/CPM, queueing, inventory, scheduling, layout, and forecasting.',
    url: 'https://www.pearson.com/en-us/subject-catalog/p/pom-qm-for-windows/P200000006019',
    tags: ['LP/IP', 'PERT/CPM', 'Queueing', 'Inventory', 'Scheduling'],
  },
  {
    id: 'warteschlangensimulator',
    title: 'Warteschlangensimulator',
    authorOrOrg: 'Alexander Herzog · Open-Source Queueing Simulator',
    category: 'SOLVERS',
    platform: 'DESKTOP',
    courses: ['OR II'],
    summary:
      'Open-source queueing theory calculator and discrete-event simulator supporting M/M/1, M/M/s, M/G/1, G/G/c, Erlang distributions, and visual queueing network models.',
    url: 'https://a-herzog.github.io/Warteschlangensimulator/',
    tags: ['Queueing', 'M/M/s', 'Simulation', 'Erlang', 'Open Source'],
  },
  {
    id: 'emathhelp',
    title: 'eMathHelp',
    authorOrOrg: 'eMathHelp · Step-by-Step Math & LP Calculators',
    category: 'SOLVERS',
    platform: 'WEB',
    courses: ['OR I', 'OR II'],
    summary:
      'Free step-by-step web calculators for Simplex, Big-M, and Two-Phase linear programming alongside matrix algebra, derivatives, and multivariable optimization tools.',
    url: 'https://www.emathhelp.net/calculators/linear-programming/simplex-calculator/',
    tags: ['Simplex', 'Big-M', 'Two-Phase', 'Matrices', 'Calculus'],
  },
  {
    id: 'pmcalculators',
    title: 'PMCalculators',
    authorOrOrg: 'PMCalculators · Project Management Calculators',
    category: 'SOLVERS',
    platform: 'WEB',
    courses: ['OR I', 'OM'],
    summary:
      'Online project management calculators for PERT three-point estimates, CPM critical path and float analysis, earned value metrics, and schedule variance.',
    url: 'https://www.pmcalculators.com/',
    tags: ['PERT/CPM', 'Critical Path', 'Project Scheduling', 'Float'],
  },
  {
    id: 'geogebra-3d',
    title: 'GeoGebra 3D Calculator',
    authorOrOrg: 'GeoGebra',
    category: 'SOLVERS',
    platform: 'WEB',
    courses: ['OR I', 'OR II', 'VISUALS'],
    summary:
      'Interactive 3D graphing calculator for plotting 3D LP polytopes, half-space planes, and 3D nonlinear optimization surfaces.',
    url: 'https://www.geogebra.org/3d',
    tags: ['3D Graphing', 'Polytope', 'NLP Surface', '3D Optimization'],
  },
  {
    id: 'visualgo',
    title: 'VisuAlgo',
    authorOrOrg: 'National University of Singapore',
    category: 'SOLVERS',
    platform: 'WEB',
    courses: ['OR I', 'VISUALS'],
    summary:
      'Step-by-step interactive algorithm animations for Dijkstra’s Shortest Path, Max-Flow/Min-Cut, and graph traversals.',
    url: 'https://visualgo.net/',
    tags: ['Dijkstra', 'Max Flow', 'Min Cut', 'Graph Algorithms'],
  },
  {
    id: 'google-or-tools',
    title: 'Google OR-Tools',
    authorOrOrg: 'Google · Open-Source Optimization Suite',
    category: 'COURSES',
    courses: ['OR I', 'OR II', 'OM'],
    summary:
      'Open-source optimization library and guides for LP, MIP, Assignment, Network Flows, Routing, and CP-SAT Scheduling.',
    url: 'https://developers.google.com/optimization',
    tags: ['LP/MIP', 'Network Flows', 'Routing', 'CP-SAT', 'Scheduling'],
  },
  {
    id: 'diagrams-net',
    title: 'diagrams.net (draw.io)',
    authorOrOrg: 'JGraph · Free Open-Source Diagramming',
    category: 'SOLVERS',
    platform: 'WEB',
    courses: ['OR I', 'OM', 'VISUALS'],
    summary:
      'Free browser diagram editor with built-in shape libraries for Value Stream Mapping, Flowcharts, Fishbone (Ishikawa), Decision Trees, and Facility Layouts.',
    url: 'https://app.diagrams.net/',
    tags: ['VSM', 'Fishbone', 'Decision Tree', 'Flowchart', 'Layout'],
  },
  {
    id: 'visual-paradigm-vsm',
    title: 'Visual Paradigm Online — VSM & Diagram Suite',
    authorOrOrg: 'Visual Paradigm',
    category: 'SOLVERS',
    platform: 'WEB',
    courses: ['OM', 'VISUALS'],
    summary:
      'Online Value Stream Mapping, PERT/CPM flowchart, Fishbone, and Lean diagramming templates.',
    url: 'https://online.visual-paradigm.com/diagrams/features/value-stream-mapping-software/',
    tags: ['VSM', 'PERT/CPM', 'Fishbone', 'Lean Templates'],
  },
  {
    id: 'mermaid-live',
    title: 'Mermaid Live Editor',
    authorOrOrg: 'Mermaid.js · Text-to-Diagram Visualizer',
    category: 'SOLVERS',
    platform: 'WEB',
    courses: ['OR I', 'OR II', 'OM', 'VISUALS'],
    summary:
      'Browser-based live renderer for Flowcharts, Gantt/PERT schedules, Markov state diagrams, and Decision Trees.',
    url: 'https://mermaid.live/',
    tags: ['Flowchart', 'Gantt', 'Markov', 'Decision Tree'],
  },
  {
    id: 'lucidchart',
    title: 'Lucidchart',
    authorOrOrg: 'Lucid Software · Process & QC Diagramming',
    category: 'SOLVERS',
    platform: 'WEB',
    courses: ['OM', 'VISUALS'],
    summary:
      'Collaborative web diagramming tool with templates for Value Stream Maps, Flowcharts, Fishbone/5 Whys, and SIPOC.',
    url: 'https://www.lucidchart.com/',
    tags: ['VSM', '5 Whys', 'Fishbone', 'SIPOC', 'Process Map'],
  },
  {
    id: 'qi-macros',
    title: 'QI Macros — 7 Basic QC Tools & Lean Templates',
    authorOrOrg: 'KnowWare International',
    category: 'SOLVERS',
    platform: 'DESKTOP',
    courses: ['OM', 'VISUALS'],
    summary:
      'Visual references and templates for Fishbone/Ishikawa diagrams, Pareto charts, SPC Control Charts, Histograms, Scatter plots, and Value Stream Maps.',
    url: 'https://www.qimacros.com/quality-tools/',
    tags: ['7 QC Tools', 'Fishbone', 'Pareto', 'Control Charts', 'VSM'],
  },
  {
    id: 'silverdecisions',
    title: 'SilverDecisions',
    authorOrOrg: 'SilverDecisions · Open-Source Decision Tree Tool',
    category: 'SOLVERS',
    platform: 'WEB',
    courses: ['OR II', 'VISUALS'],
    summary:
      'Free open-source browser editor for building and solving decision trees with automatic rollback expected value (EMV) evaluation and sensitivity checks.',
    url: 'https://silverdecisions.pl/',
    tags: ['Decision Tree', 'EMV', 'Rollback', 'Open Source'],
  },
  {
    id: 'gambit-game-theory',
    title: 'Gambit',
    authorOrOrg: 'The Gambit Project · Open-Source Game Theory Software',
    category: 'SOLVERS',
    platform: 'DESKTOP',
    courses: ['OR II'],
    summary:
      'Open-source software suite for analyzing finite normal-form and extensive-form games, iterated dominance reduction, saddle points, and mixed-strategy Nash equilibria.',
    url: 'https://www.gambit-project.org/',
    tags: ['Game Theory', 'Nash Equilibrium', 'Mixed Strategy', 'Dominance'],
  },
  {
    id: 'setosa-markov',
    title: 'Markov Chains — Explained Visually (Setosa)',
    authorOrOrg: 'Victor Powell & Lewis Lehe · Explained Visually',
    category: 'SOLVERS',
    platform: 'WEB',
    courses: ['OR II', 'VISUALS'],
    summary:
      'Interactive browser visualizer demonstrating Markov state transition matrices, live state-hopping animations, and convergence to steady-state distributions.',
    url: 'https://setosa.io/ev/markov-chains/',
    tags: ['Markov Chains', 'Transition Matrix', 'Steady State', 'Interactive'],
  },
  {
    id: 'miro',
    title: 'Miro',
    authorOrOrg: 'Miro · Collaborative Visual Workspace',
    category: 'SOLVERS',
    platform: 'WEB',
    courses: ['OM', 'VISUALS'],
    summary:
      'Online collaborative whiteboard featuring templates for Affinity Diagrams, Prioritization Matrices, Tree/PDPC contingency boards, Fishbone diagrams, and Value Stream Maps.',
    url: 'https://miro.com/',
    tags: ['Affinity', 'Prioritization', 'PDPC', 'VSM', 'Whiteboard'],
  },

  // ─── OPEN COURSES & LIBRARIES ───
  {
    id: 'mit-ocw-15053',
    title: 'MIT OCW 15.053 — Optimization Methods in Management Science',
    authorOrOrg: 'MIT OpenCourseWare · Prof. James Orlin',
    category: 'COURSES',
    courses: ['OR I', 'OR II'],
    summary:
      'Complete open lecture notes, slides, and practice problems covering LP, duality, sensitivity analysis, network flows, integer programming, and dynamic programming.',
    url: 'https://ocw.mit.edu/courses/15-053-optimization-methods-in-management-science-spring-2013/',
    tags: ['Lecture Notes', 'LP', 'Duality', 'Network Flows', 'IP', 'DP'],
  },
  {
    id: 'scipy-optimize',
    title: 'SciPy scipy.optimize Documentation',
    authorOrOrg: 'SciPy Community · Scientific Python Reference',
    category: 'COURSES',
    courses: ['OR I', 'OR II'],
    summary:
      'Official Python API reference for linprog (HiGHS), milp, linear_sum_assignment, minimize (SLSQP/trust-constr), and root/optimization solvers.',
    url: 'https://docs.scipy.org/doc/scipy/reference/optimize.html',
    tags: ['Python', 'linprog', 'MILP', 'Assignment', 'Nonlinear'],
  },
  {
    id: 'pulp-docs',
    title: 'PuLP — Linear Programming in Python',
    authorOrOrg: 'COIN-OR Foundation · Modeling Library Docs',
    category: 'COURSES',
    courses: ['OR I', 'OR II'],
    summary:
      'Official documentation and modeling tutorials for formulating LP and integer optimization models in Python using CBC, GLPK, and HiGHS.',
    url: 'https://coin-or.github.io/pulp/',
    tags: ['Python', 'COIN-OR', 'LP Modeling', 'Integer Programming'],
  },
  {
    id: 'nist-pmc-quality-tools',
    title: 'NIST/SEMATECH — Process & Product Monitoring and Control',
    authorOrOrg: 'NIST · Statistical Quality Control Handbook (Ch. 6)',
    category: 'COURSES',
    courses: ['OM', 'VISUALS'],
    summary:
      'Open public-domain handbook chapter covering statistical process control (SPC) charts, process capability (Cp/Cpk), control-limit derivations, and quality monitoring tools.',
    url: 'https://www.itl.nist.gov/div898/handbook/pmc/pmc.htm',
    tags: ['SPC', 'Control Charts', 'Capability', 'Quality', 'NIST', 'Open Access'],
  },
  {
    id: 'lei-lean-lexicon',
    title: 'Lean Enterprise Institute — Lean Lexicon',
    authorOrOrg: 'Lean Enterprise Institute',
    category: 'COURSES',
    courses: ['OM', 'VISUALS'],
    summary:
      'Canonical glossary of Lean and VSM terminology (Takt Time, Kaizen Burst, Kanban, Heijunka, Supermarket, Lead Time, PCE).',
    url: 'https://books.google.com/books?vid=ISBN0966784367',
    tags: ['Lean Lexicon', 'Takt Time', 'Kanban', 'Heijunka', 'VSM'],
  },
  {
    id: 'nist-sematech-handbook',
    title: 'NIST/SEMATECH e-Handbook of Statistical Methods',
    authorOrOrg: 'NIST',
    category: 'COURSES',
    courses: ['OM', 'OR II'],
    summary:
      'Public-domain engineering statistics reference covering SPC control charts, process capability, forecasting/smoothing, and experimental design.',
    url: 'https://www.itl.nist.gov/div898/handbook/',
    tags: ['SPC', 'Capability', 'Forecasting', 'Statistics', 'NIST'],
  },
  {
    id: 'mit-ocw-6041',
    title: 'MIT OCW 6.041 — Probabilistic Systems Analysis & Applied Probability',
    authorOrOrg: 'MIT OpenCourseWare',
    category: 'COURSES',
    courses: ['OR II'],
    summary:
      'Open lectures and notes covering Markov chains, steady-state/absorbing states, Poisson processes, and queueing theory.',
    url: 'https://ocw.mit.edu/courses/6-041-probabilistic-systems-analysis-and-applied-probability-fall-2010/',
    tags: ['Markov Chains', 'Poisson', 'Queueing', 'MIT OCW'],
  },
  {
    id: 'simpy-docs',
    title: 'SimPy Documentation',
    authorOrOrg: 'SimPy Community · Python Discrete-Event Simulation',
    category: 'COURSES',
    courses: ['OR II', 'OM', 'VISUALS'],
    summary:
      'Official documentation for building discrete-event queueing and manufacturing system simulations in Python.',
    url: 'https://simpy.readthedocs.io/',
    tags: ['Python', 'Discrete-Event', 'Queueing Sim', 'Simulation'],
  },
  {
    id: 'cvxpy-docs',
    title: 'CVXPY Documentation',
    authorOrOrg: 'Stanford CVX Group · Python Convex Optimization',
    category: 'COURSES',
    courses: ['OR I', 'OR II'],
    summary:
      'Official documentation for modeling linear, quadratic, nonlinear convex, integer, and goal optimization problems in Python—complementing PuLP and SciPy.',
    url: 'https://www.cvxpy.org/',
    tags: ['Python', 'Convex Optimization', 'NLP', 'Quadratic', 'Modeling'],
  },
];

/**
 * Filters reference catalog entries by category, course, and search query.
 */
export const filterReferences = (
  catalog = REFERENCES_CATALOG,
  { category = 'ALL', course = 'ALL', query = '' } = {}
) => {
  const hasQuery = String(query || '').trim().length > 0;

  const getFields = (item) => {
    const platformLabel =
      item.platform === 'WEB' ? 'web app' : item.platform === 'DESKTOP' ? 'desktop' : '';
    return [
      item.title,
      item.authorOrOrg,
      item.summary,
      item.platform || '',
      platformLabel,
      ...(item.tags || []),
      ...(item.courses || []),
    ];
  };

  const matched = catalog.filter((item) => {
    if (category && category !== 'ALL' && item.category !== category) {
      return false;
    }
    if (course && course !== 'ALL' && !item.courses.includes(course)) {
      return false;
    }
    if (!hasQuery) return true;

    return matchesSearchQuery(getFields(item), query);
  });

  if (!hasQuery) return matched;

  return matched.sort(
    (a, b) => scoreSearchMatch(getFields(b), query) - scoreSearchMatch(getFields(a), query)
  );
};
