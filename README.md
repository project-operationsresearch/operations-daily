# Operations Daily (v5.0.3)

An educational and professional Operations Research suite engineered with dual high-contrast **Dark Retro-Cyberpunk** and **Light Terminal** themes, exact rational arithmetic, deterministic daily challenges with stats & global leaderboards, full portrait & landscape mobile responsiveness, and optional Google Cloud Sync via Supabase (Auth + Postgres + RLS).

---

## Core Modules

### 1. Home Hub & Multi-Course Hub (`OR I`, `OR II`, `OM`)
* **Home Navigation (4 Cards + Top-Right Quick Guide, Bell & Settings) & Persistent Formula Spotlight:** **Solver**, **Daily Challenge**, **History**, and **Visuals** (`/visuals` — 20-module interactive Visuals & Simulation suite) on the Home grid, with a compact **Quick Guide (`?`)**, **Notification Bell** (100% client-side In-Website Notification Center), and **Settings** gear icon pinned opposite the return arrow in the top-right corner, paired with a borderless **Formula Spotlight** (`formulaBank.js` — 39 equations) beneath `POD.VER.5.0.3` that stays constant across menus and rotates to a new equation whenever returning to Home (`/`).
* **OR I (Active):** Full suite of deterministic linear, integer, sensitivity, and network/scheduling optimization engines.
* **OR II (Active):** Full suite of stochastic, multi-stage, game-theoretic, goal, and nonlinear/parabolic optimization engines.
* **OM — Operations Management (Active):** 7-module production, operations & quality suite for Scheduling Theory, Facility Location, Facility Layout & Line Balancing, Forecasting & Aggregate Planning, Cost–Benefit Analysis, Lean, Total Productive Maintenance & Quality, and Six Sigma Statistics & DOE.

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
  * **AHP & Pairwise Comparison (`AHP`):** Criteria-Only (2–8) and Full 3-Level Hierarchy (2–6 × 2–6) Saaty 1–9 pairwise synthesis with automatic reciprocal mirroring, consistency ratio ($CR < 0.10$) diagnostics, and geometric mean cross-check.
* **Operations Management Solvers (`/solver/om` — 7 Modules):**
  * **Scheduling Theory (`ST SOLVER`):** Single-machine dispatching (`SPT`, `EDD`, `WSPT`, and `Moore–Hodgson` minimum tardy jobs), 2-machine and 3-machine Flow Shop sequencing (`Johnson's Rule`), and Parallel Machines `LPT` heuristic.
  * **Facility Location (`FL SOLVER`):** Center of Gravity (weighted Euclidean centroid), Rectilinear ($L_1$) Weighted Median, Locational Break-Even crossover & cost minimization, and Weighted Factor Rating.
  * **Facility Layout & Line Balancing (`LY SOLVER`):** CRAFT-style From–To Pairwise Exchange layout optimization and Assembly Line Balancing via Ranked Positional Weight (`RPW`).
  * **Forecasting & Aggregate Planning (`FC SOLVER`):** Simple Moving Average, Weighted Moving Average, Single Exponential Smoothing, Holt's Double Exponential Smoothing, Linear Regression Trend + Multiplicative Seasonal Indexes, MAD/MSE/RMSE/MAPE/CFE/Tracking Signal bias diagnostics, and Chase vs. Level vs. Mixed Aggregate Planning.
  * **Cost–Benefit Analysis (`CB SOLVER`):** Single-Project NPV, Annual Worth, Conventional & Modified BCR, Profitability Index, IRR, Simple & Discounted Payback, Multi-Alternative Incremental BCR ($\Delta B / \Delta C$), and $\pm 2\%$ discount-rate sensitivity snapshots.
  * **Lean, Total Productive Maintenance & Quality (`LQ SOLVER`):** OEE, TEEP & Six Big Losses, MTBF/MTTR/Inherent Availability + Series & Parallel system reliability, Lean Takt Time / Kanban Container Sizing / VSM PCE / RTY, FMEA RPN & Pareto (80/20) analysis, Process Capability ($C_p, C_{pk}, P_p, P_{pk}, \text{DPMO}$) + SPC Control Charts ($\bar{X}$–$R$, $I$–$MR$, $p$-chart, $c$-chart, $u$-chart), and **TPM PM Cost / Weibull Reliability & SMED Changeover Analysis**.
  * **Six Sigma Statistics & DOE (`SS SOLVER`):** 1-Sample & Welch 2-Sample $t$-Tests, One-Way ANOVA (exact $F$ / $p$-values), Crossed Gage R&R Measurement System Analysis (`%GRR`, `%Tolerance`, `ndc`), and $2^2$ / $2^3$ Full Factorial DOE with coded regression & optimal factor settings.

