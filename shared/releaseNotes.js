export const APP_RELEASE_VERSION = '5.0.1';

export const CURRENT_RELEASE = {
  version: APP_RELEASE_VERSION,
  // Set to false for silent hotfixes that should bump the version without emailing opted-in users
  sendEmail: true,
  title: 'Site & Release Update Emails + Daily Challenge Stats & Leaderboards',
  summary:
    'Opt in to one-time release update emails in Settings → Account, track your 30-day activity and 14-track streaks in My Stats, compete on Global Leaderboards, and customize your Display Username & public alias.',
  highlights: [
    'Site & Release Update Emails (v5.0.1): Opt in under Settings → Account to receive a one-time email whenever a new POD version ships — independent of Daily Reset Reminders, with 1-click unsubscribe.',
    'Personal Daily Challenge Stats (v5.0): Track 30-day activity heatmaps, course mastery across OR I, OR II, and OM, and 14-track streak breakdowns in My Stats.',
    'Global Leaderboards (v5.0): Compare weekly, monthly, all-time, and streak rankings with full privacy controls (SHOW / HIDDEN) and custom public aliases.',
    'Custom Display Username (v5.0): Personalize your account display username directly inside Settings → Account.',
  ],
  actionLabel: 'OPEN STATS & RANK →',
  actionRoute: '/challenge/stats',
};
