import React, { useState, useEffect, useMemo } from 'react';
import {
  APP_LAUNCH_YEAR,
  APP_LAUNCH_MONTH,
  getChallengeModelForDate,
  isCurrentDailyDate,
  isFutureDailyDate,
  isPastDailyDate,
  isBeforeAppLaunch,
} from '../../services/dailyChallengesService';

/* ─────────────────────────────────────────────────
   CalendarSection
   Interactive Month/Year navigation strictly bounded:
   - Lower bound: August 2026 (app launch)
   - Upper bound: Today (no future years, months, or days)
   Clearly marks Today, Solved, Past Archive, and Locked Future days.
───────────────────────────────────────────────── */
const ALL_MONTHS = [
  'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
  'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER',
];

const DAY_NAMES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

const CalendarSection = ({
  title,
  storageKey,
  track,
  solvedDates: externalSolvedDates,
  trackStreak = null,
  onInspectChallenge,
}) => {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();

  // Bound initial view strictly within [Aug 2026, Current Month/Year]
  const maxYear = Math.max(APP_LAUNCH_YEAR, currentYear);
  const initialYear = maxYear;
  const initialMonth =
    initialYear === APP_LAUNCH_YEAR
      ? Math.max(APP_LAUNCH_MONTH, currentYear === APP_LAUNCH_YEAR ? currentMonth : APP_LAUNCH_MONTH)
      : currentMonth;

  const [month, setMonth] = useState(initialMonth);
  const [year, setYear] = useState(initialYear);
  const [selectedDay, setSelectedDay] = useState(null);
  const [localSolvedDates, setLocalSolvedDates] = useState({});

  useEffect(() => {
    if (externalSolvedDates !== undefined) return;
    try {
      const raw = localStorage.getItem(storageKey);
      setLocalSolvedDates(raw ? JSON.parse(raw) : {});
    } catch {
      setLocalSolvedDates({});
    }
  }, [storageKey, externalSolvedDates]);

  const solvedDates = externalSolvedDates !== undefined ? externalSolvedDates : localSolvedDates;

  // Years strictly bounded from APP_LAUNCH_YEAR (2026) up to currentYear (zero future years)
  const years = useMemo(() => {
    const list = [];
    for (let y = APP_LAUNCH_YEAR; y <= maxYear; y++) {
      list.push(y);
    }
    return list;
  }, [maxYear]);

  // Available months strictly bounded by launch month (Aug 2026) and currentMonth (no future months)
  const availableMonths = useMemo(() => {
    return ALL_MONTHS.map((name, idx) => ({ name, idx })).filter((item) => {
      if (year === APP_LAUNCH_YEAR && item.idx < APP_LAUNCH_MONTH) return false;
      if (year === currentYear && item.idx > currentMonth) return false;
      return true;
    });
  }, [year, currentYear, currentMonth]);

  // Clamp month whenever year bounds shift
  useEffect(() => {
    if (availableMonths.length === 0) return;
    const minM = availableMonths[0].idx;
    const maxM = availableMonths[availableMonths.length - 1].idx;
    if (month < minM) {
      setMonth(minM);
      setSelectedDay(null);
    } else if (month > maxM) {
      setMonth(maxM);
      setSelectedDay(null);
    }
  }, [year, month, availableMonths]);

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const startDay = new Date(year, month, 1).getDay();

  const dateKey = (day) => {
    const mm = String(month + 1).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    return `${year}-${mm}-${dd}`;
  };

  const handleDayClick = (day) => {
    const k = dateKey(day);
    if (isFutureDailyDate(k) || isBeforeAppLaunch(k)) return;
    const record = solvedDates[k];
    const isSolved = Boolean(record);
    const model = record?.model || getChallengeModelForDate(track, k);
    setSelectedDay({
      day,
      isSolved,
      isToday: isCurrentDailyDate(k),
      isPast: isPastDailyDate(k),
      key: k,
      record,
      model,
    });
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        width: '100%',
        maxWidth: '320px',
      }}
    >
      {/* Calendar Header with Title and Bounded Month/Year Dropdowns */}
      <div
        style={{
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '8px',
          marginBottom: '10px',
        }}
      >
        <div
          style={{
            fontSize: '0.88rem',
            fontWeight: 800,
            letterSpacing: '0.15em',
            color: 'var(--text-main)',
            textTransform: 'uppercase',
            textShadow: 'var(--glow-shadow)',
          }}
        >
          {title}
        </div>

        {trackStreak && (trackStreak.longestStreak > 0 || trackStreak.solvedToday) && (
          <div className={`calendar-streak-badge ${trackStreak.solvedToday ? 'is-done' : trackStreak.currentStreak > 0 ? 'is-at-risk' : 'is-inactive'}`}>
            <span>STREAK: {trackStreak.currentStreak}D</span>
            <span>·</span>
            <span>BEST: {trackStreak.longestStreak}D</span>
          </div>
        )}

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <select
            aria-label={`${title} month`}
            value={month}
            onChange={(e) => {
              setMonth(Number(e.target.value));
              setSelectedDay(null);
            }}
            className="retro-select"
            style={{
              fontSize: '0.82rem',
              padding: '4px 10px',
              backgroundColor: 'var(--input-bg)',
              color: 'var(--text-main)',
              border: '1.5px solid var(--border-panel)',
              borderRadius: '6px',
              fontFamily: 'inherit',
              cursor: 'pointer',
              outline: 'none',
            }}
          >
            {availableMonths.map((m) => (
              <option
                key={m.name}
                value={m.idx}
                style={{ backgroundColor: 'var(--input-bg)', color: 'var(--text-main)' }}
              >
                {m.name}
              </option>
            ))}
          </select>

          <select
            aria-label={`${title} year`}
            value={year}
            onChange={(e) => {
              const newYear = Number(e.target.value);
              setYear(newYear);
              setSelectedDay(null);
            }}
            className="retro-select"
            style={{
              fontSize: '0.82rem',
              padding: '4px 10px',
              backgroundColor: 'var(--input-bg)',
              color: 'var(--text-main)',
              border: '1.5px solid var(--border-panel)',
              borderRadius: '6px',
              fontFamily: 'inherit',
              cursor: 'pointer',
              outline: 'none',
            }}
          >
            {years.map((y) => (
              <option
                key={y}
                value={y}
                style={{ backgroundColor: 'var(--input-bg)', color: 'var(--text-main)' }}
              >
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Weekday headers */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(7, 1fr)',
          width: '100%',
          gap: '3px',
          marginBottom: '4px',
        }}
      >
        {DAY_NAMES.map((d) => (
          <div
            key={d}
            style={{
              textAlign: 'center',
              fontSize: '0.72rem',
              color: 'var(--text-dim)',
              fontWeight: 700,
              letterSpacing: '0.05em',
            }}
          >
            {d}
          </div>
        ))}
      </div>

      {/* Days Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(7, 1fr)',
          width: '100%',
          gap: '3px',
        }}
      >
        {Array.from({ length: startDay }).map((_, i) => (
          <div key={`empty-${i}`} />
        ))}

        {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
          const k = dateKey(day);
          const isSolved = Boolean(solvedDates[k]);
          const today = isCurrentDailyDate(k);
          const future = isFutureDailyDate(k);
          const beforeLaunch = isBeforeAppLaunch(k);
          const locked = future || beforeLaunch;
          const isSelected = selectedDay?.key === k;

          let cellBorder = '1px solid var(--border-subtle)';
          let cellColor = 'var(--text-main)';
          let cellBg = 'transparent';
          let cellShadow = 'none';

          if (locked) {
            cellBorder = '1px dashed var(--border-subtle)';
            cellColor = 'var(--text-muted)';
            cellBg = 'transparent';
          } else if (today) {
            cellBorder = '2px solid var(--neon)';
            cellBg = isSolved ? 'var(--success-bg)' : 'var(--surface-highlight)';
            cellShadow = 'var(--glow-shadow)';
          } else if (isSolved) {
            cellBg = 'var(--success-bg)';
            cellBorder = '1.5px solid var(--success-border)';
            cellColor = 'var(--success-text)';
          }

          if (isSelected && !locked) {
            cellShadow = '0 0 0 2px var(--neon)';
          }

          return (
            <button
              key={day}
              type="button"
              disabled={locked}
              aria-disabled={locked}
              aria-label={
                locked
                  ? `${k} unavailable`
                  : today
                  ? `${k} Today${isSolved ? ' solved' : ''}`
                  : `${k}${isSolved ? ' solved' : ''}`
              }
              title={
                future
                  ? 'Future challenge — locked until date arrives'
                  : beforeLaunch
                  ? 'Unavailable — prior to August 2026 launch'
                  : today
                  ? "Today's active challenge (solver locked)"
                  : isSolved
                  ? `${k} — Solved`
                  : `${k} — Archived challenge`
              }
              onClick={locked ? undefined : () => handleDayClick(day)}
              style={{
                background: cellBg,
                border: cellBorder,
                color: cellColor,
                boxShadow: cellShadow,
                aspectRatio: '1',
                borderRadius: '4px',
                fontSize: '0.8rem',
                fontFamily: 'inherit',
                fontWeight: isSolved || today ? 800 : 500,
                cursor: locked ? 'not-allowed' : 'pointer',
                opacity: locked ? 0.28 : 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '1px',
                position: 'relative',
                lineHeight: 1.05,
              }}
            >
              <span>{day}</span>
              {today ? (
                <span
                  style={{
                    fontSize: '0.46rem',
                    lineHeight: 1,
                    letterSpacing: '0.04em',
                    color: 'var(--neon)',
                    fontWeight: 900,
                    marginTop: '1px',
                  }}
                >
                  {isSolved ? 'NOW✔' : 'TODAY'}
                </span>
              ) : isSolved && !locked ? (
                <span
                  style={{
                    fontSize: '0.68rem',
                    lineHeight: 1,
                    color: 'var(--success-text)',
                    fontWeight: 900,
                  }}
                >
                  ✔
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Selected Day Status with View Challenge Capability */}
      {selectedDay && (
        <div
          style={{
            marginTop: '10px',
            padding: '10px 12px',
            backgroundColor: 'var(--surface-elevated)',
            border: '1px solid var(--border-panel)',
            borderRadius: '6px',
            fontSize: '0.82rem',
            color: 'var(--text-main)',
            letterSpacing: '0.06em',
            width: '100%',
            display: 'flex',
            flexDirection: 'column',
            gap: '7px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <span>
              DATE: <strong>{selectedDay.key}</strong>
            </span>
            <span
              style={{
                color: selectedDay.isSolved ? 'var(--success-text)' : 'var(--text-dim)',
                fontWeight: 800,
              }}
            >
              {selectedDay.isSolved ? 'SOLVED ✔' : 'UNSOLVED'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.72rem', fontWeight: 800 }}>
            {selectedDay.isToday ? (
              <span
                style={{
                  padding: '2px 7px',
                  borderRadius: '4px',
                  backgroundColor: 'var(--warning-bg)',
                  border: '1px solid var(--warning-border)',
                  color: 'var(--warning-text)',
                }}
              >
                TODAY (ACTIVE · SOLVER LOCKED)
              </span>
            ) : (
              <span
                style={{
                  padding: '2px 7px',
                  borderRadius: '4px',
                  backgroundColor: 'var(--badge-bg)',
                  border: '1px solid var(--badge-border)',
                  color: 'var(--badge-text)',
                }}
              >
                ARCHIVED · DIRECT SOLVER READY
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() =>
              onInspectChallenge?.(
                track,
                selectedDay.key,
                selectedDay.record,
                selectedDay.model
              )
            }
            className="retro-btn"
            style={{
              marginTop: '2px',
              fontSize: '0.78rem',
              padding: '7px 10px',
              color: 'var(--btn-text)',
              border: '1.5px solid var(--btn-border)',
              backgroundColor: 'var(--surface-highlight)',
              borderRadius: '4px',
              cursor: 'pointer',
              fontFamily: 'inherit',
              letterSpacing: '0.08em',
              fontWeight: 800,
              width: '100%',
              textAlign: 'center',
            }}
          >
            {selectedDay.isSolved ? 'VIEW PROBLEM & VERIFIED SOLUTION ↗' : 'VIEW PROBLEM FORMULATION ↗'}
          </button>
        </div>
      )}
    </div>
  );
};

export default CalendarSection;
