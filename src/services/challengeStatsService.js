import {
  ALL_CHALLENGE_TRACKS,
  COURSE_TRACKS,
  shiftDateKey,
  isEligibleStreakRecord,
  computeStreakFromDateSet,
  computeAllChallengeStreaks,
} from './streakService.js';

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

const TRACK_TO_COURSE = {};
for (const [courseKey, tracks] of Object.entries(COURSE_TRACKS)) {
  for (const track of tracks) {
    TRACK_TO_COURSE[track] = courseKey;
  }
}

function getLocalTodayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns the YYYY-MM month key for a given YYYY-MM-DD dateKey.
 */
export function getMonthKey(dateKey) {
  const raw = String(dateKey || '');
  return DATE_KEY_RE.test(raw) ? raw.slice(0, 7) : '';
}

/**
 * Computes the ISO-8601 week key ('YYYY-Www') for a given YYYY-MM-DD dateKey.
 * Uses UTC arithmetic so DST transitions never shift the weekday or week number.
 */
export function getIsoWeekKey(dateKey) {
  const raw = String(dateKey || '');
  if (!DATE_KEY_RE.test(raw)) return '';
  const [y, m, d] = raw.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (Number.isNaN(dt.getTime())) return '';

  // Thursday (4) determines the ISO week-year
  const dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const weekYear = dt.getUTCFullYear();
  const yearStart = new Date(Date.UTC(weekYear, 0, 1));
  const weekNo = Math.ceil(((dt - yearStart) / 86400000 + 1) / 7);
  return `${weekYear}-W${String(weekNo).padStart(2, '0')}`;
}

function formatShortDateLabel(dateKey) {
  if (!DATE_KEY_RE.test(String(dateKey || ''))) return '';
  const [, m, d] = dateKey.split('-').map(Number);
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  return `${months[m - 1] || ''} ${d}`.trim();
}

/**
 * Computes rich personal Daily Challenge stats across all 14 tracks,
 * matching the server-side Postgres trigger `public.recompute_leaderboard_stats`.
 */
export function computeDetailedChallengeStats(solvedByTrack = {}, todayKey = getLocalTodayKey()) {
  const monthKey = getMonthKey(todayKey);
  const weekKey = getIsoWeekKey(todayKey);
  const streakSummary = computeAllChallengeStreaks(solvedByTrack, todayKey);

  let totalLiveSolves = 0;
  let totalArchiveSolves = 0;
  let monthlyLiveSolves = 0;
  let weeklyLiveSolves = 0;
  let lastActiveDateKey = null;

  const courseLiveSolves = { OR1: 0, OR2: 0, OM: 0 };
  const courseArchiveSolves = { OR1: 0, OR2: 0, OM: 0 };
  const courseTodayCount = { OR1: 0, OR2: 0, OM: 0 };

  const activityByDate = new Map();
  const byTrack = {};

  for (const track of ALL_CHALLENGE_TRACKS) {
    const course = TRACK_TO_COURSE[track] || 'OR1';
    const trackMap = solvedByTrack?.[track] || {};
    const trackStreak = streakSummary.byTrack?.[track] || computeStreakFromDateSet(new Set(), todayKey);

    let liveSolves = 0;
    let archiveSolves = 0;
    let lastSolvedDateKey = null;

    for (const [dateKey, record] of Object.entries(trackMap)) {
      if (!record || !DATE_KEY_RE.test(dateKey) || dateKey > todayKey) continue;

      const isLive = isEligibleStreakRecord(dateKey, record);
      const dayBucket = activityByDate.get(dateKey) || { liveCount: 0, archiveCount: 0 };

      if (isLive) {
        liveSolves++;
        totalLiveSolves++;
        courseLiveSolves[course] = (courseLiveSolves[course] || 0) + 1;
        dayBucket.liveCount++;

        if (getMonthKey(dateKey) === monthKey) {
          monthlyLiveSolves++;
        }
        if (getIsoWeekKey(dateKey) === weekKey) {
          weeklyLiveSolves++;
        }
        if (!lastActiveDateKey || dateKey > lastActiveDateKey) {
          lastActiveDateKey = dateKey;
        }
        if (!lastSolvedDateKey || dateKey > lastSolvedDateKey) {
          lastSolvedDateKey = dateKey;
        }
      } else {
        archiveSolves++;
        totalArchiveSolves++;
        courseArchiveSolves[course] = (courseArchiveSolves[course] || 0) + 1;
        dayBucket.archiveCount++;
      }

      activityByDate.set(dateKey, dayBucket);
    }

    if (trackStreak.solvedToday) {
      courseTodayCount[course] = (courseTodayCount[course] || 0) + 1;
    }

    byTrack[track] = {
      track,
      course,
      liveSolves,
      archiveSolves,
      currentStreak: trackStreak.currentStreak,
      longestStreak: trackStreak.longestStreak,
      totalActiveDays: trackStreak.totalActiveDays,
      solvedToday: trackStreak.solvedToday,
      status: trackStreak.status,
      lastSolvedDateKey,
    };
  }

  const byCourse = {};
  for (const [courseKey, tracks] of Object.entries(COURSE_TRACKS)) {
    const cStreak = streakSummary.byCourse?.[courseKey] || computeStreakFromDateSet(new Set(), todayKey);
    byCourse[courseKey] = {
      liveSolves: courseLiveSolves[courseKey] || 0,
      archiveSolves: courseArchiveSolves[courseKey] || 0,
      currentStreak: cStreak.currentStreak,
      longestStreak: cStreak.longestStreak,
      totalActiveDays: cStreak.totalActiveDays,
      solvedToday: cStreak.solvedToday,
      status: cStreak.status,
      todayCount: courseTodayCount[courseKey] || 0,
      trackCount: tracks.length,
    };
  }

  const recentActivity30d = [];
  for (let offset = 29; offset >= 0; offset--) {
    const dk = shiftDateKey(todayKey, -offset);
    const bucket = activityByDate.get(dk) || { liveCount: 0, archiveCount: 0 };
    recentActivity30d.push({
      dateKey: dk,
      shortLabel: formatShortDateLabel(dk),
      liveCount: bucket.liveCount,
      archiveCount: bucket.archiveCount,
      totalCount: bucket.liveCount + bucket.archiveCount,
    });
  }

  return {
    overall: {
      ...streakSummary.overall,
      lastActiveDateKey,
    },
    totalLiveSolves,
    totalArchiveSolves,
    totalAllSolves: totalLiveSolves + totalArchiveSolves,
    weeklyLiveSolves,
    monthlyLiveSolves,
    weekKey,
    monthKey,
    todayKey,
    todayCompletedCount: streakSummary.todayCompletedCount,
    totalTracks: streakSummary.totalTracks,
    courseLiveSolves,
    byCourse,
    byTrack,
    recentActivity30d,
  };
}