### 3. Daily Challenge Suite & Archive
* **14 Course-Scoped Rotating Tracks:**
  * **OR I:** Daily LP, Daily IP, Daily SA, and Daily SP.
  * **OR II:** Daily DP/GP (`OR2_DP`), Daily QT/MC (`OR2_ST`), Daily IC/DT/GT (`OR2_DG`), and Daily NLP (`OR2_NL`).
  * **OM:** Daily Scheduling Theory (`OM_ST`), Daily Facility Location (`OM_FL`), Daily Facility Layout (`OM_LY`), Daily Forecasting & Planning (`OM_FC`), Daily Cost–Benefit Analysis (`OM_CB`), and Daily Lean & Quality (`OM_LQ`).
  * All deterministically seeded by calendar date (`YYYY-MM-DD`) starting from **August 2026** through the current local date.
* **Challenge Integrity Lockout:** Order-invariant, cross-solver protection blocks active today's challenges from being solved inside the solver engines while permitting past archived challenges (`2026-08-01` to yesterday) to launch directly via **Run Directly in Solver** (`Archive Practice Mode`).
* **Daily Streak Counter & Near-Reset Reminders:** Overall consecutive live-day streak across all 14 tracks plus per-track mini-streaks (excluding Archive Practice Mode backfills), with guest-to-cloud streak merge on Google Sign-In and optional near-reset email notifications (`1h`/`2h`/`3h`/`6h` before local midnight via Vercel Schedules + Gmail SMTP).
* **Personal Daily Challenge Stats (`/challenge/stats` · `MY STATS`):** 8 KPI cards, a 30-day activity momentum chart, Course Mastery cards across `OR I`, `OR II`, and `OM`, and a filterable 14-track breakdown table with quick `SOLVE`/`REVIEW` links.
* **Global Leaderboards (`/challenge/leaderboard` · `LEADERBOARD`):** 5 ranking tabs (`ALL-TIME`, `THIS MONTH`, `THIS WEEK`, `CURRENT STREAK`, `BEST STREAK`), Top-3 podium highlight, and a pinned `YOUR RANK` / `HIDDEN` / `GUEST` summary bar backed by a trigger-maintained, zero-PII Postgres `leaderboard_stats` table.
* **Exact Fraction Inputs & Live Countdown:** Accepts exact integer, decimal, and rational (`a/b`) submissions with a live midnight reset countdown for active daily challenges.

### 4. History & Cloud Sync
* **Solver History:** Course-scoped chronological log across all 20 solver cards / 26 solve types (`DT` also backward-compatibly displays legacy `DA` records, plus `AHP` and `SS`) with complete-word filter chips, search, JSON export, individual/bulk deletion, and one-click model reload.
* **Challenge History:** Course-scoped interactive calendars (4 for OR I, 4 for OR II, 6 for OM) bounded to August 2026–Today, highlighting completed dates, marking **TODAY**, and disabling future dates.
* **Visuals History:** Course-scoped (`OR I`, `OR II`, `OM`) history of saved and exported diagrams across all 20 Visuals modules (with mode-aware routing for 2D/3D Optimization LP/IP vs. NLP and Matrix & Prioritization vs. AHP Pairwise), supporting inline renaming, JSON log export, deletion, and 1-click diagram reload.
* **Google Sign-In & Supabase Postgres Persistence:** Guest sessions persist in `localStorage`; signing in with Google OAuth (PKCE flow with `HashRouter` route preservation) synchronizes solver history, daily challenge completions, visuals history, and ratings to user-scoped Postgres tables (`profiles`, `solver_history`, `challenge_solves`, `visual_history`, `ratings`, and trigger-maintained `leaderboard_stats`) protected by strict Row Level Security (RLS).

