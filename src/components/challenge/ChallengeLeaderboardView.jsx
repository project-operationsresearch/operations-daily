import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useChallengeStats } from '../../hooks/useChallengeStats';
import { fetchLeaderboard, fetchMyLeaderboardEntry } from '../../services/api';
import { getDayKey } from '../../services/dailyChallengesService';

const METRIC_TABS = [
  { id: 'allTime', label: 'ALL-TIME', short: 'ALL-TIME SOLVES', field: 'totalLiveSolves', suffix: '' },
  { id: 'monthly', label: 'THIS MONTH', short: 'MONTH SOLVES', field: 'monthlyLiveSolves', suffix: '' },
  { id: 'weekly', label: 'THIS WEEK', short: 'WEEK SOLVES', field: 'weeklyLiveSolves', suffix: '' },
  { id: 'currentStreak', label: 'CURRENT STREAK', short: 'CURRENT STREAK', field: 'currentStreak', suffix: 'D' },
  { id: 'longestStreak', label: 'BEST STREAK', short: 'BEST STREAK', field: 'longestStreak', suffix: 'D' },
];

const getMetricMeta = (metricId) =>
  METRIC_TABS.find((t) => t.id === metricId) || METRIC_TABS[0];

const getEntryMetricValue = (entry, metricId) => {
  const meta = getMetricMeta(metricId);
  return `${entry?.[meta.field] ?? 0}${meta.suffix}`;
};

const AvatarBadge = ({ entry, size = 34 }) => {
  const initial = (entry?.displayName || 'O').trim().charAt(0).toUpperCase() || 'O';
  if (entry?.photoURL) {
    return (
      <img
        src={entry.photoURL}
        alt={entry.displayName}
        referrerPolicy="no-referrer"
        className="leaderboard-avatar"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      className="leaderboard-avatar leaderboard-avatar-fallback"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.44) }}
      aria-hidden="true"
    >
      {initial}
    </span>
  );
};

