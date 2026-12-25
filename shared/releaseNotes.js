export const APP_RELEASE_VERSION = '5.0.3';

export const CURRENT_RELEASE = {
  version: APP_RELEASE_VERSION,
  // Set to false for silent hotfixes that should bump the version without emailing opted-in users
  sendEmail: false,
  title: 'Hub Search, Flattened 24-Card Solvers & Expanded Scheduling',
  summary:
    'Adds a mobile-friendly Hub Search Bar across Solver, Visuals, and Daily Challenge, flattens the 5 OR I special solvers into the main 24-card hub with a PERT/CPM icon label, adds LPT, LDD, FIFO, LIFO & Critical Ratio (CR) rules, and expands Formula Spotlight to 39 equations covering all 24 solvers.',
  highlights: [
    'Hub Search Bar: Fast multi-term acronym and method search across Solver, Visuals, and Daily Challenge with non-destructive cross-course fallback and iOS-safe 16px mobile input.',
    'Flattened 24-Card Solver Hub: Promoted Transportation, Assignment, Shortest Route, Network Flow, and Project Scheduling (PERT/CPM icon) to top-level OR I cards (ALL (24) | OR I (8) | OR II (9) | OM (7)).',
    'Scheduling & Formula Spotlight: Added LPT, LDD, FIFO, LIFO, and dynamic Critical Ratio (CR) dispatching with step-by-step logs in Scheduling Theory, plus 6 new Formula Spotlight entries (39 total, 24/24 solvers covered).',
  ],
  actionLabel: 'EXPLORE SOLVERS →',
  actionRoute: '/solver',
};
