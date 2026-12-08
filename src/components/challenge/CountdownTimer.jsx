import React, { useEffect, useState } from 'react';

const secondsUntilNextLocalMidnight = () => {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  return Math.max(0, Math.ceil((midnight.getTime() - now.getTime()) / 1000));
};

const CountdownTimer = () => {
  const [secondsLeft, setSecondsLeft] = useState(secondsUntilNextLocalMidnight);
  useEffect(() => {
    const timer = window.setInterval(() => setSecondsLeft(secondsUntilNextLocalMidnight()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const hours = String(Math.floor(secondsLeft / 3600)).padStart(2, '0');
  const minutes = String(Math.floor((secondsLeft % 3600) / 60)).padStart(2, '0');
  const seconds = String(secondsLeft % 60).padStart(2, '0');
  return <div aria-label={`Next challenge in ${hours} hours ${minutes} minutes`} style={{ fontFamily: "'Orbitron', monospace", fontSize: '1.25rem', fontWeight: 'bold', letterSpacing: '0.15em', color: 'var(--text-main, #4ade80)', textShadow: 'var(--glow-shadow)' }}>{hours}:{minutes}:{seconds}</div>;
};

export default CountdownTimer;
