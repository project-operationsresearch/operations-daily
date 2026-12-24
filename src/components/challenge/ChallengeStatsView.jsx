import React, { useMemo } from 'react';
import CourseFilterBar, { useCourseFilter } from '../common/CourseFilterBar';
import { useChallengeStats } from '../../hooks/useChallengeStats';
import { ALL_CHALLENGE_TRACKS } from '../../services/streakService';

const TRACK_LABELS = {
  LP: 'Linear Programming',
  IP: 'Integer Programming',
  SA: 'Sensitivity Analysis',
  SP: 'Special Models',
  OR2_DP: 'Dynamic & Goal Prog.',
  OR2_ST: 'Queueing & Markov',
  OR2_DG: 'Inventory, Decision & Game',
  OR2_NL: 'Nonlinear Programming',
  OM_ST: 'Scheduling Theory',
  OM_FL: 'Facility Location',
  OM_LY: 'Facility Layout',
  OM_FC: 'Forecasting & Planning',
  OM_CB: 'Cost–Benefit Analysis',
  OM_LQ: 'Lean & Quality',
};

const COURSE_META = [
  { key: 'OR1', label: 'OPERATIONS RESEARCH I', short: 'OR I', tracks: 4 },
  { key: 'OR2', label: 'OPERATIONS RESEARCH II', short: 'OR II', tracks: 4 },
  { key: 'OM', label: 'OPERATIONS MANAGEMENT', short: 'OM', tracks: 6 },
];

const TRACK_FILTER_OPTIONS = [
  { id: 'ALL', label: 'ALL (14)' },
  { id: 'OR1', label: 'OR I (4)' },
  { id: 'OR2', label: 'OR II (4)' },
  { id: 'OM', label: 'OM (6)' },
];

