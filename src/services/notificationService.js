import { CHALLENGE_KEYS } from './dailyChallengesService.js';
import { computeAllChallengeStreaks, ALL_CHALLENGE_TRACKS } from './streakService.js';

export const APP_RELEASE_VERSION = '5.0.0';
export const NOTIF_STATE_KEY = 'operations_daily_notif_state';
export const LAST_SEEN_VERSION_KEY = 'operations_daily_last_seen_version';
export const NOTIF_EVENT = 'od:notifications-updated';

const MAX_TRACKED_IDS = 60;
const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100];

const DEFAULT_NOTIF_STATE = {
  enabled: true,
  readIds: [],
  dismissedIds: [],
  urgentToastDateKey: '',
};

function getSafeStorage(storageOverride) {
  if (storageOverride) return storageOverride;
  if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
    return globalThis.localStorage;
  }
  return null;
}

export function formatLocalDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getMinutesUntilLocalMidnight(now = new Date()) {
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
  return Math.max(0, Math.ceil((end.getTime() - now.getTime()) / 60000));
}

function formatCountdownShort(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h <= 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function capIds(list) {
  const unique = [];
  const seen = new Set();
  for (let i = list.length - 1; i >= 0; i--) {
    const id = String(list[i] || '');
    if (!id || seen.has(id)) continue;
    seen.add(id);
    unique.unshift(id);
    if (unique.length >= MAX_TRACKED_IDS) break;
  }
  return unique;
}

export function readNotificationState(storageOverride) {
  const store = getSafeStorage(storageOverride);
  if (!store) return { ...DEFAULT_NOTIF_STATE };
  try {
    const raw = store.getItem(NOTIF_STATE_KEY);
    if (!raw) return { ...DEFAULT_NOTIF_STATE };
    const parsed = JSON.parse(raw);
    return {
      enabled: typeof parsed?.enabled === 'boolean' ? parsed.enabled : true,
      readIds: Array.isArray(parsed?.readIds) ? capIds(parsed.readIds) : [],
      dismissedIds: Array.isArray(parsed?.dismissedIds) ? capIds(parsed.dismissedIds) : [],
      urgentToastDateKey:
        typeof parsed?.urgentToastDateKey === 'string' ? parsed.urgentToastDateKey : '',
    };
  } catch {
    return { ...DEFAULT_NOTIF_STATE };
  }
}

function writeNotificationState(nextState, storageOverride) {
  const store = getSafeStorage(storageOverride);
  if (!store) return nextState;
  const sanitized = {
    enabled: Boolean(nextState.enabled),
    readIds: capIds(nextState.readIds || []),
    dismissedIds: capIds(nextState.dismissedIds || []),
    urgentToastDateKey:
      typeof nextState.urgentToastDateKey === 'string' ? nextState.urgentToastDateKey : '',
  };
  try {
    store.setItem(NOTIF_STATE_KEY, JSON.stringify(sanitized));
  } catch {
    // ignore storage quota errors
  }
  return sanitized;
}

export function emitNotificationsUpdated() {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    window.dispatchEvent(new CustomEvent(NOTIF_EVENT));
  }
}

export function getInAppNotificationsEnabled(storageOverride) {
  return readNotificationState(storageOverride).enabled;
}

export function setInAppNotificationsEnabled(enabled, storageOverride) {
  const current = readNotificationState(storageOverride);
  writeNotificationState({ ...current, enabled: Boolean(enabled) }, storageOverride);
  emitNotificationsUpdated();
}

export function markNotificationRead(id, storageOverride) {
  if (!id) return;
  const store = getSafeStorage(storageOverride);
  const current = readNotificationState(store);
  const nextRead = current.readIds.includes(id) ? current.readIds : [...current.readIds, id];
  writeNotificationState({ ...current, readIds: nextRead }, store);
  emitNotificationsUpdated();
}

export function markAllNotificationsRead(ids = [], storageOverride) {
  const store = getSafeStorage(storageOverride);
  const current = readNotificationState(store);
  const nextRead = capIds([...current.readIds, ...ids]);
  writeNotificationState({ ...current, readIds: nextRead }, store);
  emitNotificationsUpdated();
}

