import { useState, useEffect, useMemo, useCallback } from 'react';
import { getChallengeHistory, CHALLENGE_UPDATED_EVENT } from '../services/api';
import { getDayKey } from '../services/dailyChallengesService';
import { ALL_CHALLENGE_TRACKS, computeAllChallengeStreaks } from '../services/streakService';

function readAllLocalChallengeTracks() {
  const map = {};
  for (const track of ALL_CHALLENGE_TRACKS) {
    map[track] = getChallengeHistory(track);
  }
  return map;
}

/**
 * React hook subscribing to local/cloud challenge updates and midnight rollovers,
 * returning overall, per-course, and per-track Daily Challenge streak stats.
 */
export function useChallengeStreaks() {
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
    () => computeAllChallengeStreaks(solvedByTrack, todayKey),
    [solvedByTrack, todayKey]
  );
}
