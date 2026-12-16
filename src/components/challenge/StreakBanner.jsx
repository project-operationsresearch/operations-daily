import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const FlameIcon = ({ size = 16 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    style={{ flexShrink: 0 }}
  >
    <path d="M12 2c.5 3.5 3 5.2 4.5 7.5 1.3 2 1.5 4.4.5 6.5a6.5 6.5 0 0 1-11.5.5C4.2 14.3 4.8 11.2 6.8 9c.4 1.6 1.4 2.4 2.4 2.7C8.8 8.7 10.2 5.4 12 2z" />
  </svg>
);

const BellIcon = ({ size = 14 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    style={{ flexShrink: 0 }}
  >
    <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
  </svg>
);

/**
 * Dual-theme Daily Challenge Streak Banner.
 * Supports:
 * - variant="full": hubs & Challenge History (overall streak, best, today progress, reminder shortcut)
 * - variant="compact": active challenge date bar inline chip
 */
const StreakBanner = ({ streaks, variant = 'full', showReminderShortcut = true }) => {
  const navigate = useNavigate();
  const { user, reminderPrefs } = useAuth();

  const overall = streaks?.overall || {
    currentStreak: 0,
    longestStreak: 0,
    solvedToday: false,
    status: 'inactive',
  };
  const todayCompletedCount = streaks?.todayCompletedCount ?? 0;
  const totalTracks = streaks?.totalTracks ?? 14;

  const dayWord = overall.currentStreak === 1 ? 'DAY' : 'DAYS';
  const toneClass =
    overall.status === 'completed_today'
      ? 'is-done'
      : overall.status === 'at_risk'
      ? 'is-at-risk'
      : 'is-inactive';

  if (variant === 'compact') {
    const compactLabel =
      overall.status === 'completed_today'
        ? 'SECURED'
        : overall.status === 'at_risk'
        ? 'AT RISK'
        : 'NEW';
    return (
      <div
        className={`streak-banner is-compact ${toneClass}`}
        aria-label={`Daily Challenge Streak ${overall.currentStreak} ${dayWord}`}
      >
        <span className="streak-stat-main">
          <FlameIcon size={15} />
          <span>STREAK: {overall.currentStreak}D</span>
        </span>
        <span className={`streak-status-chip ${toneClass}`}>{compactLabel}</span>
      </div>
    );
  }

  const statusText =
    overall.status === 'completed_today'
      ? '✓ TODAY SECURED'
      : overall.status === 'at_risk'
      ? '⚠ AT RISK — SOLVE BEFORE RESET'
      : 'SOLVE 1 ACTIVE CHALLENGE TODAY';

  const remindersActive = Boolean(user && reminderPrefs?.emailRemindersEnabled);
  const reminderLabel = remindersActive
    ? `REMINDERS: ON (${reminderPrefs.reminderHoursBeforeReset}H)`
    : 'RESET REMINDERS';

  return (
    <div className={`streak-banner ${toneClass}`} role="region" aria-label="Daily Challenge Streak Summary">
      <div className="streak-stat-group">
        <span className="streak-stat-main">
          <FlameIcon size={18} />
          <span>
            STREAK: <strong>{overall.currentStreak}</strong> {dayWord}
          </span>
        </span>
        <span className={`streak-status-chip ${toneClass}`}>{statusText}</span>
        <span className="streak-meta-pill">BEST: {overall.longestStreak}D</span>
        <span className="streak-meta-pill">
          TODAY: {todayCompletedCount}/{totalTracks}
        </span>
      </div>

      {showReminderShortcut && (
        <button
          type="button"
          onClick={() => navigate('/settings', { state: { initialView: 'account' } })}
          className={`streak-reminder-btn ${remindersActive ? 'is-enabled' : ''}`}
          title="Configure near-reset email notifications under Settings → Account"
        >
          <BellIcon size={14} />
          <span>{reminderLabel}</span>
        </button>
      )}
    </div>
  );
};

export default StreakBanner;
