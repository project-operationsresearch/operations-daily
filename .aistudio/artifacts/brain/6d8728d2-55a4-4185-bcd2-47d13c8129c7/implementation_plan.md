# Comprehensive Audit & Standardization Plan: Authentication, Cloud Sync, and All Eight Operations Research Calculators

This plan consolidates the findings of a full functional, mathematical, and ergonomic audit covering Account Authentication and all eight Operations Research solvers: Linear Programming (LP), Integer Programming (IP), Sensitivity Analysis (SA), and the five Special Purpose (SP) models — Transportation (TP), Assignment (AS), Shortest Route (SR), Network Flow (NF), and Project Scheduling (PS). It defines a strictly sequential, modular remediation workflow that upgrades account authentication to Firebase Google Sign-In with user-scoped cloud synchronization, resolves all identified algorithmic and rendering defects, establishes full Light and Dark theme parity, standardizes input controls and JSON/CSV exports across every solver, enforces unified 14px full-width tabular typography, and eliminates redundant legacy code.

---

## User Review & Confirmed Architectural Decisions

The following decisions were confirmed during requirements clarification and serve as binding design constraints:

- **Authentication & Persistence:** Replace local browser-only credentials with **Google Sign-In via Firebase** paired with **user-scoped cloud synchronization** across sessions and devices, while retaining graceful local storage fallback for unauthenticated guest sessions.
- **Visual Theme Parity:** Deliver **full Light and Dark theme parity** across every calculator input form, validation banner, mathematical tableau, and solution summary by replacing hardcoded dark-mode color literals with semantic CSS custom properties.
- **Cross-Calculator Standardization:** Apply all four capabilities uniformly across all eight calculators:
  1. Uniform **Reset** action button and strict domain/numeric input validation.
  2. **JSON and CSV export** support on every calculator.
  3. Unified **14px (`0.88rem`–`0.92rem`) typography** with tabular numerals and **full-width tables**.
  4. **Strict mathematical edge-case validation** for graph cycles, negative/degenerate parameters, unreachable targets, and infeasibility.

---

## 1. Overview & Comprehensive Audit Findings Matrix

A systematic inspection of the authentication pipeline, service engines, input interfaces, and output renderers identified critical functional, mathematical, and presentation defects across nine subsystems:

| Subsystem | Audited Input & Functional Defects | Audited Output, Algorithmic & Consistency Defects |
| :--- | :--- | :--- |
| **Account Login & Signup** | Credentials stored as plaintext in browser local storage without Firebase Authentication; modal state races immediately switch to a signed-in panel and auto-close before feedback can be read; backing out retains stale error state. | Cloud database writes are globally readable/unscoped without per-user ownership isolation or verification checks; complex payloads are serialized into raw JSON strings rather than structured records. |
| **LP Solver** *(Big-M & Duality)* | Lacks a Reset button; allows malformed empty or non-finite inputs to propagate without unified validation feedback. | Duality engine fails to transform equality (`=`) constraints, fails to normalize negative dual right-hand sides (`c_j < 0`), and omits post-loop checks for iteration limits and positive artificial variables in the final basis. |
| **IP Solver** *(Branch & Bound / Cutting Plane)* | Lacks a Reset button; lacks unified validation styling for Light theme. | Branch & Bound displays mathematically inverted bounds (`ceiling ≤ X ≤ floor`, e.g., `3 ≤ X₁ ≤ 2`) with unsubscripted variable names, has a sign inconsistency in MIN objective augmentation, omits root simplex iteration-limit checks, and silently truncates deep search trees without warning. Cutting Plane silently reports a fractional result as "Optimal Integer Solution Found" if the cut limit is reached, and lacks multi-row dual-simplex restoration when secondary negative RHS rows appear. |
| **SA Solver** *(Sensitivity Analysis)* | Permits selecting the `DUALITY` method even though the sensitivity engine inspects primal variable columns (`X₁, X₂`), producing zeroed ranges; lacks Reset button. | MIN objective allowable range calculations apply MAX sign conventions; equality (`=`) constraints misalign slack column mapping and shift shadow prices/RHS ranges; the 100% Rule evaluator silently ignores non-zero deltas when allowable increase or decrease equals zero (degenerate basis). Output tables use undersized 12px text, duplicate step navigation logic instead of using the shared step navigator, and lack both JSON and CSV exports. |
| **SP: Transportation (TP)** | Dropdown exposes `"STEPPING STONE"`, which silently falls back to Vogel's Approximation Method (VAM) without executing optimality improvement iterations; lacks Reset button. | VAM ignores Maximization mode (always sorts ascending and selects minimum cost cells); dummy source/destination casing mismatch (`SOURCE`/`DESTINATION` vs lowercase check) hides dummy labels; unsubscripted variable indices (`Y1`, `X1`) appear in step commentary; CSV export is missing. |
| **SP: Assignment (AS)** | Lacks Reset button; lacks explicit rectangular dimension labeling warnings before execution. | Hungarian algorithm lacks true line-covering and matrix-adjustment iteration steps when initial row/column reductions do not yield full rank (claiming optimal coverage prematurely); rectangular matrices crash or drop dummy worker/task labels in result tables; unsubscripted `X11` indices appear; CSV export is missing. |
| **SP: Shortest Route (SR)** | Does not reject self-loops (`from === to`), non-finite weights, or parallel duplicate arcs; lacks Reset button. | When the destination is unreachable, results still render a green "FEASIBLE / OPTIMAL" banner and pass `Infinity` into the optimal summary card; parallel-edge cost lookup does not guarantee selecting the minimum-weight edge; both JSON and CSV exports are missing. |
| **SP: Network Flow (NF)** | Does not reject self-loops or non-finite capacities; lacks Reset button. | Flow accounting only adds forward augmenting-path bottlenecks and fails to subtract flow pushed backward along residual reverse arcs, allowing displayed arc flow to exceed capacity; disconnected source-sink graphs (`Max Flow = 0`) lack an explicit zero-flow/disconnected status banner; both JSON and CSV exports are missing. |
| **SP: Project Scheduling (PS)** | Empty numeric inputs coerce silently to `0`; PERT ordering (`Optimistic ≤ Most Likely ≤ Pessimistic`) is not enforced; zero-valued most-likely times are overwritten by optimistic time; lacks Reset button. | **Critical Display Bug:** Step 1 reads unparsed form properties rather than parsed solver output, causing every activity to display blank durations and "NO PREDECESSOR". Topological ordering sorts by Early Start rather than strict Kahn's topological order (vulnerable to zero-duration activity misordering); heading checks `'PERT'` while input sends `'PERT/CPM'`; both JSON and CSV exports are missing. |

---

## 2. User Experience, Cognitive Ergonomics & Visual Design

From an Industrial Engineering and Cognitive Ergonomics standpoint, minimizing extraneous cognitive load during multi-step quantitative analysis requires structural predictability, clear visual hierarchy, high-contrast legibility, and unmistakable error signaling:

- **Uniform Action Bar & Spatial Memory:** Every calculator input panel will adopt a single, predictable control row — primary **Run Analysis** button anchored on the left, paired with secondary **Reset** (restoring clean default model state and clearing prior results/errors) and **Randomize** buttons aligned on the right. Operators build muscle memory once and transfer it seamlessly across all eight modules.
- **Full Dual-Theme Parity (Semantic Token Architecture):** All hardcoded dark-mode surface backgrounds, green borders, and dark-red error fills across inputs and results will be replaced by semantic theme variables (`--surface-subtle`, `--surface-elevated`, `--surface-highlight`, `--border-subtle`, `--text-muted`, `--badge-bg`, `--badge-text`, `--error-bg`, `--error-border`, `--error-text`, `--warning-bg`, `--warning-border`, `--warning-text`). Both Dark and Light modes will maintain crisp WCAG-compliant contrast ratios without brittle CSS override hacks.
- **Unified 14px Typography & Full-Width Tabular Layout:** All result tables, decision-variable vectors, sensitivity intervals, transportation/assignment matrices, network arc ledgers, and PERT/CPM schedules will standardize on `0.88rem`–`0.92rem` (~14px) monospace/sans typography with `font-variant-numeric: tabular-nums` for vertical decimal alignment. Artificial `max-width` constraints on step tables will be lifted so solutions maximize available horizontal workspace cleanly.
- **Mathematical Typography Consistency:** All remaining raw alphanumeric indices (`X1`, `X11`, `Y1`) and inverted interval inequalities will be normalized to proper Unicode subscripts/superscripts (`X₁`, `X₁₁`, `Y₁`) and mathematically valid disjunctions (`X₁ ≤ 2 ∨ X₁ ≥ 3`).
- **Standardized Export Controls:** Every calculator's final summary card will present both **Export JSON** (complete structured analytical payload) and **Export CSV** (spreadsheet-ready tabular summary tailored to that solver domain), eliminating workflow friction when moving solutions into external engineering reports.
- **Frictionless Account Management:** The authentication modal will present a clean single-action Google Sign-In flow with deterministic loading and error states, clear authenticated profile presentation (display name, email, avatar, and active cloud sync indicator), and an explicit Sign Out action without premature auto-closing timers.

