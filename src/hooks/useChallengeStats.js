import { useState, useEffect, useMemo, useCallback } from 'react';
import { getChallengeHistory, CHALLENGE_UPDATED_EVENT } from '../services/api';
import { getDayKey } from '../services/dailyChallengesService';
import { ALL_CHALLENGE_TRACKS } from '../services/streakService';
import { computeDetailedChallengeStats } from '../services/challengeStatsService';

function readAllLocalChallengeTracks() {
  const map = {};
  for (const track of ALL_CHALLENGE_TRACKS) {
    map[track] = getChallengeHistory(track);
  }
  return map;
}

/**
 * React hook subscribing to local/cloud challenge updates and midnight rollovers,
 * returning full personal Daily Challenge stats across all 14 tracks.
 */
export function useChallengeStats() {
  const [solvedByTrack, setSolvedByTrack] = useState(readAllLocalChallengeTracks);
  const [todayKey, setTodayKey] = useState(() => getDayKey());

  const refresh = useCallback(() => {
    setSolvedByTrack(readAllLocalChallengeTracks());
    setTodayKey(getDayKey());
  }, []);

  useEffect(() => {
    const handleUpdate = () => {
      refresh();
    };

    window.addEventListener(CHALLENGE_UPDATED_EVENT, handleUpdate);
    window.addEventListener('storage', handleUpdate);

    // Check every 60s in case local midnight passes while tab remains open
    const midnightWatch = window.setInterval(() => {
      const current = getDayKey();
      setTodayKey((prev) => (prev === current ? prev : current));
    }, 60000);

    return () => {
      window.removeEventListener(CHALLENGE_UPDATED_EVENT, handleUpdate);
      window.removeEventListener('storage', handleUpdate);
      window.clearInterval(midnightWatch);
    };
  }, [refresh]);

  return useMemo(
    () => computeDetailedChallengeStats(solvedByTrack, todayKey),
    [solvedByTrack, todayKey]
  );
}