const ChallengeStatsView = ({ onSelectTrack, onOpenLeaderboard }) => {
  const stats = useChallengeStats();
  const [courseFilter, setCourseFilter] = useCourseFilter({ includeAll: true });

  const visibleTracks = useMemo(() => {
    const keys =
      courseFilter === 'ALL'
        ? ALL_CHALLENGE_TRACKS
        : ALL_CHALLENGE_TRACKS.filter((t) => stats.byTrack[t]?.course === courseFilter);
    return keys.map((key) => stats.byTrack[key]).filter(Boolean);
  }, [courseFilter, stats.byTrack]);

  const maxDailyCount = useMemo(() => {
    let max = 1;
    for (const day of stats.recentActivity30d || []) {
      if (day.totalCount > max) max = day.totalCount;
    }
    return max;
  }, [stats.recentActivity30d]);

  const totalLive = stats.totalLiveSolves || 0;
  const overall = stats.overall || {};

  const kpiCards = [
    {
      label: 'CURRENT STREAK',
      value: `${overall.currentStreak || 0}D`,
      sub:
        overall.status === 'completed_today'
          ? 'TODAY SECURED'
          : overall.status === 'at_risk'
          ? 'AT RISK'
          : 'START TODAY',
      tone:
        overall.status === 'completed_today'
          ? 'is-done'
          : overall.status === 'at_risk'
          ? 'is-at-risk'
          : '',
    },
    {
      label: 'BEST STREAK',
      value: `${overall.longestStreak || 0}D`,
      sub: 'PERSONAL RECORD',
    },
    {
      label: 'ALL-TIME LIVE',
      value: String(totalLive),
      sub: 'RANKED SOLVES',
    },
    {
      label: 'THIS MONTH',
      value: String(stats.monthlyLiveSolves || 0),
      sub: stats.monthKey || '',
    },
    {
      label: 'THIS WEEK',
      value: String(stats.weeklyLiveSolves || 0),
      sub: stats.weekKey || '',
    },
    {
      label: 'ACTIVE DAYS',
      value: String(overall.totalActiveDays || 0),
      sub: 'UNIQUE LIVE DAYS',
    },
    {
      label: 'TODAY PROGRESS',
      value: `${stats.todayCompletedCount || 0}/${stats.totalTracks || 14}`,
      sub: stats.todayKey || '',
    },
    {
      label: 'ARCHIVE PRACTICE',
      value: String(stats.totalArchiveSolves || 0),
      sub: 'UNRANKED',
    },
  ];

  return (
    <div className="retro-window challenge-stats-window" style={{ maxWidth: '1220px', width: '100%' }}>
      <div
        className="retro-window-header"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '8px',
        }}
      >
        <div className="window-title">PERSONAL DAILY CHALLENGE STATS</div>
        <button
          type="button"
          onClick={onOpenLeaderboard}
          className="streak-reminder-btn streak-stats-btn"
          style={{ fontSize: '0.72rem', padding: '4px 12px' }}
        >
          VIEW LEADERBOARD →
        </button>
      </div>

      <div
        className="retro-window-body"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '22px',
          padding: '22px 20px 28px',
          maxHeight: 'none',
        }}
      >
        {/* KPI Summary Grid */}
        <div className="stats-kpi-grid" role="region" aria-label="Daily Challenge KPI Summary">
          {kpiCards.map((card) => (
            <div key={card.label} className={`stats-kpi-card ${card.tone || ''}`}>
              <div className="stats-kpi-label">{card.label}</div>
              <div className="stats-kpi-value">{card.value}</div>
              <div className="stats-kpi-sub">{card.sub}</div>
            </div>
          ))}
        </div>

        {/* 30-Day Activity Momentum Bar Strip */}
        <section className="stats-panel" aria-label="30-Day Activity Momentum">
          <div className="stats-panel-header">
            <h3 className="stats-panel-title">30-DAY ACTIVITY MOMENTUM</h3>
            <div className="stats-chart-legend">
              <span className="stats-legend-item">
                <span className="stats-legend-swatch is-live" />
                LIVE SOLVES
              </span>
              <span className="stats-legend-item">
                <span className="stats-legend-swatch is-archive" />
                ARCHIVE PRACTICE
              </span>
            </div>
          </div>

          <div className="stats-activity-chart">
            {stats.recentActivity30d.map((day) => {
              const livePct = (day.liveCount / maxDailyCount) * 100;
              const archivePct = (day.archiveCount / maxDailyCount) * 100;
              const isToday = day.dateKey === stats.todayKey;
              const tooltip = `${day.dateKey}: ${day.liveCount} live, ${day.archiveCount} archive`;
              return (
                <div
                  key={day.dateKey}
                  className={`stats-bar-col ${isToday ? 'is-today' : ''}`}
                  title={tooltip}
                  aria-label={tooltip}
                >
                  <div className="stats-bar-track">
                    <div className="stats-bar-stack">
                      {day.archiveCount > 0 && (
                        <div
                          className="stats-bar-seg is-archive"
                          style={{ height: `${Math.max(8, archivePct)}%` }}
                        />
                      )}
                      {day.liveCount > 0 && (
                        <div
                          className="stats-bar-seg is-live"
                          style={{ height: `${Math.max(10, livePct)}%` }}
                        />
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="stats-activity-axis">
            <span>{stats.recentActivity30d[0]?.shortLabel}</span>
            <span>{stats.recentActivity30d[14]?.shortLabel}</span>
            <span>TODAY ({stats.recentActivity30d[29]?.shortLabel})</span>
          </div>
        </section>

        {/* Course Mastery Cards */}
        <section className="stats-panel" aria-label="Course Mastery Breakdown">
          <div className="stats-panel-header">
            <h3 className="stats-panel-title">COURSE MASTERY</h3>
            <span className="stats-panel-meta">LIVE SOLVES BY COURSE</span>
          </div>
          <div className="stats-course-grid">
            {COURSE_META.map(({ key, label, short, tracks }) => {
              const cStats = stats.byCourse[key] || {
                liveSolves: 0,
                archiveSolves: 0,
                currentStreak: 0,
                longestStreak: 0,
                todayCount: 0,
                totalActiveDays: 0,
              };
              const sharePct = totalLive > 0 ? Math.round((cStats.liveSolves / totalLive) * 100) : 0;
              const todayPct = Math.round((cStats.todayCount / tracks) * 100);
              return (
                <div key={key} className="stats-course-card">
                  <div className="stats-course-top">
                    <div>
                      <div className="stats-course-tag">{short}</div>
                      <div className="stats-course-name">{label}</div>
                    </div>
                    <div className="stats-course-today">
                      {cStats.todayCount}/{tracks} TODAY
                    </div>
                  </div>

                  <div className="stats-course-metrics">
                    <span>
                      LIVE: <strong>{cStats.liveSolves}</strong>
                    </span>
                    <span>
                      STREAK: <strong>{cStats.currentStreak}D</strong>
                    </span>
                    <span>
                      BEST: <strong>{cStats.longestStreak}D</strong>
                    </span>
                    <span>
                      SHARE: <strong>{sharePct}%</strong>
                    </span>
                  </div>

                  <div className="stats-progress-wrap" title={`${todayPct}% completed today`}>
                    <div className="stats-progress-label">
                      <span>TODAY COMPLETION</span>
                      <span>{todayPct}%</span>
                    </div>
                    <div className="stats-progress-bar">
                      <div className="stats-progress-fill" style={{ width: `${todayPct}%` }} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 14-Track Breakdown Table */}
        <section className="stats-panel" aria-label="Per-Track Breakdown">
          <div className="stats-panel-header" style={{ alignItems: 'center' }}>
            <h3 className="stats-panel-title">TRACK BREAKDOWN</h3>
            <CourseFilterBar
              value={courseFilter}
              onChange={setCourseFilter}
              options={TRACK_FILTER_OPTIONS}
              ariaLabel="Filter track stats by course"
            />
          </div>

          <div className="stats-table-scroll">
            <table className="stats-track-table">
              <thead>
                <tr>
                  <th>TRACK</th>
                  <th>COURSE</th>
                  <th>LIVE</th>
                  <th>ARCHIVE</th>
                  <th>STREAK</th>
                  <th>BEST</th>
                  <th>TODAY</th>
                  <th>ACTION</th>
                </tr>
              </thead>
              <tbody>
                {visibleTracks.map((row) => (
                  <tr key={row.track}>
                    <td className="stats-track-name-cell">
                      <strong>{TRACK_LABELS[row.track] || row.track}</strong>
                    </td>
                    <td>
                      <span className="stats-course-chip">{row.course}</span>
                    </td>
                    <td className="stats-num-cell">{row.liveSolves}</td>
                    <td className="stats-num-cell is-dim">{row.archiveSolves}</td>
                    <td className="stats-num-cell">{row.currentStreak}D</td>
                    <td className="stats-num-cell">{row.longestStreak}D</td>
                    <td>
                      <span
                        className={`stats-status-pill ${
                          row.solvedToday
                            ? 'is-done'
                            : row.status === 'at_risk'
                            ? 'is-at-risk'
                            : ''
                        }`}
                      >
                        {row.solvedToday
                          ? '✓ DONE'
                          : row.status === 'at_risk'
                          ? '⚠ AT RISK'
                          : 'OPEN'}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        onClick={() => onSelectTrack && onSelectTrack(row.track)}
                        className="stats-solve-btn"
                      >
                        {row.solvedToday ? 'REVIEW' : 'SOLVE'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};

export default ChallengeStatsView;