### 5. Settings
* **Account:** Google Sign-In authentication, manual cloud sync controls, editable **Display Username** (1–120 characters), **Daily Reset Email Reminders** (`1h`/`2h`/`3h`/`6h`, streak-at-risk filter, timezone sync, and test email), **Site & Release Update Emails** (opt-in one-time email whenever a new POD version ships, independent of daily reset reminders, with test release email preview and scoped 1-click `type=release` unsubscribe backed by `shared/releaseNotes.js`), **Leaderboard Profile** (`SHOW`/`HIDDEN` visibility toggle + custom public alias up to 40 characters), and **In-App Notifications** toggle.
* **Theme:** Instant **Dark Theme** and **Light Theme** switching.
* **Number Display:** System-wide toggle between **Exact Fractions** and **Rounded Decimals** (`0` to `6` decimal places).
* **Review:** Interactive SUS Feedback QR card, 5-star rating submission, and an in-app **Report a Bug** form (module, severity, steps, optional contact) that submits silently to Google Forms with auto-collected client context.
* **References:** Curated textbook, online solver, and open learning resource catalog with category/course filters and live search.

---

### 6. Visuals (`/visuals` — 20 Interactive Modules)
* **OR I / Shared (`4 Modules`):** **2D Optimization Graph** (`LP / IP / NLP 1D & 2D`), **3D Optimization Graph** (`3D LP / IP / NLP`), **PERT / CPM Flowchart**, and **Network Flow Diagram**.
* **OR II / Shared (`6 Modules`):** **Decision Tree**, **Markov Chain Diagram**, **Queueing Simulation**, **Matrix & Prioritization (`AHP PAIRWISE` mode with live CR gauge)**, plus shared **2D/3D Optimization (NLP)**.
* **OM & QC (`13 Modules`):** **Fishbone Diagram**, **Why–Why Diagram**, **Activity Relationship Chart**, **Facility Layout Visual**, **Value Stream Mapping**, **SPC Control Charts** (`X̄–R`, `I–MR`, `p`, `c`, `u`), **Pareto & Check Sheet**, **Histogram & Scatter Plot**, **Affinity & Relations Diagram**, **Tree & PDPC Diagram**, **Matrix & Prioritization Grid**, **SIPOC & CTQ Tree**, and **TPM OEE Waterfall & 5S/SMED**.
* **Vector/Raster Export & JSON I/O:** Theme-resolved `EXPORT SVG`, 2× `EXPORT PNG`, `EXPORT JSON`, and `IMPORT JSON` (accepting both Visuals configs and compatible Solver JSON exports), plus explicit `SAVE` and automatic export capture into Visuals History.

### 7. In-Website Notification Center & Context-Aware Quick Guide
* **Context-Aware Quick Guide (`TutorialButton.jsx`):** Always-accessible `?` button (or `?` keyboard shortcut outside inputs) in the top-right header bar opens a scrollable 5-tab retro modal (`QUICK START`, `SOLVERS`, `VISUALS`, `CHALLENGES`, `HISTORY & SYNC`) without losing unsaved Solver inputs or Visuals canvas state. Auto-selects the relevant tab and displays a 1-line `CURRENT VIEW` tip banner for specific solvers and visual modules.
* **100% Client-Side Header Bell (`NotificationBell.jsx` + `notificationService.js`):** Works for both Guest and signed-in users with zero extra database reads/writes. Surfaces daily reset nudges, once-per-day new rotation alerts, streak milestone callouts (`3/7/14/30/60/100d`), and one-time What's New release notes (sharing a single source of truth with release update emails via `shared/releaseNotes.js`), plus a bottom-right urgent toast strictly when an active streak (`≥ 1d`) is at risk near midnight. Independently mutable via **Settings → Account → In-App Notifications**.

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

## Deployment Checklist (GitHub, Supabase & Vercel)

1. Connect the GitHub repository to Vercel (Framework Preset: **Vite**, Build Command: `npm run build`, Output Directory: `dist`).
2. Configure environment variables in Vercel (Production):
   * `VITE_SUPABASE_URL` & `VITE_SUPABASE_ANON_KEY` (client config — see `.env.example`)
   * `SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY` (server-only secret for `api/` routes)
   * `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `UNSUBSCRIBE_SECRET`, and `APP_PUBLIC_URL` (for Daily Reset Reminders & Site/Release Update Emails)
3. Configure your **Google Cloud Console** OAuth 2.0 Web Client with your Authorized JavaScript origins (localhost + production Vercel URL) and Supabase's `/auth/v1/callback` redirect URI.
4. Configure **Supabase → Authentication → URL Configuration** with your production **Site URL** and **Redirect URLs** (`http://localhost:3000`, `http://localhost:3000/**`, and your Vercel domain + `/**`), and ensure all Postgres migrations and RLS policies are applied (including `email_release_updates_enabled` / `last_emailed_release_version`).
