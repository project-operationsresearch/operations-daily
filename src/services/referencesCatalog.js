/**
 * referencesCatalog.js
 * Curated directory of official textbooks, online optimization solvers,
 * and open academic/documentation resources for Operations Research (OR I & OR II)
 * and Operations Management (OM).
 */

export const REFERENCE_CATEGORIES = [
  { id: 'ALL', label: 'ALL' },
  { id: 'BOOKS', label: 'REFERENCE BOOKS' },
  { id: 'SOLVERS', label: 'ONLINE SOLVERS' },
  { id: 'COURSES', label: 'OPEN COURSES & DOCS' },
];

export const REFERENCE_COURSES = [
  { id: 'ALL', label: 'ALL' },
  { id: 'OR I', label: 'OR I' },
  { id: 'OR II', label: 'OR II' },
  { id: 'OM', label: 'OM' },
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

  // ─── ONLINE SOLVERS & VISUALIZERS ───
  {
    id: 'phpsimplex',
    title: 'PHPSimplex',
    authorOrOrg: 'PHPSimplex · Web Optimization Tool',
    category: 'SOLVERS',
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
    courses: ['OR I', 'OM'],
    summary:
      'Online project management calculators for PERT three-point estimates, CPM critical path and float analysis, earned value metrics, and schedule variance.',
    url: 'https://www.pmcalculators.com/',
    tags: ['PERT/CPM', 'Critical Path', 'Project Scheduling', 'Float'],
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
];

/**
 * Filters reference catalog entries by category, course, and search query.
 */
export const filterReferences = (
  catalog = REFERENCES_CATALOG,
  { category = 'ALL', course = 'ALL', query = '' } = {}
) => {
  const q = String(query || '').trim().toLowerCase();

  return catalog.filter((item) => {
    if (category && category !== 'ALL' && item.category !== category) {
      return false;
    }
    if (course && course !== 'ALL' && !item.courses.includes(course)) {
      return false;
    }
    if (!q) return true;

    const haystack = [
      item.title,
      item.authorOrOrg,
      item.summary,
      ...(item.tags || []),
      ...(item.courses || []),
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(q);
  });
};