---

## 3. Key Product Decisions & Trade-Offs

1. **Primal-Anchored Sensitivity Analysis vs. Dual Tableau Inspection**
   - *Decision:* When a user requests Sensitivity Analysis while selecting `DUALITY` as the LP method, compute the primal canonical optimal tableau internally (or restrict SA execution to primal canonical form with clear notation) so objective coefficient ranges, shadow prices, and 100% Rule checks always correspond accurately to decision variables (`Xⱼ`) and primal resources (`bᵢ`).
   - *Rationale:* Inspecting a dual tableau (`Yᵢ`) with primal column lookups produces silently corrupted zero-valued ranges.
2. **True Algorithmic Execution for Stepping Stone & Hungarian Covering**
   - *Decision:* Implement actual Stepping Stone / MODI optimality improvement loops for Transportation (using VAM for the initial basic feasible solution, followed by closed-loop evaluation and reallocation until all opportunity costs satisfy optimality) and true Kuhn-Munkres line-covering / uncovered-minimum adjustment iterations for Assignment.
   - *Rationale:* Eliminates silent method fallback and guarantees that every displayed step faithfully reflects Operations Research theory.
3. **Explicit Non-Optimal / Truncated Status Reporting over Silent Fall-Through**
   - *Decision:* If Cutting Plane reaches its cut cap with fractional values remaining, if Branch & Bound reaches its node exploration cap with open subproblems remaining, if Dijkstra cannot reach the target node, if Max Flow yields zero flow, or if a PERT/CPM network contains a cycle, display an unambiguous status banner (`INFEASIBLE`, `UNREACHABLE`, `CYCLIC DEPENDENCY`, or `ITERATION/DEPTH LIMIT REACHED`) instead of presenting a false optimality badge.
   - *Rationale:* Prevents engineers and students from acting on invalid or incomplete mathematical solutions.
4. **Hybrid Cloud + Guest Persistence Strategy**
   - *Decision:* Authenticated Google users automatically read and write their solve history and challenge progress to private user-scoped cloud collections, while unauthenticated visitors continue to function seamlessly using local browser storage (with automatic cloud synchronization upon sign-in).
   - *Rationale:* Preserves zero-friction guest access while ensuring durable, private multi-device persistence for signed-in accounts.

---

## 4. Technical Architecture, Algorithmic Workflows & Data Strategy

### System Architecture Diagram

