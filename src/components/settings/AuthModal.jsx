import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  VALID_REMINDER_HOURS,
  getDetectedTimezone,
  sendTestReminderEmail,
} from '../../services/api';
import {
  getInAppNotificationsEnabled,
  setInAppNotificationsEnabled,
} from '../../services/notificationService';

const AuthModal = ({ onClose }) => {
  const {
    user,
    authReady,
    authLoading,
    syncStatus,
    lastSyncedAt,
    reminderPrefs,
    saveReminderPrefs,
    signInWithGoogle,
    logout,
    manualSync,
  } = useAuth();
  const [feedback, setFeedback] = useState(null); // { type: 'error' | 'success', text: string }
  const [reminderStatus, setReminderStatus] = useState(null);
  const [testSending, setTestSending] = useState(false);
  const [inAppEnabled, setInAppEnabled] = useState(() => getInAppNotificationsEnabled());

  const handleToggleInApp = () => {
    const next = !inAppEnabled;
    setInAppEnabled(next);
    setInAppNotificationsEnabled(next);
  };

  const detectedTz = getDetectedTimezone();

  const handleGoogleSignIn = async () => {
    setFeedback(null);
    const result = await signInWithGoogle();
    if (!result.ok) {
      setFeedback({ type: 'error', text: result.message });
    } else {
      setFeedback({
        type: 'success',
        text: `AUTHENTICATED AS ${result.user?.displayName || result.user?.email}. CLOUD SYNC ACTIVE.`,
      });
    }
  };

  const handleSignOut = async () => {
    setFeedback(null);
    setReminderStatus(null);
    const result = await logout();
    if (!result.ok) {
      setFeedback({ type: 'error', text: result.message });
    } else {
      setFeedback({ type: 'success', text: 'SIGNED OUT. LOCAL GUEST SESSION ACTIVE.' });
    }
  };

  const handleUpdateReminder = async (patch) => {
    setReminderStatus(null);
    const nextPrefs = {
      emailRemindersEnabled: reminderPrefs?.emailRemindersEnabled ?? false,
      reminderHoursBeforeReset: reminderPrefs?.reminderHoursBeforeReset ?? 2,
      reminderTimezone: reminderPrefs?.reminderTimezone || detectedTz,
      reminderOnlyWhenStreakAtRisk: reminderPrefs?.reminderOnlyWhenStreakAtRisk ?? false,
      ...patch,
    };
    const res = await saveReminderPrefs(nextPrefs);
    if (res?.ok) {
      setReminderStatus({
        type: 'success',
        text: nextPrefs.emailRemindersEnabled
          ? `REMINDERS ACTIVE (${nextPrefs.reminderHoursBeforeReset}H BEFORE MIDNIGHT · ${nextPrefs.reminderTimezone}).`
          : 'DAILY RESET EMAIL REMINDERS TURNED OFF.',
      });
    } else {
      setReminderStatus({
        type: 'error',
        text: res?.error || 'FAILED TO UPDATE REMINDER SETTINGS.',
      });
    }
  };

  const handleSendTest = async () => {
    if (testSending) return;
    setTestSending(true);
    setReminderStatus(null);
    try {
      const res = await sendTestReminderEmail();
      if (res?.ok) {
        setReminderStatus({
          type: 'success',
          text: `✔ TEST EMAIL SENT TO ${res.sentTo || user?.email}. CHECK YOUR INBOX.`,
        });
      } else {
        setReminderStatus({
          type: 'error',
          text: res?.error || 'FAILED TO SEND TEST EMAIL.',
        });
      }
    } finally {
      setTestSending(false);
    }
  };

  if (!authReady) {
    return (
      <div className="retro-window-dialog" style={{ maxWidth: '520px', width: '100%' }}>
        <div className="retro-window-header">
          <div className="window-dots">
            <span className="window-dot" />
            <span className="window-dot" />
            <span className="window-dot" />
          </div>
          <div className="window-title">ACCOUNT AUTHENTICATION</div>
        </div>
        <div className="retro-window-body" style={{ alignItems: 'center', textAlign: 'center', padding: '32px 24px' }}>
          <p style={{ fontSize: '0.9rem', color: 'var(--text-dim)', letterSpacing: '0.1em' }}>
            INITIALIZING FIREBASE SESSION...
          </p>
        </div>
      </div>
    );
  }

  if (user) {
    const syncLabel =
      syncStatus === 'syncing'
        ? 'SYNCING CLOUD RECORDS...'
        : syncStatus === 'synced'
          ? `CLOUD SYNC ACTIVE${lastSyncedAt ? ` (${new Date(lastSyncedAt).toLocaleTimeString()})` : ''}`
          : syncStatus === 'error'
            ? 'SYNC WARNING — LOCAL CACHE ACTIVE'
            : 'CLOUD SYNC STANDBY';

    return (
      <div className="retro-window-dialog" style={{ maxWidth: '540px', width: '100%' }}>
        <div className="retro-window-header">
          <div className="window-dots">
            <span className="window-dot" />
            <span className="window-dot" />
            <span className="window-dot" />
          </div>
          <div className="window-title">USER ACCOUNT & CLOUD SYNC</div>
        </div>
        <div
          className="retro-window-body"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            gap: '16px',
            padding: '28px 24px',
          }}
        >
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName}
              referrerPolicy="no-referrer"
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                border: '2px solid var(--neon)',
                objectFit: 'cover',
              }}
            />
          ) : (
            <div
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                border: '2px solid var(--neon)',
                background: 'var(--surface-elevated)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.5rem',
                fontWeight: 700,
                color: 'var(--text-main)',
              }}
            >
              {(user.displayName || 'O').charAt(0).toUpperCase()}
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-main)', letterSpacing: '0.08em' }}>
              {user.displayName}
            </div>
            <div style={{ fontSize: '0.88rem', color: 'var(--text-dim)' }}>{user.email}</div>
          </div>

          <div
            className="status-banner-info"
            style={{ width: '100%', fontSize: '0.82rem', padding: '10px 14px' }}
          >
            {syncLabel}
          </div>

          {/* Daily Reset Email Reminder Preferences */}
          <div className="reminder-prefs-card">
            <div className="reminder-prefs-header">
              <span className="reminder-prefs-title">DAILY RESET EMAIL REMINDERS</span>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(reminderPrefs?.emailRemindersEnabled)}
                disabled={reminderPrefs?.loading}
                onClick={() =>
                  handleUpdateReminder({
                    emailRemindersEnabled: !reminderPrefs?.emailRemindersEnabled,
                    reminderTimezone: reminderPrefs?.reminderTimezone || detectedTz,
                  })
                }
                className={`reminder-switch-btn ${reminderPrefs?.emailRemindersEnabled ? 'is-on' : 'is-off'}`}
              >
                {reminderPrefs?.emailRemindersEnabled ? 'ON' : 'OFF'}
              </button>
            </div>

            <div className="reminder-prefs-sub">
              TARGET: <strong>{user.email}</strong>
            </div>

            <div className="reminder-lead-row">
              <span className="reminder-row-label">NOTIFY BEFORE LOCAL MIDNIGHT:</span>
              <div className="reminder-lead-pills">
                {VALID_REMINDER_HOURS.map((hrs) => {
                  const active = (reminderPrefs?.reminderHoursBeforeReset ?? 2) === hrs;
                  return (
                    <button
                      key={hrs}
                      type="button"
                      disabled={reminderPrefs?.loading}
                      onClick={() => handleUpdateReminder({ reminderHoursBeforeReset: hrs })}
                      className={`reminder-lead-pill ${active ? 'is-active' : ''}`}
                    >
                      {hrs}H
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="reminder-subtoggle-row">
              <button
                type="button"
                role="checkbox"
                aria-checked={Boolean(reminderPrefs?.reminderOnlyWhenStreakAtRisk)}
                disabled={reminderPrefs?.loading}
                onClick={() =>
                  handleUpdateReminder({
                    reminderOnlyWhenStreakAtRisk: !reminderPrefs?.reminderOnlyWhenStreakAtRisk,
                  })
                }
                className={`reminder-check-btn ${reminderPrefs?.reminderOnlyWhenStreakAtRisk ? 'is-checked' : ''}`}
              >
                <span className="reminder-check-box" aria-hidden="true">
                  {reminderPrefs?.reminderOnlyWhenStreakAtRisk ? '✓' : ''}
                </span>
                <span>ONLY NOTIFY WHEN AN ACTIVE STREAK (≥ 1D) IS AT RISK</span>
              </button>
            </div>

            <div className="reminder-tz-row">
              <span className="reminder-tz-text">
                TIMEZONE: <strong>{reminderPrefs?.reminderTimezone || detectedTz}</strong>
              </span>
              {reminderPrefs?.reminderTimezone !== detectedTz && (
                <button
                  type="button"
                  disabled={reminderPrefs?.loading}
                  onClick={() => handleUpdateReminder({ reminderTimezone: detectedTz })}
                  className="reminder-sync-tz-btn"
                >
                  SYNC ({detectedTz})
                </button>
              )}
            </div>

            <div className="reminder-actions-row">
              <button
                type="button"
                disabled={testSending || reminderPrefs?.loading}
                onClick={handleSendTest}
                className="pill-button"
                style={{ fontSize: '0.76rem', padding: '6px 14px', opacity: testSending ? 0.65 : 1 }}
              >
                {testSending ? 'SENDING TEST...' : 'SEND TEST EMAIL'}
              </button>
            </div>

            <div className="reminder-helper-text">
              Sent only if you have not solved any active Daily Challenge today. One-click unsubscribe link included in every email.
            </div>

            {reminderStatus && (
              <div
                className={reminderStatus.type === 'error' ? 'status-banner-error' : 'status-banner-info'}
                style={{ width: '100%', fontSize: '0.76rem', padding: '8px 10px', textAlign: 'left' }}
              >
                {reminderStatus.text}
              </div>
            )}
          </div>

          {/* Client-side In-Website Notifications Toggle */}
          <div className="reminder-prefs-card">
            <div className="reminder-prefs-header">
              <span className="reminder-prefs-title">IN-APP NOTIFICATIONS</span>
              <button
                type="button"
                role="switch"
                aria-checked={inAppEnabled}
                onClick={handleToggleInApp}
                className={`reminder-switch-btn ${inAppEnabled ? 'is-on' : 'is-off'}`}
              >
                {inAppEnabled ? 'ON' : 'OFF'}
              </button>
            </div>
            <div className="reminder-helper-text">
              Controls the header notification bell badge, daily reset nudges, streak milestones, and urgent streak-at-risk toast. Stored locally — independent of email reminders.
            </div>
          </div>

          {feedback && (
            <div
              className={feedback.type === 'error' ? 'status-banner-error' : 'status-banner-info'}
              style={{ width: '100%', fontSize: '0.84rem', padding: '10px 14px' }}
            >
              {feedback.text}
            </div>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '12px', width: '100%', marginTop: '6px' }}>
            <button
              type="button"
              onClick={manualSync}
              disabled={authLoading || syncStatus === 'syncing'}
              className="pill-button"
              style={{ minWidth: '150px', fontSize: '0.84rem' }}
            >
              {syncStatus === 'syncing' ? 'SYNCING...' : 'SYNC NOW'}
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={authLoading}
              className="pill-button"
              style={{ minWidth: '150px', fontSize: '0.84rem' }}
            >
              {authLoading ? 'SIGNING OUT...' : 'SIGN OUT'}
            </button>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="pill-button"
                style={{ minWidth: '120px', fontSize: '0.84rem', opacity: 0.85 }}
              >
                DONE
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="retro-window-dialog" style={{ maxWidth: '540px', width: '100%' }}>
      <div className="retro-window-header">
        <div className="window-dots">
          <span className="window-dot" />
          <span className="window-dot" />
          <span className="window-dot" />
        </div>
        <div className="window-title">GOOGLE ACCOUNT SIGN-IN</div>
      </div>
      <div
        className="retro-window-body"
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: '18px',
          padding: '28px 24px',
        }}
      >
        <div style={{ fontSize: '0.92rem', color: 'var(--text-main)', lineHeight: 1.6, maxWidth: '440px' }}>
          Sign in with your Google account to securely synchronize solver history, Daily Challenge streaks, and optional near-reset email reminders across sessions and devices.
        </div>

        <div
          className="status-banner-info"
          style={{ width: '100%', fontSize: '0.82rem', padding: '10px 14px' }}
        >
          GUEST MODE ACTIVE — RECORDS ARE STORED LOCALLY UNTIL YOU SIGN IN.
        </div>

        {/* Client-side In-Website Notifications Toggle (available for guests) */}
        <div className="reminder-prefs-card" style={{ width: '100%', textAlign: 'left' }}>
          <div className="reminder-prefs-header">
            <span className="reminder-prefs-title">IN-APP NOTIFICATIONS</span>
            <button
              type="button"
              role="switch"
              aria-checked={inAppEnabled}
              onClick={handleToggleInApp}
              className={`reminder-switch-btn ${inAppEnabled ? 'is-on' : 'is-off'}`}
            >
              {inAppEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
          <div className="reminder-helper-text">
            Controls the header notification bell badge, daily reset nudges, streak milestones, and urgent streak-at-risk toast on this device.
          </div>
        </div>

        {feedback && (
          <div
            className={feedback.type === 'error' ? 'status-banner-error' : 'status-banner-info'}
            style={{ width: '100%', fontSize: '0.84rem', padding: '10px 14px' }}
          >
            {feedback.text}
          </div>
        )}

        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '12px', width: '100%' }}>
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={authLoading}
            className="pill-button"
            style={{
              minWidth: '240px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '10px',
              fontSize: '0.88rem',
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.48-1.69 4.35-5.27 4.35-3.17 0-5.76-2.63-5.76-5.87s2.59-5.87 5.76-5.87c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 4.11 14.69 3.2 12.17 3.2 7.21 3.2 3.2 7.21 3.2 12.5s4.01 9.3 8.97 9.3c5.18 0 8.61-3.64 8.61-8.77 0-.59-.06-1.04-.15-1.93z"
              />
            </svg>
            {authLoading ? 'CONNECTING TO GOOGLE...' : 'CONTINUE WITH GOOGLE'}
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="pill-button"
              style={{ minWidth: '120px', fontSize: '0.84rem', opacity: 0.85 }}
            >
              BACK
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default AuthModal;
