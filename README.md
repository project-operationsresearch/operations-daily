# Operations Daily (v2.0.0)

An educational and professional Operations Research suite engineered with dual high-contrast **Dark Retro-Cyberpunk** and **Light Terminal** themes, exact rational arithmetic, deterministic daily challenges, and optional Google Cloud Sync via Firebase.

---

## Core Modules

### 1. Operations Research Course Hub
* **OR I (Active):** Full suite of deterministic linear, integer, sensitivity, and network/scheduling optimization engines.
* **OR II (Coming Soon):** Reserved course module slot for stochastic and advanced OR models.

### 2. Optimization Solvers (`Given > Solution Steps > Final Answer`)
* **Linear Programming (LP):** Big M, Dual Simplex, and Simplex Duality with step-by-step canonical tableaus, positive minimum ratio selection, elementary row operation derivations, and JSON/CSV export.
* **Integer Programming (IP):** Cutting Plane (Gomory's Fractional Cut) and Branch & Bound with branching node tracking and exact rational arithmetic.
* **Sensitivity Analysis (SA):** Post-optimality LP engine computing reduced costs, allowable $c_j$ ranges, shadow prices ($y_i^*$), allowable $b_i$ ranges, an interactive **100% Rule** workbench, and direct **Reinput** re-optimization.
* **Special LP Models (SP):**
  * **Transportation Problem:** North-West Corner, Minimum Entry (Least Cost), Vogel's Approximation Method (VAM), and Stepping Stone optimization with automatic dummy rim balancing.
  * **Assignment Problem:** Hungarian Method (Kuhn-Munkres) with row/column reductions, minimum line covering, and optimal bipartite pairings.
  * **Shortest Route:** Dijkstra's algorithm with iterative node relaxation trace and minimum-distance vector.
  * **Network Flow:** Maximum Flow / Minimum Cut (Ford-Fulkerson / Edmonds-Karp augmenting paths and min-cut saturation).
  * **Project Scheduling (PERT/CPM):** 3-time estimate expected duration ($t_e$), variance ($\sigma^2$), forward/backward pass ($ES, EF, LS, LF$), total slack, and critical path identification.

### 3. Daily Challenge Suite & Archive
* **4 Rotating Daily Tracks:** Daily LP, Daily IP, Daily SA, and Daily SP deterministically seeded by calendar date (`YYYY-MM-DD`) starting from **August 2026** through the current local date.
* **Challenge Integrity Lockout:** Order-invariant, cross-solver protection blocks active today's challenges from being solved inside the solver engines while permitting past archived challenges (`2026-08-01` to yesterday) to launch directly via **Run Directly in Solver** (`Archive Practice Mode`).
* **Exact Fraction Inputs & Live Countdown:** Accepts exact integer, decimal, and rational (`a/b`) submissions with a live midnight reset countdown for active daily challenges.

### 4. History & Cloud Sync
* **Solver History:** Chronological log across all 8 solvers with type filters, search, JSON export, individual/bulk deletion, and one-click model reload.
* **Challenge History:** 4 side-by-side interactive calendars bounded to August 2026–Today, highlighting completed dates, marking **TODAY**, and disabling future dates.
* **Google Sign-In & Firestore Persistence:** Guest sessions persist in `localStorage`; signing in with Google synchronizes solver history, daily challenge completions, and ratings to user-scoped Firestore collections protected by `firestore.rules`.

### 5. Settings
* **Account:** Google Sign-In authentication and manual cloud sync controls.
* **Theme:** Instant **Dark Theme** and **Light Theme** switching.
* **Number Display:** System-wide toggle between **Exact Fractions** and **Rounded Decimals** (`0` to `6` decimal places).
* **Review:** Interactive SUS Feedback QR card and 5-star rating submission.

---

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
