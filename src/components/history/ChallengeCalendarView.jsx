import React, { useState, useEffect } from 'react';
import CalendarSection from './CalendarSection';
import ChallengeDetailModal from './ChallengeDetailModal';
import {
  getChallengeModelForDate,
  isAccessibleChallengeDate,
  CHALLENGE_KEYS,
} from '../../services/dailyChallengesService';
import {
  getChallengeHistory,
  fetchAllChallengeHistoryFromCloud,
} from '../../services/api';

/* ─────────────────────────────────────────────────
   ChallengeCalendarView
   4 Side-by-Side Challenge Calendars:
   DAILY LP · DAILY IP · DAILY SA · DAILY SP
   Strictly bounded from August 2026 to Today.
   Performs a single batched cloud sync for all 4 tracks.
───────────────────────────────────────────────── */
const ChallengeCalendarView = () => {
  const [inspectModal, setInspectModal] = useState(null); // { track, dateKey, record, model }
  const [solvedByTrack, setSolvedByTrack] = useState(() => ({
    LP: getChallengeHistory('LP'),
    IP: getChallengeHistory('IP'),
    SA: getChallengeHistory('SA'),
    SP: getChallengeHistory('SP'),
  }));

  useEffect(() => {
    let active = true;
    fetchAllChallengeHistoryFromCloud().then((allData) => {
      if (active && allData) {
        setSolvedByTrack(allData);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleInspectChallenge = (track, dateKey, record, model) => {
    if (!isAccessibleChallengeDate(dateKey)) {
      return;
    }
    const finalModel = record?.model || model || getChallengeModelForDate(track, dateKey);
    setInspectModal({
      track,
      dateKey,
      record,
      model: finalModel,
    });
  };

  return (
    <div className="retro-window" style={{ maxWidth: '1220px', width: '100%' }}>
      <div className="retro-window-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
        <div className="window-title">CHALLENGE HISTORY</div>
        <div style={{ fontSize: '0.74rem', color: 'var(--text-dim)', letterSpacing: '0.1em', fontWeight: 700 }}>
          ARCHIVE RANGE: AUG 2026 — TODAY
        </div>
      </div>

      <div
        className="retro-window-body"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '18px',
          padding: '20px 18px 24px',
          maxHeight: 'none',
        }}
      >
        {/* Cognitive Legend Bar */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '16px',
            padding: '10px 14px',
            borderRadius: '6px',
            backgroundColor: 'var(--surface-subtle)',
            border: '1px solid var(--border-subtle)',
            fontSize: '0.76rem',
            letterSpacing: '0.08em',
            fontWeight: 700,
            color: 'var(--text-main)',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <span
              style={{
                width: '14px',
                height: '14px',
                borderRadius: '3px',
                border: '2px solid var(--neon)',
                backgroundColor: 'var(--surface-highlight)',
                boxShadow: 'var(--glow-shadow)',
              }}
            />
            TODAY (ACTIVE · SOLVER LOCKED)
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <span
              style={{
                width: '14px',
                height: '14px',
                borderRadius: '3px',
                border: '1px solid var(--success-border)',
                backgroundColor: 'var(--success-bg)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '0.62rem',
                color: 'var(--success-text)',
              }}
            >
              ✔
            </span>
            SOLVED
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <span
              style={{
                width: '14px',
                height: '14px',
                borderRadius: '3px',
                border: '1px solid var(--border-subtle)',
                backgroundColor: 'transparent',
              }}
            />
            PAST ARCHIVE (SOLVER READY)
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', opacity: 0.55 }}>
            <span
              style={{
                width: '14px',
                height: '14px',
                borderRadius: '3px',
                border: '1px dashed var(--border-subtle)',
                backgroundColor: 'transparent',
              }}
            />
            FUTURE (LOCKED)
          </span>
        </div>

        {/* 4 Calendars Side-by-Side */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: '20px',
            justifyItems: 'center',
          }}
        >
          <CalendarSection
            title="DAILY LP"
            storageKey={CHALLENGE_KEYS.LP}
            track="LP"
            solvedDates={solvedByTrack.LP}
            onInspectChallenge={handleInspectChallenge}
          />
          <CalendarSection
            title="DAILY IP"
            storageKey={CHALLENGE_KEYS.IP}
            track="IP"
            solvedDates={solvedByTrack.IP}
            onInspectChallenge={handleInspectChallenge}
          />
          <CalendarSection
            title="DAILY SA"
            storageKey={CHALLENGE_KEYS.SA}
            track="SA"
            solvedDates={solvedByTrack.SA}
            onInspectChallenge={handleInspectChallenge}
          />
          <CalendarSection
            title="DAILY SP"
            storageKey={CHALLENGE_KEYS.SP}
            track="SP"
            solvedDates={solvedByTrack.SP}
            onInspectChallenge={handleInspectChallenge}
          />
        </div>
      </div>

      {/* Interactive Modal for Viewing Current or Past Challenge */}
      {inspectModal && (
        <ChallengeDetailModal
          track={inspectModal.track}
          dateKey={inspectModal.dateKey}
          record={inspectModal.record}
          model={inspectModal.model}
          onClose={() => setInspectModal(null)}
        />
      )}
    </div>
  );
};

export default ChallengeCalendarView;