```
+-----------------------------------------------------------------------------+
|                        PRESENTATION & ERGONOMICS LAYER                      |
|  +---------------------------+     +-------------------------------------+  |
|  |   Semantic Theme Tokens   |     |   Auth Modal & Settings Profile     |  |
|  | (Dark & Light Parity CSS) |     | (Google Sign-In / Sign-Out / Sync)  |  |
|  +-------------+-------------+     +------------------+------------------+  |
|                |                                      |                     |
|  +-------------v--------------------------------------v------------------+  |
|  |          8 Standardized Calculator Input Modules & Validators         |  |
|  |   LP | IP | SA | TP | AS | SR | NF | PS  (Run / Reset / Randomize)    |  |
|  +----------------------------------+------------------------------------+  |
|                                     |                                       |
|  +----------------------------------v------------------------------------+  |
|  |    8 Unified Result Renderers (14px Full-Width Tables + StepNav)      |  |
|  |     + Shared OptimalSummaryCard (Export JSON + Export CSV Parity)     |  |
|  +----------------------------------+------------------------------------+  |
+-------------------------------------|---------------------------------------+
                                      |
+-------------------------------------v---------------------------------------+
|                     MODULAR SERVICE & ENGINE LAYER                          |
|  +------------------------+   +-------------------------+   +------------+  |
|  | Linear & Integer Core  |   |  Special Purpose Core   |   | Export Svc |  |
|  | - Big-M & Duality      |   | - TP (NW/LC/VAM/StepSt) |   | - JSON     |  |
|  | - Branch & Bound       |   | - AS (Kuhn-Munkres)     |   | - Domain   |  |
|  | - Cutting Plane        |   | - SR (Dijkstra + Guard) |   |   CSV      |  |
|  | - Sensitivity + 100%   |   | - NF (Edmonds-Karp Net) |   |   Builders |  |
|  |                        |   | - PS (Kahn PERT/CPM)    |   |            |  |
|  +------------------------+   +-------------------------+   +------------+  |
+-------------------------------------|---------------------------------------+
                                      |
+-------------------------------------v---------------------------------------+
|               FIREBASE AUTHENTICATION & CLOUD DATA LAYER                    |
|  +-------------------------+   +-----------------------------------------+  |
|  | Firebase Auth (Google)  |   | Cloud Firestore (User-Scoped Records)   |  |
|  | - Popup OAuth Provider  |   | - /users/{uid} (Profile)                |  |
|  | - Auth State Listener   |   | - /users/{uid}/solves/{solveId}         |  |
|  | - Verified Session Hook |   | - /users/{uid}/challenges/{challengeId} |  |
|  +-------------------------+   | - /ratings/{ratingId}                   |  |
|                                | + Guest Local Fallback & Cloud Sync     |  |
|                                +-----------------------------------------+  |
+-----------------------------------------------------------------------------+
```

### Sequential Implementation Phases

Each phase will be executed strictly in order so foundational authentication, security, theme tokens, and solver engines are validated before wiring UI renderers:

1. **Phase 1 — Firebase Google Sign-In, User-Scoped Cloud Sync & Security Rules**
   - Initialize Firebase Authentication with the Google provider (`signInWithPopup`, `signOut`, and `onAuthStateChanged` listener) and add a structured Firestore error reporter.
   - Refactor the Authentication Context to manage live Firebase user state, maintain a user profile record under `/users/{uid}`, and trigger cloud synchronization on sign-in.
   - Redesign the Account Modal and Settings Account section for Google Sign-In/Sign-Out with explicit loading, error, and active cloud sync states (eliminating premature auto-close race conditions).
   - Upgrade the persistence service to store structured solve histories and challenge records under user-scoped paths (`/users/{uid}/solves/{solveId}` and `/users/{uid}/challenges/{challengeId}`) plus authenticated `/ratings/{ratingId}`, falling back gracefully to browser local storage for guests.
   - Update the Firestore schema blueprint and deploy hardened security rules validated with the Firebase security rules linter.
2. **Phase 2 — Dual-Theme Token Architecture & Stylesheet Optimization**
   - Expand theme custom properties to define full semantic palettes (surfaces, elevated panels, borders, muted text, badges, error/warning/success banners) for both Dark and Light modes.
   - Add clean, reusable utility classes for tabular alignment, full-width responsive tables, and status banners.
   - Remove the brittle `!important` attribute-selector light-mode override block once components consume semantic tokens directly.
3. **Phase 3 — Algorithmic Remediation & Edge-Case Hardening Across All Engines**
   - **Duality Engine:** Split/handle `=` constraints properly, normalize negative dual RHS rows before building the dual tableau, and add explicit post-loop checks for iteration cap overflow and residual artificial variables.
   - **Branch & Bound Engine:** Align MIN objective augmentation signs with `W = -Z`, verify root simplex iteration completion, and flag search-tree truncation explicitly if open branches remain at the node cap.
   - **Cutting Plane Engine:** Add an inner multi-row dual-simplex restoration loop after each Gomory cut and return an explicit non-converged warning state if the cut cap is reached while fractional variables persist.
   - **Sensitivity Engine:** Map each constraint index accurately to its slack/surplus/artificial column (preventing index drift when `=` constraints exist), fix MIN objective allowable increase/decrease sign rules, enforce `Infinity` violation in the 100% Rule when allowable change is `0` with non-zero delta, and anchor SA on the primal optimal tableau even when Duality is selected.
   - **Special Purpose Engine:**
     - *Transportation:* Implement real Stepping Stone / MODI optimality improvement iterations (initial BFS + closed-loop evaluation + reallocation) and support Maximization properly in VAM.
     - *Assignment:* Implement full Kuhn-Munkres line-covering and uncovered-minimum adjustment iterations with step tracking, plus explicit Dummy Worker/Task metadata for rectangular matrices.
     - *Shortest Route:* Reject self-loops/non-finite weights, select minimum weight across parallel edges, and emit explicit `isReachable: false` diagnostics.
     - *Network Flow:* Compute and return an authoritative net arc flow map accounting for reverse-edge residual cancellations on every augmentation step and final state, and flag `maxFlow === 0` disconnected networks clearly.
     - *Project Scheduling:* Replace heuristic topological sorting with Kahn's algorithm for deterministic topological ordering and exact cycle-node reporting, preserve zero-valued PERT times safely, and enforce `a ≤ m ≤ b`.