export function dismissNotification(id, storageOverride) {
  if (!id) return;
  const store = getSafeStorage(storageOverride);
  const current = readNotificationState(store);
  const nextDismissed = current.dismissedIds.includes(id)
    ? current.dismissedIds
    : [...current.dismissedIds, id];
  const nextRead = current.readIds.includes(id) ? current.readIds : [...current.readIds, id];
  writeNotificationState({ ...current, readIds: nextRead, dismissedIds: nextDismissed }, store);
  if (id === `whats-new-${APP_RELEASE_VERSION}` && store) {
    try {
      store.setItem(LAST_SEEN_VERSION_KEY, APP_RELEASE_VERSION);
    } catch {
      // ignore storage errors
    }
  }
  emitNotificationsUpdated();
}

export function dismissAllNotifications(ids = [], storageOverride) {
  const store = getSafeStorage(storageOverride);
  const current = readNotificationState(store);
  const nextDismissed = capIds([...current.dismissedIds, ...ids]);
  const nextRead = capIds([...current.readIds, ...ids]);
  writeNotificationState({ ...current, readIds: nextRead, dismissedIds: nextDismissed }, store);
  if (ids.includes(`whats-new-${APP_RELEASE_VERSION}`) && store) {
    try {
      store.setItem(LAST_SEEN_VERSION_KEY, APP_RELEASE_VERSION);
    } catch {
      // ignore storage errors
    }
  }
  emitNotificationsUpdated();
}

export function wasUrgentToastShown(dateKey, storageOverride) {
  return readNotificationState(storageOverride).urgentToastDateKey === dateKey;
}

export function markUrgentToastShown(dateKey, storageOverride) {
  const store = getSafeStorage(storageOverride);
  const current = readNotificationState(store);
  writeNotificationState({ ...current, urgentToastDateKey: String(dateKey || '') }, store);
  emitNotificationsUpdated();
}

/**
 * Clears user-specific read/dismissed/toast state on sign-out while preserving
 * the device's in-app mute toggle and last-seen release version.
 */
export function clearUserNotificationState(storageOverride) {
  const store = getSafeStorage(storageOverride);
  const current = readNotificationState(store);
  writeNotificationState(
    {
      enabled: current.enabled,
      readIds: [],
      dismissedIds: [],
      urgentToastDateKey: '',
    },
    store
  );
  emitNotificationsUpdated();
}

function readLocalSolvedByTrack(storageOverride) {
  const store = getSafeStorage(storageOverride);
  const solvedByTrack = {};
  if (!store) return solvedByTrack;
  for (const track of ALL_CHALLENGE_TRACKS) {
    const key = CHALLENGE_KEYS?.[track];
    if (!key) continue;
    try {
      const raw = store.getItem(key);
      solvedByTrack[track] = raw ? JSON.parse(raw) || {} : {};
    } catch {
      solvedByTrack[track] = {};
    }
  }
  return solvedByTrack;
}

/**
 * Pure client-side notification synthesizer (zero database reads/writes).
 * Computes active notifications from local challenge history, streak state,
 * clock proximity to local midnight, and last-seen release version.
 */
