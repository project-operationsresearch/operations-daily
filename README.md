# Operations Daily (v4.3.0)

An educational and professional Operations Research suite engineered with dual high-contrast **Dark Retro-Cyberpunk** and **Light Terminal** themes, exact rational arithmetic, deterministic daily challenges, full portrait & landscape mobile responsiveness, and optional Google Cloud Sync via Firebase.

---

## Core Modules

### 1. Home Hub & Multi-Course Hub (`OR I`, `OR II`, `OM`)
* **Home Navigation (4 Cards + Top-Right Settings) & Persistent Formula Spotlight:** **Solver**, **Daily Challenge**, **History**, and **Visuals** (`/visuals` — 18-module interactive Visuals & Simulation suite) on the Home grid, with a compact **Settings** gear icon pinned opposite the return arrow in the top-right corner, paired with a borderless **Formula Spotlight** (`formulaBank.js`) beneath `VERSION 4.3.0` that stays constant across menus and rotates to a new equation whenever returning to Home (`/`).
* **OR I (Active):** Full suite of deterministic linear, integer, sensitivity, and network/scheduling optimization engines.
* **OR II (Active):** Full suite of stochastic, multi-stage, game-theoretic, goal, and nonlinear/parabolic optimization engines.
* **OM — Operations Management (Active):** Balanced 6-module production & operations suite for Scheduling Theory, Facility Location, Facility Layout & Line Balancing, Forecasting & Aggregate Planning, Cost–Benefit Analysis, and Lean, Total Productive Maintenance & Quality.