4. **Phase 4 — Unified Export Service (JSON + CSV Across All 8 Solvers)**
   - Extend the export service with structured CSV builders for Sensitivity Analysis (objective & RHS ranges + shadow prices), Transportation (allocation matrix + shipping manifest), Assignment (optimal worker-task pairs + matrix), Shortest Route (shortest path sequence + node distance table), Network Flow (arc flow vs. capacity utilization + min-cut), and Project Scheduling (PERT/CPM activity schedule + critical path metrics).
5. **Phase 5 — Input Form Standardization (Uniform Reset, Strict Validation, Dual-Theme)**
   - Standardize all eight calculator forms to provide a uniform `RUN ANALYSIS` / `RESET` / `RANDOMIZE` bar, strict numeric/NaN/Infinity/domain validation (empty strings rejected rather than coerced to zero, PERT ordering enforced, graph self-loops blocked), and semantic Light/Dark theme styling.
6. **Phase 6 — Result Presentability, 14px Typography, Full-Width Tables & Export Wiring**
   - Fix all audited rendering bugs: Branch & Bound inverted inequality display (`X₁ ≤ 2 ∨ X₁ ≥ 3`), Project Scheduling Step 1 parsed-task data binding and `'PERT/CPM'` heading match, Transportation uppercase `SOURCE`/`DESTINATION` dummy matching, Assignment rectangular dummy row/column labels, Shortest Route unreachable target error banner & `Infinity` guard, Network Flow true net-flow rendering & zero-flow banner, and remaining unsubscripted indices (`X₁`, `X₁₁`, `Y₁`).
   - Upgrade Sensitivity Analysis to use the shared step navigator, 14px full-width tables, and JSON/CSV export buttons; lift artificial width caps in LP/IP tables; wire both JSON and CSV export buttons on every solver's optimal summary card; eliminate all hardcoded dark-mode styles across all eight renderers.
7. **Phase 7 — Verification & Quality Gate**
   - Execute application build, TypeScript/JavaScript lint checks, and Firestore security rules validation, confirming zero errors before delivery.

### Code Optimization & Dead-Code Elimination Plan

As an explicit engineering hygiene pass integrated into the phases above, the following redundant or obsolete code will be systematically removed while preserving all active shared utilities:

- **Plaintext Local Auth Removal:** Delete legacy `op_accounts` localStorage credential storage and obsolete email/password form state branches from the authentication context and account modal.
- **Duplicate Navigation Removal:** Remove the standalone custom navigation bar duplicated inside the Sensitivity Results renderer and unify it onto the shared step navigator component.
- **Fragile CSS Override Removal:** Delete the `!important` inline-style attribute-selector hack block used to patch Light mode once all calculator components use semantic CSS variables.
- **Redundant Payload Stringification Cleanup:** Remove unnecessary JSON-string flattening wrappers for Firestore writes in favor of clean, bounded structured fields aligned with database validation rules.

### Security & Data Privacy Considerations

- **Verified User Isolation:** User solve histories, challenge records, and profile documents are strictly isolated per authenticated Google account (`uid`) with verified identity checks, preventing cross-user data access or unauthorized writes.
- **Schema & Size Validation:** All cloud database documents enforce strict field allow-lists, valid identifier patterns, string length bounds, and server-verified timestamps to guard against malformed payloads or storage abuse.
- **Zero Plaintext Secrets:** Local plaintext password storage is completely removed in favor of Google OAuth via Firebase Authentication, keeping authentication tokens managed safely by the Firebase SDK.
