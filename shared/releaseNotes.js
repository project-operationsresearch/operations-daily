export const APP_RELEASE_VERSION = '5.0.2';

export const CURRENT_RELEASE = {
  version: APP_RELEASE_VERSION,
  // Set to false for silent hotfixes that should bump the version without emailing opted-in users
  sendEmail: false,
  title: 'Security Hardening, Math Precision & Visual Polish',
  summary:
    'Hardens Supabase profile email & live-solve streak triggers, upgrades Fraction arithmetic to BigInt, fixes NLP daily lockout collisions, improves Visuals SVG clarity & active mode states, and boosts Light-theme contrast and keyboard accessibility.',
  highlights: [
    'Security Hardening: Locked profile email mutations & backdated/future live-solve spoofing via Postgres triggers; verified email recipients from auth.users and fixed multi-track email streak truncation.',
    'Math & Validation: BigInt-backed Fraction arithmetic (no 53-bit overflow), Bland anti-cycling rule in Big-M Simplex, strict blank-input checks across OR I/OR II/OM engines, and date-seeded NLP Daily Challenges.',
    'Visuals & Accessibility: Distinct active mode pill states, collision-free Facility Layout, Pareto & Histogram SVG labels, WCAG AA Light-theme contrast, mobile notification popover fix, and keyboard-accessible History reload rows.',
  ],
  actionLabel: 'OPEN QUICK GUIDE →',
  actionEvent: 'od:open-tutorial',
};