### 2. Optimization Solvers (`Given > Solution Steps > Final Answer`)
* **Linear Programming (LP):** Big M, Dual Simplex, and Simplex Duality with step-by-step canonical tableaus, positive minimum ratio selection, elementary row operation derivations, and JSON/CSV export.
* **Integer Programming (IP):** Cutting Plane (Gomory's Fractional Cut) and Branch & Bound with branching node tracking and exact rational arithmetic.
* **Sensitivity Analysis (SA):** Post-optimality LP engine computing reduced costs, allowable $c_j$ ranges, shadow prices ($y_i^*$), allowable $b_i$ ranges, an interactive **100% Rule** workbench, and direct **Reinput** re-optimization.
* **Special LP Models (SP):**
  * **Transportation Problem:** North-West Corner, Minimum Entry (Least Cost), Vogel's Approximation Method (VAM), and Stepping Stone optimization with automatic dummy rim balancing.
  * **Assignment Problem:** Hungarian Method (Kuhn-Munkres) with row/column reductions, minimum line covering, and optimal bipartite pairings.
  * **Shortest Route:** Dijkstra's algorithm with iterative node relaxation trace and minimum-distance vector.
  * **Network Flow:** Maximum Flow / Minimum Cut (Ford-Fulkerson / Edmonds-Karp augmenting paths and min-cut saturation).
  * **Project Scheduling (PERT/CPM & Crashing):** 3-time estimate expected duration ($t_e$), variance ($\sigma^2$), forward/backward pass ($ES, EF, LS, LF$), critical path identification, plus **CPM Project Crashing (Time–Cost Trade-Off)** with exact minimum-cost hitting-set iteration steps.
* **OR II Solvers (`/solver/or-2`):**
  * **Dynamic Programming (DP):** Stagecoach network recursion, 0/1 & Unbounded Integer Knapsack, and Resource Allocation with selectable **Backward ($N \to 1$)** and **Forward ($1 \to N$)** Bellman recursion.
  * **Queueing Theory (QT):** Exact Markovian ($M/M/1$, $M/M/s$, $M/M/1/K$, $M/M/s/K$), Deterministic ($M/D/1$), Pollaczek–Khinchine ($M/G/1$), Erlang-$k$ ($M/E_k/1$), and Kingman / Allen–Cunneen ($G/G/c$) approximation metrics ($\rho, P_0, P_K, L_s, L_q, W_s, W_q$) with optional economic cost analysis.
  * **Markov Chains (MC):** $n$-step transition matrices ($P^n$), exact rational steady-state equilibrium ($\pi^*$), and absorbing chain Fundamental Matrix ($N = (I-Q)^{-1}$, $B = NR$).
  * **Inventory Control (IC):** Classic EOQ, EPQ production lot sizing, All-Units Quantity Discounts, and stochastic Reorder Point / Safety Stock.
  * **Decision Theory (DT):** Decision Making Under **Certainty** (ranked payoffs & per-state optima), **Risk** (EMV, EOL, standard deviation $\sigma$, Most Likely Future, EVwPI, EVPI), and **Uncertainty** (Maximax, Maximin, Minimax Regret, Hurwicz, Laplace).
  * **Game Theory (GT):** Saddle point detection, iterated dominance reduction, $2\times2$ analytical mixed strategies, $2\times n$ / $m\times 2$ graphical envelopes, and general $m\times n$ LP reduction.
  * **Goal Programming (GP):** Weighted and Preemptive ($P_1 \gg P_2 \gg \dots$) goal deviation optimization via Big-M Simplex.
  * **Nonlinear & Parabolic Programming (NLP):** 1D Parabolic calculus optimization, 2D Parabolic/Quadratic KKT active-set evaluation, Lagrange Multipliers with Bordered Hessian classification, and 1D Golden-Section Search.
* **Operations Management Solvers (`/solver/om` — Balanced 3×2 Hub):**
  * **Scheduling Theory (`ST SOLVER`):** Single-machine dispatching (`SPT`, `EDD`, `WSPT`, and `Moore–Hodgson` minimum tardy jobs), 2-machine and 3-machine Flow Shop sequencing (`Johnson's Rule`), and Parallel Machines `LPT` heuristic.
  * **Facility Location (`FL SOLVER`):** Center of Gravity (weighted Euclidean centroid), Rectilinear ($L_1$) Weighted Median, Locational Break-Even crossover & cost minimization, and Weighted Factor Rating.
  * **Facility Layout & Line Balancing (`LY SOLVER`):** CRAFT-style From–To Pairwise Exchange layout optimization and Assembly Line Balancing via Ranked Positional Weight (`RPW`).
  * **Forecasting & Aggregate Planning (`FC SOLVER`):** Simple Moving Average, Weighted Moving Average, Single Exponential Smoothing, Holt's Double Exponential Smoothing, Linear Regression Trend + Multiplicative Seasonal Indexes, MAD/MSE/RMSE/MAPE/CFE/Tracking Signal bias diagnostics, and Chase vs. Level vs. Mixed Aggregate Planning.
  * **Cost–Benefit Analysis (`CB SOLVER`):** Single-Project NPV, Annual Worth, Conventional & Modified BCR, Profitability Index, IRR, Simple & Discounted Payback, Multi-Alternative Incremental BCR ($\Delta B / \Delta C$), and $\pm 2\%$ discount-rate sensitivity snapshots.
  * **Lean, Total Productive Maintenance & Quality (`LQ SOLVER`):** OEE, TEEP & Six Big Losses, MTBF/MTTR/Inherent Availability + Series & Parallel system reliability, Lean Takt Time / Kanban Container Sizing / VSM PCE / RTY, FMEA RPN & Pareto (80/20) analysis, and Process Capability ($C_p, C_{pk}, \text{DPMO}$) + SPC Control Charts ($\bar{X}$–$R$, $p$-chart, $c$-chart).

### 3. Daily Challenge Suite & Archive
* **14 Course-Scoped Rotating Tracks:**
  * **OR I:** Daily LP, Daily IP, Daily SA, and Daily SP.
  * **OR II:** Daily DP/GP (`OR2_DP`), Daily QT/MC (`OR2_ST`), Daily IC/DT/GT (`OR2_DG`), and Daily NLP (`OR2_NL`).
  * **OM:** Daily Scheduling Theory (`OM_ST`), Daily Facility Location (`OM_FL`), Daily Facility Layout (`OM_LY`), Daily Forecasting & Planning (`OM_FC`), Daily Cost–Benefit Analysis (`OM_CB`), and Daily Lean & Quality (`OM_LQ`).
  * All deterministically seeded by calendar date (`YYYY-MM-DD`) starting from **August 2026** through the current local date.
* **Challenge Integrity Lockout:** Order-invariant, cross-solver protection blocks active today's challenges from being solved inside the solver engines while permitting past archived challenges (`2026-08-01` to yesterday) to launch directly via **Run Directly in Solver** (`Archive Practice Mode`).
* **Daily Streak Counter & Near-Reset Reminders:** Overall consecutive live-day streak across all 14 tracks plus per-track mini-streaks (excluding Archive Practice Mode backfills), with guest-to-cloud streak merge on Google Sign-In and optional near-reset email notifications (`1h`/`2h`/`3h`/`6h` before local midnight via Vercel Schedules + Gmail SMTP).
* **Exact Fraction Inputs & Live Countdown:** Accepts exact integer, decimal, and rational (`a/b`) submissions with a live midnight reset countdown for active daily challenges.

### 4. History & Cloud Sync
* **Solver History:** Course-scoped chronological log across all 22 OR I, OR II & OM solvers (`DT` also backward-compatibly displays legacy `DA` records) with complete-word filter chips, search, JSON export, individual/bulk deletion, and one-click model reload.
* **Challenge History:** Course-scoped interactive calendars (4 for OR I, 4 for OR II, 6 for OM) bounded to August 2026–Today, highlighting completed dates, marking **TODAY**, and disabling future dates.
* **Visuals History:** Course-scoped (`OR I`, `OR II`, `OM`) history of saved and exported diagrams across all 12 Visuals modules (with mode-aware routing for 2D/3D Optimization LP/IP vs. NLP), supporting inline renaming, JSON log export, deletion, and 1-click diagram reload.
* **Google Sign-In & Firestore Persistence:** Guest sessions persist in `localStorage`; signing in with Google synchronizes solver history, daily challenge completions, visuals history, and ratings to user-scoped Firestore collections protected by `firestore.rules`.

### 5. Settings
* **Account:** Google Sign-In authentication, manual cloud sync controls, and Daily Reset Email Reminder preferences (`1h`/`2h`/`3h`/`6h`, streak-at-risk filter, timezone sync, and test email).
* **Theme:** Instant **Dark Theme** and **Light Theme** switching.
* **Number Display:** System-wide toggle between **Exact Fractions** and **Rounded Decimals** (`0` to `6` decimal places).
* **Review:** Interactive SUS Feedback QR card, 5-star rating submission, and an in-app **Report a Bug** form (module, severity, steps, optional contact) that submits silently to Google Forms with auto-collected client context.
* **References:** Curated textbook, online solver, and open learning resource catalog with category/course filters and live search.

---

### 6. Visuals (`/visuals` — 12 Interactive Modules)
* **OR (`4 Modules`):** **2D Optimization Graph** (`LP / IP / NLP 1D & 2D` with interactive $Z$-sweep, lattice points & contours), **3D Optimization Graph** (`3D LP Polytope`, `3D IP Lattice`, `3D NLP Surface` with drag-to-orbit & $Z$-plane slice), **PERT / CPM Flowchart** (6-box AON network & float Gantt), and **Network Flow Diagram** (Max-Flow / Min-Cut & Dijkstra Shortest Route).
* **Stochastic (`3 Modules`):** **Decision Tree** (Decision/Chance/Terminal nodes with EMV rollback, pruning & Hurwicz $\alpha$ slider), **Markov Chain Diagram** (weighted state transition digraph, self-loops, absorbing rings & $P^{(n)}$ stepper), and **Queueing Simulation** (real-time `M/M/1`, `M/M/s`, `M/M/1/K`, `M/M/s/K` animation with live vs. theoretical metrics).
* **OM & IE (`5 Modules`):** **Fishbone Diagram** (Ishikawa 6M/8P/4S cause-and-effect), **Why–Why Diagram** (branching 5 Whys root-cause tree), **Activity Relationship Chart** (clickable Muther REL diamond grid), **Facility Layout Visual** (draggable/swappable 2D block floorplan with flow arrows & CRAFT optimization), and **Value Stream Mapping** (material/info flow, data blocks, inventory triangles, sawtooth lead-time ladder & PCE/Takt diagnostics).
* **Vector/Raster Export & JSON I/O:** Theme-resolved `EXPORT SVG`, 2× `EXPORT PNG`, `EXPORT JSON`, and `IMPORT JSON` (accepting both Visuals configs and compatible Solver JSON exports), plus explicit `SAVE` and automatic export capture into Visuals History.

## Local Development

```bash
npm install
npm run dev
```

Build & lint verification:

```bash
npm run lint
npm run build
```

---

## Deployment Checklist (GitHub & Vercel)

1. Connect the GitHub repository to Vercel (Framework Preset: **Vite**, Build Command: `npm run build`, Output Directory: `dist`).
2. Add your deployed Vercel domain to **Firebase Console → Authentication → Settings → Authorized Domains**.
3. Restrict the Firebase Web API key in **Google Cloud Console → APIs & Services → Credentials** using HTTP Referrer allowlists.
4. Review and deploy `firestore.rules` before broad public release.