export function computeActiveNotifications({
  now = new Date(),
  leadHours = 2,
  streakSummary = null,
  storage = null,
} = {}) {
  const store = getSafeStorage(storage);
  const state = readNotificationState(store);
  const todayKey = formatLocalDateKey(now);
  const safeLeadHours = Number.isFinite(Number(leadHours)) && Number(leadHours) > 0 ? Number(leadHours) : 2;
  const minutesUntilMidnight = getMinutesUntilLocalMidnight(now);

  const streaks =
    streakSummary || computeAllChallengeStreaks(readLocalSolvedByTrack(store), todayKey);
  const overall = streaks?.overall || {
    currentStreak: 0,
    longestStreak: 0,
    solvedToday: false,
    status: 'inactive',
  };
  const currentStreak = Number(overall.currentStreak) || 0;
  const solvedToday = Boolean(overall.solvedToday);

  const candidates = [];

  // 1. Reset / Streak-at-Risk Nudge
  if (!solvedToday && minutesUntilMidnight > 0 && minutesUntilMidnight <= safeLeadHours * 60) {
    const isUrgent = currentStreak >= 1;
    const leftText = formatCountdownShort(minutesUntilMidnight);
    candidates.push({
      id: `reset-nudge-${todayKey}`,
      category: isUrgent ? 'STREAK AT RISK' : 'DAILY RESET',
      title: isUrgent
        ? `Keep your ${currentStreak}-day streak alive!`
        : 'Daily challenges reset soon',
      message: isUrgent
        ? `${leftText} left before local midnight. Solve 1 active Daily Challenge to extend your streak.`
        : `${leftText} left before local midnight. Try a quick OR I, OR II, or OM problem before rotation.`,
      urgent: isUrgent,
      severity: isUrgent ? 'warning' : 'info',
      actionLabel: 'OPEN CHALLENGE →',
      actionRoute: '/challenge',
      dateKey: todayKey,
    });
  }

  // 2. Streak Milestone Callout (highest milestone reached)
  const highestMilestone = [...STREAK_MILESTONES].reverse().find((m) => currentStreak >= m);
  if (highestMilestone) {
    candidates.push({
      id: `streak-milestone-${highestMilestone}`,
      category: 'MILESTONE',
      title: `${highestMilestone}-day streak milestone!`,
      message: `Consistent practice pays off. You've maintained an active streak for ${currentStreak} day${currentStreak === 1 ? '' : 's'}.`,
      urgent: false,
      severity: 'optimal',
      actionLabel: 'VIEW STREAK →',
      actionRoute: '/history',
      dateKey: todayKey,
    });
  }

  // 3. New Daily Rotation Ready (shown once per local day when today isn't solved yet)
  if (!solvedToday) {
    candidates.push({
      id: `daily-rotation-${todayKey}`,
      category: 'DAILY ROTATION',
      title: 'New Daily Challenges are live',
      message: '14 fresh tracks across OR I, OR II, and OM are ready for today.',
      urgent: false,
      severity: 'info',
      actionLabel: 'OPEN CHALLENGE →',
      actionRoute: '/challenge',
      dateKey: todayKey,
    });
  }

  // 4. What's New / Release Note (one-time per version)
  let lastSeenVersion = '';
  if (store) {
    try {
      lastSeenVersion = store.getItem(LAST_SEEN_VERSION_KEY) || '';
    } catch {
      lastSeenVersion = '';
    }
  }
  if (lastSeenVersion !== APP_RELEASE_VERSION) {
    candidates.push({
      id: `whats-new-${APP_RELEASE_VERSION}`,
      category: `WHAT'S NEW · v${APP_RELEASE_VERSION}`,
      title: 'Daily Challenge Stats & Global Leaderboards',
      message:
        'Track your 30-day activity, course mastery, and 14-track streaks in My Stats, compete on global Leaderboards, and customize your Display Username & public alias in Settings → Account.',
      urgent: false,
      severity: 'optimal',
      actionLabel: 'OPEN STATS & RANK →',
      actionRoute: '/challenge/stats',
      dateKey: todayKey,
    });
  }

  const dismissedSet = new Set(state.dismissedIds);
  const readSet = new Set(state.readIds);

  const items = candidates
    .filter((item) => !dismissedSet.has(item.id))
    .map((item) => ({
      ...item,
      read: readSet.has(item.id),
    }));

  const unreadCount = state.enabled ? items.filter((item) => !item.read).length : 0;

  const urgentCandidate = items.find(
    (item) => item.id === `reset-nudge-${todayKey}` && item.urgent && !item.read
  );
  const urgentToastItem =
    state.enabled && urgentCandidate && state.urgentToastDateKey !== todayKey
      ? urgentCandidate
      : null;

  return {
    enabled: state.enabled,
    items,
    unreadCount,
    urgentToastItem,
    todayKey,
    currentStreak,
    solvedToday,
    minutesUntilMidnight,
  };
}
