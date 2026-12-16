function formatLocalDayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const COURSE_TRACKS = {
  OR1: ['LP', 'IP', 'SA', 'SP'],
  OR2: ['OR2_DP', 'OR2_ST', 'OR2_DG', 'OR2_NL'],
  OM: ['OM_ST', 'OM_FL', 'OM_LY', 'OM_FC', 'OM_CB', 'OM_LQ'],
};

export const ALL_CHALLENGE_TRACKS = [
  ...COURSE_TRACKS.OR1,
  ...COURSE_TRACKS.OR2,
  ...COURSE_TRACKS.OM,
];

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Steps a YYYY-MM-DD key by deltaDays in local calendar arithmetic (DST-safe).
 */
export function shiftDateKey(dateKey, deltaDays) {
  if (!DATE_KEY_RE.test(String(dateKey || ''))) return '';
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  return formatLocalDayKey(dt);
}

function parseRecordTimestamp(solvedAt) {
  if (!solvedAt) return null;
  if (solvedAt instanceof Date) return Number.isNaN(solvedAt.getTime()) ? null : solvedAt;
  if (typeof solvedAt.toDate === 'function') {
    const dt = solvedAt.toDate();
    return Number.isNaN(dt?.getTime?.()) ? null : dt;
  }
  if (typeof solvedAt === 'object' && typeof solvedAt.seconds === 'number') {
    const dt = new Date(solvedAt.seconds * 1000);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }
  if (typeof solvedAt === 'string' || typeof solvedAt === 'number') {
    const dt = new Date(solvedAt);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }
  return null;
}

/**
 * Excludes Archive Practice Mode backfills so only live active-day solves count toward streaks.
 * Legacy records without `isLiveSolve` fall back to verifying local solvedAt date === dateKey.
 */
export function isEligibleStreakRecord(dateKey, record) {
  if (!record || !DATE_KEY_RE.test(String(dateKey || ''))) return false;
  if (record.isLiveSolve === false) return false;
  if (record.isLiveSolve === true) return true;

  const solvedDate = parseRecordTimestamp(record.solvedAt);
  if (!solvedDate) return false;
  return formatLocalDayKey(solvedDate) === dateKey;
}

/**
 * Computes current streak, longest streak, and today's status from a Set of eligible YYYY-MM-DD keys.
 */
export function computeStreakFromDateSet(dateSet, todayKey = formatLocalDayKey()) {
  const validDates = Array.from(dateSet || []).filter((dk) => DATE_KEY_RE.test(dk) && dk <= todayKey);
  const eligibleSet = new Set(validDates);
  const totalActiveDays = eligibleSet.size;
  const solvedToday = eligibleSet.has(todayKey);

  let currentStreak = 0;
  let status = 'inactive';

  if (solvedToday) {
    status = 'completed_today';
    let cursor = todayKey;
    while (eligibleSet.has(cursor)) {
      currentStreak++;
      cursor = shiftDateKey(cursor, -1);
    }
  } else {
    const yesterdayKey = shiftDateKey(todayKey, -1);
    if (eligibleSet.has(yesterdayKey)) {
      status = 'at_risk';
      let cursor = yesterdayKey;
      while (eligibleSet.has(cursor)) {
        currentStreak++;
        cursor = shiftDateKey(cursor, -1);
      }
    }
  }

  let longestStreak = 0;
  if (validDates.length > 0) {
    const sorted = [...eligibleSet].sort();
    let run = 0;
    let prev = null;
    for (const dk of sorted) {
      if (prev && shiftDateKey(prev, 1) === dk) {
        run++;
      } else {
        run = 1;
      }
      if (run > longestStreak) longestStreak = run;
      prev = dk;
    }
  }

  return {
    currentStreak,
    longestStreak,
    solvedToday,
    status,
    totalActiveDays,
  };
}

/**
 * Computes overall, per-course, and per-track streaks across all 14 challenge tracks.
 */
export function computeAllChallengeStreaks(solvedByTrack = {}, todayKey = formatLocalDayKey()) {
  const overallDates = new Set();
  const byTrack = {};
  const todayCompletedTracks = [];

  for (const track of ALL_CHALLENGE_TRACKS) {
    const trackMap = solvedByTrack?.[track] || {};
    const trackDates = new Set();

    for (const [dateKey, record] of Object.entries(trackMap)) {
      if (isEligibleStreakRecord(dateKey, record)) {
        trackDates.add(dateKey);
        overallDates.add(dateKey);
      }
    }

    const trackStreak = computeStreakFromDateSet(trackDates, todayKey);
    byTrack[track] = trackStreak;
    if (trackStreak.solvedToday) {
      todayCompletedTracks.push(track);
    }
  }

  const byCourse = {};
  for (const [courseKey, tracks] of Object.entries(COURSE_TRACKS)) {
    const courseDates = new Set();
    for (const track of tracks) {
      const trackMap = solvedByTrack?.[track] || {};
      for (const [dateKey, record] of Object.entries(trackMap)) {
        if (isEligibleStreakRecord(dateKey, record)) {
          courseDates.add(dateKey);
        }
      }
    }
    byCourse[courseKey] = computeStreakFromDateSet(courseDates, todayKey);
  }

  const overall = computeStreakFromDateSet(overallDates, todayKey);

  return {
    overall,
    byTrack,
    byCourse,
    todayCompletedTracks,
    todayCompletedCount: todayCompletedTracks.length,
    totalTracks: ALL_CHALLENGE_TRACKS.length,
    todayKey,
  };
}
