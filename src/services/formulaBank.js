/**
 * formulaBank.js
 * Curated Operations Research I, Operations Research II, and Operations Management
 * formula bank for the Home Screen terminal strip with non-repeating rotation.
 */

export const LAST_FORMULA_STORAGE_KEY = 'op_daily_last_formula_id';

export const FORMULA_BANK = [
  // ── Operations Research I (9) ──
  {
    id: 'lp-strong-duality',
    course: 'OPERATIONS RESEARCH I',
    topic: 'Simplex Strong Duality',
    formula: 'cᵀx* = bᵀy*',
    note: 'At optimality, primal and dual objective values match with zero duality gap.',
    solverRoute: '/solver/lp',
  },
  {
    id: 'sa-100-rule',
    course: 'OPERATIONS RESEARCH I',
    topic: 'Sensitivity 100% Rule',
    formula: '∑ (|Δᵢ| / Allowableᵢ) ≤ 1',
    note: 'Simultaneous RHS or objective changes preserve the current basis while their ratio sum stays ≤ 100%.',
    solverRoute: '/solver/sensitivity',
  },
  {
    id: 'ip-gomory-cut',
    course: 'OPERATIONS RESEARCH I',
    topic: 'Gomory Fractional Cut',
    formula: '∑ (aᵢⱼ − ⌊aᵢⱼ⌋) xⱼ ≥ bᵢ − ⌊bᵢ⌋',
    note: 'Separates fractional LP relaxation optima while keeping every feasible integer point intact.',
    solverRoute: '/solver/ip',
  },
  {
    id: 'tp-stepping-stone',
    course: 'OPERATIONS RESEARCH I',
    topic: 'Transportation Optimality',
    formula: '∑ sᵢ = ∑ dⱼ  ;  eᵢⱼ = cᵢⱼ − uᵢ − vⱼ ≥ 0',
    note: 'Balanced rim flows are optimal once all non-basic closed-path cost evaluators eᵢⱼ are non-negative.',
    solverRoute: '/solver/special/transportation',
  },
  {
    id: 'as-hungarian-optimality',
    course: 'OPERATIONS RESEARCH I',
    topic: 'Assignment (Hungarian Method)',
    formula: 'min ∑∑ cᵢⱼxᵢⱼ  ;  ∑ⱼ xᵢⱼ = 1,  ∑ᵢ xᵢⱼ = 1',
    note: 'Row and column reductions expose zero-cost independent assignments in O(n³) time.',
    solverRoute: '/solver/special/assignment',
  },
  {
    id: 'sr-dijkstra-relax',
    course: 'OPERATIONS RESEARCH I',
    topic: 'Shortest Route (Dijkstra Relaxation)',
    formula: 'd(v) = min[ d(v),  d(u) + w(u, v) ]  (w ≥ 0)',
    note: 'Permanently labels the nearest unsettled node and relaxes outgoing edges until the sink is reached.',
    solverRoute: '/solver/special/shortest-route',
  },
  {
    id: 'nf-max-flow-min-cut',
    course: 'OPERATIONS RESEARCH I',
    topic: 'Max-Flow Min-Cut Theorem',
    formula: 'max |f| = min c(S, T)',
    note: 'Maximum source-to-sink throughput equals the capacity of the tightest separating cut.',
    solverRoute: '/solver/special/network-flow',
  },
  {
    id: 'ps-pert-expected',
    course: 'OPERATIONS RESEARCH I',
    topic: 'PERT Expected Time & Variance',
    formula: 'tₑ = (a + 4m + b) / 6  ;  σ² = ((b − a) / 6)²',
    note: 'Beta-weighted 3-time estimate captures uncertainty across critical path project activities.',
    solverRoute: '/solver/special/project-scheduling',
  },
  {
    id: 'ps-cpm-crashing',
    course: 'OPERATIONS RESEARCH I',
    topic: 'CPM Project Crashing Slope',
    formula: 'Slope = (C_crash − C_normal) / (T_normal − T_crash)',
    note: 'Compress active critical path bottlenecks with minimum marginal direct cost per period saved.',
    solverRoute: '/solver/special/project-scheduling',
  },

  // ── Operations Research II (13) ──
  {
    id: 'dp-bellman-backward',
    course: 'OPERATIONS RESEARCH II',
    topic: 'Bellman Backward Recursion',
    formula: 'fₙ(s) = opt { c(s, x) + fₙ₊₁(x) }',
    note: 'Resolves sequential decisions from terminal stage N back to origin stage 1 via optimal substructure.',
    solverRoute: '/solver/or-2/dynamic-programming',
  },
  {
    id: 'dp-bellman-forward',
    course: 'OPERATIONS RESEARCH II',
    topic: 'Bellman Forward Recursion',
    formula: 'fₙ(s) = opt { c(x, s) + fₙ₋₁(x) }',
    note: 'Propagates cumulative optimal states forward from origin stage 1 through terminal stage N.',
    solverRoute: '/solver/or-2/dynamic-programming',
  },
  {
    id: 'qt-littles-law',
    course: 'OPERATIONS RESEARCH II',
    topic: "Little's Law",
    formula: 'Lₛ = λ · Wₛ  ;  L_q = λ · W_q',
    note: 'Relates steady-state system inventory to effective arrival rate and mean sojourn time across queues.',
    solverRoute: '/solver/or-2/queueing',
  },
  {
    id: 'qt-md1',
    course: 'OPERATIONS RESEARCH II',
    topic: 'M/D/1 Deterministic Queue',
    formula: 'L_q = ρ² / [2(1 − ρ)]',
    note: 'Eliminating service variance cuts expected single-server queue length in half vs. M/M/1.',
    solverRoute: '/solver/or-2/queueing',
  },
  {
    id: 'qt-mg1-pk',
    course: 'OPERATIONS RESEARCH II',
    topic: 'Pollaczek–Khinchine (M/G/1)',
    formula: 'L_q = (λ²σ² + ρ²) / [2(1 − ρ)]',
    note: 'Exact expected queue size increases linearly with service-time variance σ².',
    solverRoute: '/solver/or-2/queueing',
  },
  {
    id: 'qt-ggc-kingman',
    course: 'OPERATIONS RESEARCH II',
    topic: 'Kingman / Allen–Cunneen (G/G/c)',
    formula: 'W_q ≈ [(C_a² + C_s²) / 2] · W_q^(M/M/c)',
    note: 'Scales base M/M/c wait time by combined arrival and service squared coefficients of variation.',
    solverRoute: '/solver/or-2/queueing',
  },
  {
    id: 'mc-steady-state',
    course: 'OPERATIONS RESEARCH II',
    topic: 'Markov Steady-State Equilibrium',
    formula: 'π P = π  ;  ∑ πᵢ = 1',
    note: 'Long-run state probabilities stabilize at the normalized left eigenvector of transition matrix P.',
    solverRoute: '/solver/or-2/markov-chains',
  },
  {
    id: 'ic-eoq-epq',
    course: 'OPERATIONS RESEARCH II',
    topic: 'Economic Order & Production Quantity',
    formula: 'EOQ = √(2DK / h)  ;  EPQ = √(2DK / [h(1 − D/p)])',
    note: 'Balances fixed setup or ordering cost against per-unit holding cost over demand cycle length.',
    solverRoute: '/solver/or-2/inventory',
  },
  {
    id: 'dt-evpi',
    course: 'OPERATIONS RESEARCH II',
    topic: 'Expected Value of Perfect Information',
    formula: 'EVPI = EVwPI − maxᵢ EMVᵢ',
    note: 'Upper bound on what a rational decision maker should pay for an error-free state forecast.',
    solverRoute: '/solver/or-2/decision-theory',
  },
  {
    id: 'gt-minimax',
    course: 'OPERATIONS RESEARCH II',
    topic: 'Zero-Sum Minimax Equilibrium',
    formula: 'maxᵢ minⱼ aᵢⱼ ≤ v* ≤ minⱼ maxᵢ aᵢⱼ',
    note: 'Equalities indicate a pure saddle point; strict gaps require mixed-strategy LP / graphical play.',
    solverRoute: '/solver/or-2/game-theory',
  },
  {
    id: 'gp-deviational-goal',
    course: 'OPERATIONS RESEARCH II',
    topic: 'Goal Programming Deviations',
    formula: '∑ aᵢⱼxⱼ + dᵢ⁻ − dᵢ⁺ = bᵢ  ;  dᵢ⁻ · dᵢ⁺ = 0',
    note: 'Balances competing targets by minimizing weighted or preemptive under- and over-achievement deviations.',
    solverRoute: '/solver/or-2/goal-programming',
  },
  {
    id: 'nlp-kkt-lagrange',
    course: 'OPERATIONS RESEARCH II',
    topic: 'Lagrange & KKT Stationarity',
    formula: '∇f(x*) = ∑ λᵢ∇gᵢ(x*)  ;  λᵢgᵢ(x*) = 0',
    note: 'Complementary slackness ties binding constraint multipliers to stationary gradient optimality.',
    solverRoute: '/solver/or-2/nonlinear-programming',
  },
  {
    id: 'ahp-consistency-ratio',
    course: 'OPERATIONS RESEARCH II',
    topic: 'AHP Consistency Ratio (Saaty)',
    formula: 'CI = (λ_max − n) / (n − 1)  ;  CR = CI / RI < 0.10',
    note: 'Accepts pairwise comparison matrices when CR stays below 0.10, confirming transitive judgment consistency.',
    solverRoute: '/solver/ahp',
  },

  // ── Operations Management (17) ──
  {
    id: 'st-spt-wspt',
    course: 'OPERATIONS MANAGEMENT',
    topic: 'Single-Machine SPT & WSPT',
    formula: 'Sort by non-decreasing pᵢ (SPT) or pᵢ / wᵢ (WSPT)',
    note: 'Minimizes mean flow time F̄ (SPT) and weighted mean flow time ∑ wᵢFᵢ (WSPT) on one machine.',
    solverRoute: '/solver/om/scheduling-theory',
  },
  {
    id: 'st-johnsons-rule',
    course: 'OPERATIONS MANAGEMENT',
    topic: "Johnson's 2-Machine Flow Shop",
    formula: 'min(t₁, t₂) on M_1 → Front  ;  on M_2 → Back',
    note: 'Constructs a permutation schedule that minimizes total makespan C_max across two serial machines.',
    solverRoute: '/solver/om/scheduling-theory',
  },
  {
    id: 'st-critical-ratio',
    course: 'OPERATIONS MANAGEMENT',
    topic: 'Critical Ratio Dispatching (CR)',
    formula: 'CRⱼ(t) = (dⱼ − t) / pⱼ  (dispatch smallest CR)',
    note: 'Dynamically prioritizes jobs furthest behind schedule (CR < 1) relative to remaining processing time.',
    solverRoute: '/solver/om/scheduling-theory',
  },
  {
    id: 'fl-centroid',
    course: 'OPERATIONS MANAGEMENT',
    topic: 'Center of Gravity (Centroid)',
    formula: 'x* = ∑(wᵢxᵢ) / ∑wᵢ  ;  y* = ∑(wᵢyᵢ) / ∑wᵢ',
    note: 'Locates a continuous hub by weighting facility coordinates proportionally to shipment volume.',
    solverRoute: '/solver/om/facility-location',
  },
  {
    id: 'fl-rectilinear-median',
    course: 'OPERATIONS MANAGEMENT',
    topic: 'Rectilinear (L₁) Weighted Median',
    formula: 'x*, y* at smallest coord where ∑ wᵢ ≥ (∑ W) / 2',
    note: 'Separates horizontal and vertical aisle travel to minimize grid-distance material flow cost.',
    solverRoute: '/solver/om/facility-location',
  },
  {
    id: 'ly-rpw-efficiency',
    course: 'OPERATIONS MANAGEMENT',
    topic: 'Line Balancing RPW Efficiency',
    formula: 'η = [∑ tᵢ / (N · C)] × 100%  ;  Delay = 100% − η',
    note: 'Evaluates workstation utilization against cycle time C after precedence-ranked task assignment.',
    solverRoute: '/solver/om/facility-layout',
  },
  {
    id: 'fc-exp-smoothing',
    course: 'OPERATIONS MANAGEMENT',
    topic: 'Exponential Smoothing & Tracking Signal',
    formula: 'Fₜ₊₁ = αAₜ + (1 − α)Fₜ  ;  TS = CFE / MAD',
    note: 'Weights recent demand exponentially while monitoring cumulative forecast bias against control limits.',
    solverRoute: '/solver/om/forecasting',
  },
  {
    id: 'cb-npv-bcr',
    course: 'OPERATIONS MANAGEMENT',
    topic: 'Net Present Value & Benefit–Cost Ratio',
    formula: 'BCR = [PV(B) − PV(D)] / [I₀ + PV(OM) − PV(S)] ≥ 1',
    note: 'Accepts projects whose discounted net benefits outweigh net lifecycle investment and operating costs.',
    solverRoute: '/solver/om/cost-benefit',
  },
  {
    id: 'lq-oee',
    course: 'OPERATIONS MANAGEMENT',
    topic: 'Overall Equipment Effectiveness (OEE)',
    formula: 'OEE = Availability × Performance × Quality',
    note: 'Captures Six Big Losses by multiplying scheduled uptime, run speed efficiency, and first-pass quality.',
    solverRoute: '/solver/om/lean-quality',
  },
  {
    id: 'lq-takt-time',
    course: 'OPERATIONS MANAGEMENT',
    topic: 'Lean Takt Time',
    formula: 'Takt = Available Production Time / Customer Demand',
    note: 'Sets the heartbeat production pace required to synchronize manufacturing output with customer pull.',
    solverRoute: '/solver/om/lean-quality',
  },
  {
    id: 'lq-kanban',
    course: 'OPERATIONS MANAGEMENT',
    topic: 'Kanban Container Sizing',
    formula: 'N = ⌈ D · L · (1 + S) / C ⌉',
    note: 'Determines the minimum pull-loop containers needed to cover lead-time demand plus safety buffer.',
    solverRoute: '/solver/om/lean-quality',
  },
  {
    id: 'lq-cpk',
    course: 'OPERATIONS MANAGEMENT',
    topic: 'Process Capability Index (C_pk)',
    formula: 'C_pk = min[ (USL − μ)/(3σ),  (μ − LSL)/(3σ) ]',
    note: 'Measures both process centering and spread relative to the nearest engineering specification limit.',
    solverRoute: '/solver/om/lean-quality',
  },
  {
    id: 'lq-spc-limits',
    course: 'OPERATIONS MANAGEMENT',
    topic: 'SPC Control Limits (X̄–R / 3σ)',
    formula: 'UCL, LCL = CL ± 3σ  ;  X̄: X̄̄ ± A₂R̄',
    note: 'Separates common-cause process noise from assignable special-cause shifts beyond ±3σ bounds.',
    solverRoute: '/solver/om/lean-quality',
  },
  {
    id: 'ss-anova-f',
    course: 'OPERATIONS MANAGEMENT',
    topic: 'One-Way ANOVA F-Statistic',
    formula: 'F = MS_between / MS_within = [SS_{B}/(k−1)] / [SS_{W}/(N−k)]',
    note: 'Tests equality of 3+ group means; large F with p < α rejects H₀ and confirms a significant factor effect.',
    solverRoute: '/solver/om/six-sigma',
  },
  {
    id: 'ss-gage-rr',
    course: 'OPERATIONS MANAGEMENT',
    topic: 'Gage R&R Measurement Variation (%GRR)',
    formula: 'GRR = √(EV² + AV²)  ;  %GRR = 100·(GRR / TV) < 10%',
    note: 'Combines repeatability (EV) and reproducibility (AV); AIAG requires %GRR < 10% for an acceptable measurement system.',
    solverRoute: '/solver/om/six-sigma',
  },
  {
    id: 'ss-doe-effect',
    course: 'OPERATIONS MANAGEMENT',
    topic: '2ᵏ Factorial DOE Main Effect',
    formula: 'Effect_{A} = ȳ(A+) − ȳ(A−)  ;  ŷ = b₀ + ∑ bᵢxᵢ',
    note: 'Contrasts high (+1) and low (−1) factor averages to quantify main effects and two-way interactions.',
    solverRoute: '/solver/om/six-sigma',
  },
  {
    id: 'tpm-weibull',
    course: 'OPERATIONS MANAGEMENT',
    topic: 'Weibull Reliability Function',
    formula: 'R(t) = exp( −(t / η)^β )',
    note: 'Shape β < 1 models infant mortality, β ≈ 1 random failure, and β > 1 wear-out guiding preventive maintenance intervals.',
    solverRoute: '/solver/om/lean-quality',
  },
];

function persistLastFormulaId(id) {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      window.sessionStorage.setItem(LAST_FORMULA_STORAGE_KEY, id);
    }
  } catch {
    // ignore storage errors in restricted contexts
  }
}

export function getNextRandomFormula(excludeId = null) {
  const pool =
    excludeId && FORMULA_BANK.length > 1
      ? FORMULA_BANK.filter((item) => item.id !== excludeId)
      : FORMULA_BANK;
  const chosen = pool[Math.floor(Math.random() * pool.length)] || FORMULA_BANK[0];
  persistLastFormulaId(chosen.id);
  return chosen;
}

export function getInitialHomeFormula() {
  let lastId = null;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      lastId = window.sessionStorage.getItem(LAST_FORMULA_STORAGE_KEY);
    }
  } catch {
    lastId = null;
  }
  return getNextRandomFormula(lastId);
}