const ChallengeLeaderboardView = () => {
  const navigate = useNavigate();
  const { user, leaderboardPrefs } = useAuth();
  const localStats = useChallengeStats();
  const userId = user?.uid || null;

  const [metric, setMetric] = useState('allTime');
  const [entries, setEntries] = useState([]);
  const [myEntry, setMyEntry] = useState(null);
  const [periodMeta, setPeriodMeta] = useState({ monthKey: '', weekKey: '', fetchedAt: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadLeaderboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const todayKey = getDayKey();
      const [lbResult, selfDoc] = await Promise.all([
        fetchLeaderboard({ metric, limitCount: 50, todayKey }),
        userId ? fetchMyLeaderboardEntry(todayKey) : Promise.resolve(null),
      ]);
      setEntries(lbResult?.entries || []);
      setPeriodMeta({
        monthKey: lbResult?.monthKey || '',
        weekKey: lbResult?.weekKey || '',
        fetchedAt: lbResult?.fetchedAt || null,
      });
      setMyEntry(selfDoc);
    } catch (err) {
      console.error('Leaderboard load error:', err);
      setError('UNABLE TO LOAD LEADERBOARD RIGHT NOW. PLEASE CHECK CONNECTION AND RETRY.');
    } finally {
      setLoading(false);
    }
  }, [metric, userId]);

  useEffect(() => {
    loadLeaderboard();
  }, [loadLeaderboard]);

  const metricMeta = useMemo(() => getMetricMeta(metric), [metric]);

  const myRankIndex = useMemo(() => {
    if (!userId) return -1;
    return entries.findIndex((e) => e.uid === userId);
  }, [entries, userId]);

  const podiumEntries = useMemo(() => entries.slice(0, 3), [entries]);

  const isHiddenByUser = Boolean(user && leaderboardPrefs?.leaderboardOptIn === false);
  const displayAlias =
    myEntry?.displayName ||
    leaderboardPrefs?.leaderboardDisplayName ||
    user?.displayName ||
    'Operator';

  const myLocalMetricVal = useMemo(() => {
    if (metric === 'monthly') return `${localStats.monthlyLiveSolves || 0}`;
    if (metric === 'weekly') return `${localStats.weeklyLiveSolves || 0}`;
    if (metric === 'currentStreak') return `${localStats.overall?.currentStreak || 0}D`;
    if (metric === 'longestStreak') return `${localStats.overall?.longestStreak || 0}D`;
    return `${localStats.totalLiveSolves || 0}`;
  }, [metric, localStats]);

  const periodSubtitle =
    metric === 'monthly' && periodMeta.monthKey
      ? `PERIOD: ${periodMeta.monthKey}`
      : metric === 'weekly' && periodMeta.weekKey
      ? `PERIOD: ${periodMeta.weekKey}`
      : 'LIVE SOLVES ONLY · POSTGRES VERIFIED';

  return (
    <div className="retro-window leaderboard-window" style={{ maxWidth: '1220px', width: '100%' }}>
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
        <div className="window-title">GLOBAL DAILY CHALLENGE LEADERBOARD</div>
        <div className="leaderboard-header-meta">
          <span>{periodSubtitle}</span>
          <button
            type="button"
            onClick={loadLeaderboard}
            disabled={loading}
            className="leaderboard-refresh-btn"
          >
            {loading ? 'LOADING...' : '↻ REFRESH'}
          </button>
        </div>
      </div>

      <div
        className="retro-window-body"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '20px',
          padding: '22px 20px 28px',
          maxHeight: 'none',
        }}
      >
        {/* Metric Selector Bar */}
        <div className="leaderboard-metric-tabs" role="tablist" aria-label="Leaderboard ranking metric">
          {METRIC_TABS.map((tab) => {
            const active = metric === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMetric(tab.id)}
                className={`leaderboard-metric-btn ${active ? 'is-active' : ''}`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Pinned Self / Guest Summary Bar */}
        {!user ? (
          <div className="leaderboard-self-bar is-guest">
            <div className="leaderboard-self-info">
              <div className="leaderboard-self-title">BROWSING AS GUEST</div>
              <div className="leaderboard-self-sub">
                Sign in with Google to record verified live solves on the global leaderboard and customize your public alias.
              </div>
            </div>
            <button
              type="button"
              className="pill-button"
              style={{ fontSize: '0.78rem', padding: '8px 18px', flexShrink: 0 }}
              onClick={() => navigate('/settings', { state: { initialView: 'account' } })}
            >
              SIGN IN →
            </button>
          </div>
        ) : isHiddenByUser ? (
          <div className="leaderboard-self-bar is-hidden">
            <div className="leaderboard-self-info">
              <div className="leaderboard-self-title">HIDDEN FROM PUBLIC LEADERBOARD</div>
              <div className="leaderboard-self-sub">
                Alias: <strong>{displayAlias}</strong> · Local {metricMeta.short}: <strong>{myLocalMetricVal}</strong> · Current Streak:{' '}
                <strong>{localStats.overall?.currentStreak || 0}D</strong>
              </div>
            </div>
            <button
              type="button"
              className="pill-button"
              style={{ fontSize: '0.78rem', padding: '8px 16px', flexShrink: 0 }}
              onClick={() => navigate('/settings', { state: { initialView: 'account' } })}
            >
              MANAGE PRIVACY
            </button>
          </div>
        ) : (
          <div className="leaderboard-self-bar is-signed-in">
            <div className="leaderboard-self-main">
              <span className="leaderboard-self-rank">
                {myRankIndex >= 0 ? `#${myRankIndex + 1}` : '—'}
              </span>
              <AvatarBadge entry={{ displayName: displayAlias, photoURL: myEntry?.photoURL || user.photoURL }} size={38} />
              <div className="leaderboard-self-info">
                <div className="leaderboard-self-title">
                  {displayAlias} <span className="leaderboard-you-badge">YOU</span>
                </div>
                <div className="leaderboard-self-sub">
                  {myRankIndex >= 0
                    ? `RANKED #${myRankIndex + 1} IN ${metricMeta.label}`
                    : 'SOLVE AN ACTIVE DAILY CHALLENGE TO APPEAR IN THIS PERIOD'}
                </div>
              </div>
            </div>

            <div className="leaderboard-self-stats">
              <div className="leaderboard-self-stat">
                <span className="leaderboard-self-stat-label">{metricMeta.short}</span>
                <strong className="leaderboard-self-stat-val">
                  {myEntry ? getEntryMetricValue(myEntry, metric) : myLocalMetricVal}
                </strong>
              </div>
              <div className="leaderboard-self-stat">
                <span className="leaderboard-self-stat-label">STREAK</span>
                <strong className="leaderboard-self-stat-val">
                  {myEntry ? `${myEntry.currentStreak}D` : `${localStats.overall?.currentStreak || 0}D`}
                </strong>
              </div>
              <button
                type="button"
                className="streak-reminder-btn"
                onClick={() => navigate('/settings', { state: { initialView: 'account' } })}
              >
                EDIT PROFILE
              </button>
            </div>
          </div>
        )}

        {/* Loading / Error / Empty States */}
        {loading ? (
          <div className="leaderboard-state-box">LOADING RANKINGS...</div>
        ) : error ? (
          <div className="leaderboard-state-box is-error" role="alert">
            <span>{error}</span>
            <button
              type="button"
              onClick={loadLeaderboard}
              className="pill-button"
              style={{ fontSize: '0.78rem', padding: '6px 16px', marginTop: '10px' }}
            >
              RETRY
            </button>
          </div>
        ) : entries.length === 0 ? (
          <div className="leaderboard-state-box">
            NO RANKED OPERATORS FOR {metricMeta.label} YET. SOLVE AN ACTIVE DAILY CHALLENGE TO CLAIM #1!
          </div>
        ) : (
          <>
            {/* Top-3 Podium Highlight */}
            <div className="leaderboard-podium" role="region" aria-label="Top 3 Leaders">
              {podiumEntries.map((entry, idx) => {
                const isSelf = Boolean(userId && entry.uid === userId);
                const placeClass = idx === 0 ? 'is-gold' : idx === 1 ? 'is-silver' : 'is-bronze';
                return (
                  <div
                    key={entry.uid}
                    className={`leaderboard-podium-card ${placeClass} ${isSelf ? 'is-self' : ''}`}
                  >
                    <div className={`leaderboard-rank-badge ${placeClass}`}>#{idx + 1}</div>
                    <AvatarBadge entry={entry} size={46} />
                    <div className="leaderboard-podium-name">
                      {entry.displayName}
                      {isSelf && <span className="leaderboard-you-badge">YOU</span>}
                    </div>
                    <div className="leaderboard-podium-score">
                      {getEntryMetricValue(entry, metric)}
                    </div>
                    <div className="leaderboard-podium-sub">
                      {metricMeta.short} · {entry.currentStreak}D STREAK
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Full Ranked Table */}
            <div className="stats-table-scroll">
              <table className="leaderboard-table">
                <thead>
                  <tr>
                    <th>RANK</th>
                    <th>OPERATOR</th>
                    <th>{metricMeta.short}</th>
                    {metric !== 'allTime' && <th>ALL-TIME</th>}
                    <th>CUR. STREAK</th>
                    <th>BEST STREAK</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry, idx) => {
                    const isSelf = Boolean(userId && entry.uid === userId);
                    const placeClass =
                      idx === 0 ? 'is-gold' : idx === 1 ? 'is-silver' : idx === 2 ? 'is-bronze' : '';
                    return (
                      <tr key={entry.uid} className={`leaderboard-row ${isSelf ? 'is-self' : ''}`}>
                        <td>
                          <span className={`leaderboard-rank-badge ${placeClass}`}>
                            #{idx + 1}
                          </span>
                        </td>
                        <td>
                          <div className="leaderboard-operator-cell">
                            <AvatarBadge entry={entry} size={30} />
                            <span className="leaderboard-operator-name">{entry.displayName}</span>
                            {isSelf && <span className="leaderboard-you-badge">YOU</span>}
                          </div>
                        </td>
                        <td className="leaderboard-primary-cell">
                          <strong>{getEntryMetricValue(entry, metric)}</strong>
                        </td>
                        {metric !== 'allTime' && (
                          <td className="stats-num-cell">{entry.totalLiveSolves}</td>
                        )}
                        <td className="stats-num-cell">{entry.currentStreak}D</td>
                        <td className="stats-num-cell">{entry.longestStreak}D</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        <div className="leaderboard-footnote">
          Rankings are automatically computed by Postgres triggers from verified live active-day solves only. Archive Practice Mode solves never affect streaks or standings. Only your public alias and stats are visible — your email is never exposed.
        </div>
      </div>
    </div>
  );
};

export default ChallengeLeaderboardView;
