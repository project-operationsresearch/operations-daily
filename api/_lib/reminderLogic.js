const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
export const VALID_LEAD_HOURS = [1, 2, 3, 6];

export function isValidTimeZone(tz) {
  if (typeof tz !== 'string' || !tz.trim() || tz.length > 64) return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz.trim() });
    return true;
  } catch {
    return false;
  }
}

export function sanitizeTimeZone(tz) {
  return isValidTimeZone(tz) ? tz.trim() : 'UTC';
}

export function sanitizeLeadHours(hours) {
  const num = Number(hours);
  return VALID_LEAD_HOURS.includes(num) ? num : 2;
}

export function getLocalClockInTimezone(date = new Date(), timeZone = 'UTC') {
  const safeTz = sanitizeTimeZone(timeZone);
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

  const parts = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== 'literal') {
      parts[part.type] = part.value;
    }
  }

  const hour = Number(parts.hour) % 24;
  const minute = Number(parts.minute) % 60;
  const dateKey = `${parts.year}-${parts.month}-${parts.day}`;
  const minutesUntilMidnight = 24 * 60 - (hour * 60 + minute);

  return {
    timeZone: safeTz,
    dateKey,
    hour,
    minute,
    minutesUntilMidnight,
  };
}

export function shiftDateKeyUTC(dateKey, deltaDays) {
  if (!DATE_KEY_RE.test(String(dateKey || ''))) return '';
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function toDateObj(val) {
  if (!val) return null;
  if (val instanceof Date) return Number.isNaN(val.getTime()) ? null : val;
  if (typeof val.toDate === 'function') {
    const dt = val.toDate();
    return Number.isNaN(dt?.getTime?.()) ? null : dt;
  }
  if (typeof val === 'object' && typeof val.seconds === 'number') {
    const dt = new Date(val.seconds * 1000);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }
  if (typeof val === 'string' || typeof val === 'number') {
    const dt = new Date(val);
    return Number.isNaN(dt.getTime()) ? null : dt;
  }
  return null;
}

export function isLiveChallengeDoc(docData, timeZone = 'UTC') {
  if (!docData) return false;
  const dateKey = String(docData.date_key ?? docData.dateKey ?? '');
  if (!DATE_KEY_RE.test(dateKey)) return false;
  const isLiveFlag = docData.is_live_solve ?? docData.isLiveSolve;
  if (isLiveFlag === false) return false;
  if (isLiveFlag === true) return true;

  const solvedDt = toDateObj(docData.solved_at ?? docData.solvedAt);
  if (!solvedDt) return false;
  return getLocalClockInTimezone(solvedDt, timeZone).dateKey === dateKey;
}

export function computeServerStreakFromDocs(challengeDocs = [], localDateKey, timeZone = 'UTC') {
  const safeTz = sanitizeTimeZone(timeZone);
  const eligibleDates = new Set();

  for (const item of challengeDocs) {
    const dateKey = String(item?.date_key ?? item?.dateKey ?? '');
    if (isLiveChallengeDoc(item, safeTz) && dateKey <= localDateKey) {
      eligibleDates.add(dateKey);
    }
  }

  const solvedToday = eligibleDates.has(localDateKey);
  let currentStreak = 0;
  let status = 'inactive';

  if (solvedToday) {
    status = 'completed_today';
    let cursor = localDateKey;
    while (eligibleDates.has(cursor)) {
      currentStreak++;
      cursor = shiftDateKeyUTC(cursor, -1);
    }
  } else {
    const yesterdayKey = shiftDateKeyUTC(localDateKey, -1);
    if (eligibleDates.has(yesterdayKey)) {
      status = 'at_risk';
      let cursor = yesterdayKey;
      while (eligibleDates.has(cursor)) {
        currentStreak++;
        cursor = shiftDateKeyUTC(cursor, -1);
      }
    }
  }

  return {
    currentStreak,
    solvedToday,
    status,
  };
}

export function shouldSendReminderNow({
  now = new Date(),
  timeZone = 'UTC',
  leadHours = 2,
  lastReminderDateKey = null,
  hasSolvedToday = false,
  onlyWhenStreakAtRisk = false,
  currentStreak = 0,
}) {
  const clock = getLocalClockInTimezone(now, timeZone);
  const safeLeadHours = sanitizeLeadHours(leadHours);
  const maxLeadMinutes = safeLeadHours * 60;

  if (lastReminderDateKey === clock.dateKey) {
    return {
      eligible: false,
      localDateKey: clock.dateKey,
      minutesUntilMidnight: clock.minutesUntilMidnight,
      timeZone: clock.timeZone,
      reason: 'already_sent_today',
    };
  }

  if (hasSolvedToday) {
    return {
      eligible: false,
      localDateKey: clock.dateKey,
      minutesUntilMidnight: clock.minutesUntilMidnight,
      timeZone: clock.timeZone,
      reason: 'already_solved_today',
    };
  }

  if (onlyWhenStreakAtRisk && Number(currentStreak) <= 0) {
    return {
      eligible: false,
      localDateKey: clock.dateKey,
      minutesUntilMidnight: clock.minutesUntilMidnight,
      timeZone: clock.timeZone,
      reason: 'no_active_streak',
    };
  }

  if (clock.minutesUntilMidnight <= 0 || clock.minutesUntilMidnight > maxLeadMinutes) {
    return {
      eligible: false,
      localDateKey: clock.dateKey,
      minutesUntilMidnight: clock.minutesUntilMidnight,
      timeZone: clock.timeZone,
      reason: 'outside_reset_window',
    };
  }

  return {
    eligible: true,
    localDateKey: clock.dateKey,
    minutesUntilMidnight: clock.minutesUntilMidnight,
    timeZone: clock.timeZone,
    reason: 'eligible',
  };
}
