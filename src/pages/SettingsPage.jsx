import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import QRCode from 'qrcode';
import Window from '../components/layout/Window';
import Navbar from '../components/layout/Navbar';
import AuthModal from '../components/settings/AuthModal';
import NumberDisplayPanel from '../components/settings/NumberDisplayPanel';
import ReferencesPanel from '../components/settings/ReferencesPanel';
import { NumberDisplayIcon, ReferencesIcon } from '../components/common/RetroIcons';
import { useTheme } from '../context/ThemeContext';
import { saveRating, submitBugReport } from '../services/api';
import { APP_RELEASE_VERSION } from '../../shared/releaseNotes';

import iconAccount from '../assets/icons/icon-account.svg';
import iconTheme from '../assets/icons/icon-theme.svg';
import iconReview from '../assets/icons/icon-review.svg';
import iconThemed from '../assets/icons/icon-td.svg';
import iconThemel from '../assets/icons/icon-tl.svg';
import iconHero from '../assets/icons/icon-hero.svg';

const SUS_FEEDBACK_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSc6eeGgqaLGDVZFCXyb5OiIqlG-EpYliOptSceSQM_NHRepSg/viewform';

/* ─────────────────────────────────────────────────
   ThemePanel — 2-card theme selector:
   [DARK THEME] and [LIGHT THEME]
   Instant system-wide retro theme switching
───────────────────────────────────────────────── */
const ThemePanel = () => {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="solver-grid">
      {/* Dark Theme */}
      <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <Window
          title="DARK THEME"
          iconSrc={iconThemed}
          altText="Dark Theme"
          onClick={() => toggleTheme('dark')}
        />
        <div
          onClick={() => toggleTheme('dark')}
          style={{
            marginTop: '12px',
            fontSize: '0.85rem',
            fontWeight: 700,
            letterSpacing: '0.15em',
            color: theme === 'dark' ? 'var(--neon)' : 'var(--neon-dim)',
            textShadow: theme === 'dark' ? '0 0 10px var(--neon)' : 'none',
            cursor: 'pointer',
            transition: 'all 0.2s ease',
          }}
        >
          {theme === 'dark' ? '[ ACTIVE ]' : '[ SELECT ]'}
        </div>
      </div>

      {/* Light Theme */}
      <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <Window
          title="LIGHT THEME"
          iconSrc={iconThemel}
          altText="Light Theme"
          onClick={() => toggleTheme('light')}
        />
        <div
          onClick={() => toggleTheme('light')}
          style={{
            marginTop: '12px',
            fontSize: '0.85rem',
            fontWeight: 700,
            letterSpacing: '0.15em',
            color: theme === 'light' ? 'var(--neon)' : 'var(--neon-dim)',
            textShadow: theme === 'light' ? '0 0 10px var(--neon)' : 'none',
            cursor: 'pointer',
            transition: 'all 0.2s ease',
          }}
        >
          {theme === 'light' ? '[ ACTIVE ]' : '[ SELECT ]'}
        </div>
      </div>
    </div>
  );
};

/* ─────────────────────────────────────────────────
   BugReportPanel — in-app silent bug report form (Google Forms)
───────────────────────────────────────────────── */
const BUG_MODULES = [
  'OR I Solvers',
  'OR II Solvers',
  'OM Solvers',
  'Visuals / Diagrams',
  'Daily Challenges',
  'History / Cloud Sync',
  'Settings / Theme',
  'UI / Layout',
  'Other',
];
const BUG_SEVERITIES = ['Low', 'Medium', 'High / Critical'];
const RECOMMENDATION_CATEGORIES = [
  'New Feature / Solver',
  'Visuals / Diagram Enhancement',
  'UI / UX Improvement',
  'Content / Reference',
  'Performance / Other',
];

const BugReportPanel = () => {
  const [reportType, setReportType] = useState('bug'); // 'bug' | 'recommendation'
  const [moduleName, setModuleName] = useState(BUG_MODULES[0]);
  const [severity, setSeverity] = useState('Medium');
  const [category, setCategory] = useState(RECOMMENDATION_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [contact, setContact] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [validationError, setValidationError] = useState('');

  const isRecommendation = reportType === 'recommendation';

  const handleModeSwitch = (mode) => {
    setReportType(mode);
    setValidationError('');
    setSubmitted(false);
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;
    if (!description.trim()) {
      setValidationError(
        isRecommendation
          ? 'PLEASE DESCRIBE YOUR RECOMMENDATION BEFORE SUBMITTING.'
          : 'PLEASE DESCRIBE THE BUG BEFORE SUBMITTING.'
      );
      setSubmitted(false);
      return;
    }
    setValidationError('');
    setIsSubmitting(true);
    setSubmitted(false);
    try {
      const res = await submitBugReport({
        type: isRecommendation ? 'Recommendation' : 'Bug Report',
        module: moduleName,
        severity,
        category,
        description,
        contact,
      });
      if (res?.ok) {
        setSubmitted(true);
        setDescription('');
        setContact('');
        setModuleName(BUG_MODULES[0]);
        setSeverity('Medium');
        setCategory(RECOMMENDATION_CATEGORIES[0]);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="retro-window-compact bug-report-window">
      <div className="retro-window-header">
        <div className="window-dots">
          <span className="window-dot" />
          <span className="window-dot" />
          <span className="window-dot" />
        </div>
        <div className="window-title">BUG REPORT &amp; RECOMMENDATION</div>
      </div>
      <div className="retro-window-body bug-report-body">
        <div className="bug-report-type-tabs" role="tablist" aria-label="Submission Type">
          <button
            type="button"
            role="tab"
            aria-selected={!isRecommendation}
            onClick={() => handleModeSwitch('bug')}
            className={`bug-report-type-btn ${!isRecommendation ? 'is-active' : ''}`}
          >
            BUG REPORT
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isRecommendation}
            onClick={() => handleModeSwitch('recommendation')}
            className={`bug-report-type-btn ${isRecommendation ? 'is-active' : ''}`}
          >
            RECOMMENDATION
          </button>
        </div>

        <div className="bug-report-version-meta">
          POD.VER.{APP_RELEASE_VERSION} &middot; AUTO-INCLUDED IN SUBMISSIONS
        </div>

        <div className="bug-report-row">
          <label className="bug-report-field">
            <span className="bug-report-label">MODULE</span>
            <select value={moduleName} onChange={(e) => setModuleName(e.target.value)} className="pill-select">
              {BUG_MODULES.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </label>
          {isRecommendation ? (
            <label className="bug-report-field">
              <span className="bug-report-label">CATEGORY</span>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="pill-select">
                {RECOMMENDATION_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
          ) : (
            <label className="bug-report-field">
              <span className="bug-report-label">SEVERITY</span>
              <select value={severity} onChange={(e) => setSeverity(e.target.value)} className="pill-select">
                {BUG_SEVERITIES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>
          )}
        </div>

        <label className="bug-report-field">
          <span className="bug-report-label">
            {isRecommendation ? 'RECOMMENDATION DETAILS *' : 'DESCRIPTION & STEPS TO REPRODUCE *'}
          </span>
          <textarea
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              if (validationError) setValidationError('');
              if (submitted) setSubmitted(false);
            }}
            maxLength={2000}
            rows={5}
            placeholder={
              isRecommendation
                ? 'Share your idea, feature request, diagram suggestion, or workflow improvement.'
                : 'What went wrong? Include the steps you took, what you expected, and what actually happened.'
            }
            className="bug-report-textarea"
          />
        </label>

        <label className="bug-report-field">
          <span className="bug-report-label">CONTACT (OPTIONAL)</span>
          <input
            type="text"
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            maxLength={200}
            placeholder="Email or name (only if you want a follow-up)"
            className="pill-input"
          />
        </label>

        {validationError && (
          <div className="bug-report-error" role="alert">{validationError}</div>
        )}

        <div className="bug-report-actions">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleSubmit}
            className="pill-button"
            style={{
              fontSize: '0.82rem',
              padding: '8px 28px',
              opacity: isSubmitting ? 0.65 : 1,
              cursor: isSubmitting ? 'wait' : 'pointer',
            }}
          >
            {isSubmitting
              ? 'TRANSMITTING...'
              : isRecommendation
                ? 'SUBMIT RECOMMENDATION'
                : 'SUBMIT BUG REPORT'}
          </button>
          {submitted && (
            <span className="bug-report-success">
              {isRecommendation
                ? '✔ RECOMMENDATION LOGGED. THANK YOU!'
                : '✔ BUG REPORT LOGGED. THANK YOU!'}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

/* ─────────────────────────────────────────────────
   ReviewPanel — matches Feedback Form.png:
   Two side-by-side horizontal sub-windows: [FEEDBACK QR] and [RATE 5-STAR]
   Rating has all 5 stars in one horizontal row, no white parts, with a SUBMIT button.
───────────────────────────────────────────────── */
const ReviewPanel = () => {
  const { theme } = useTheme();
  const [rating, setRating] = useState(5);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedRating, setSubmittedRating] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    const canvas = document.createElement('canvas');
    const qrSize = 280;
    const isLight = theme === 'light';
    const darkColor = isLight ? '#0f5132' : '#68a67f';
    const lightColor = isLight ? '#ffffff' : '#000000';

    QRCode.toCanvas(canvas, SUS_FEEDBACK_URL, {
      width: qrSize,
      margin: 2,
      color: {
        dark: darkColor,
        light: lightColor,
      },
      errorCorrectionLevel: 'H', // 30% error resilience to accommodate center logo
    })
      .then(() => {
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setQrDataUrl(canvas.toDataURL('image/png'));
          return;
        }

        const logoImg = new Image();
        logoImg.crossOrigin = 'anonymous';
        logoImg.onload = () => {
          // Center badge dimensions: ~66x66 px (around 23.5% of 280px, well within 30% QR error tolerance)
          const logoSize = 56;
          const badgeSize = 68;
          const badgeX = (qrSize - badgeSize) / 2;
          const badgeY = (qrSize - badgeSize) / 2;
          const logoX = (qrSize - logoSize) / 2;
          const logoY = (qrSize - logoSize) / 2;

          // Draw protective plate with rounded corners
          ctx.fillStyle = lightColor;
          ctx.beginPath();
          if (ctx.roundRect) {
            ctx.roundRect(badgeX, badgeY, badgeSize, badgeSize, 10);
          } else {
            ctx.rect(badgeX, badgeY, badgeSize, badgeSize);
          }
          ctx.fill();

          // Draw crisp hero-matched green border around center badge
          ctx.strokeStyle = darkColor;
          ctx.lineWidth = 2;
          ctx.stroke();

          // Draw Operations Daily hero emblem in center
          ctx.drawImage(logoImg, logoX, logoY, logoSize, logoSize);

          setQrDataUrl(canvas.toDataURL('image/png'));
        };
        logoImg.onerror = () => {
          setQrDataUrl(canvas.toDataURL('image/png'));
        };
        logoImg.src = iconHero;
      })
      .catch((err) => console.error('Failed to generate SUS QR code:', err));
  }, [theme]);

  return (
    <div style={{ display: 'flex', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'stretch', gap: '2rem', width: '100%', maxWidth: '960px', padding: '0 16px' }}>
      {/* 1. FEEDBACK Window with QR */}
      <div className="retro-window-compact">
        <div className="retro-window-header">
          <div className="window-dots">
            <span className="window-dot" />
            <span className="window-dot" />
            <span className="window-dot" />
          </div>
          <div className="window-title">FEEDBACK</div>
        </div>
        <div
          className="retro-window-body"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            padding: '24px 20px',
            gap: '14px',
          }}
        >
          <a
            href={SUS_FEEDBACK_URL}
            target="_blank"
            rel="noopener noreferrer"
            title="Click to open Google Forms SUS Evaluation Form"
            style={{
              display: 'inline-block',
              textDecoration: 'none',
              cursor: 'pointer',
              borderRadius: '8px',
            }}
          >
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt="Operations Daily Feedback QR Code"
                className="qr-code-interactive"
              />
            ) : (
              <div
                style={{
                  width: '180px',
                  height: '180px',
                  borderRadius: '8px',
                  border: '2px solid var(--border-panel)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--text-dim)',
                  fontSize: '0.8rem',
                  fontFamily: 'monospace',
                }}
              >
                GENERATING QR...
              </div>
            )}
          </a>
          <p style={{ fontSize: '0.78rem', opacity: 0.85, letterSpacing: '0.12em', textAlign: 'center', margin: 0, fontWeight: 600, color: 'var(--text-dim)' }}>
            SCAN OR CLICK TO SUBMIT FEEDBACK TRANSMISSION
          </p>
        </div>
      </div>

      {/* 2. RATE Window with 5 Stars matching Feedback Form.png */}
      <div className="retro-window-compact">
        <div className="retro-window-header">
          <div className="window-dots">
            <span className="window-dot" />
            <span className="window-dot" />
            <span className="window-dot" />
          </div>
          <div className="window-title">RATE</div>
        </div>
        <div
          className="retro-window-body"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            padding: '24px 20px',
            gap: '16px',
          }}
        >
          {/* 5 4-point stars in 1 single horizontal row centered */}
          <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: '10px', margin: '0 auto' }}>
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => { setRating(star); setSubmittedRating(false); }}
                style={{
                  background: 'transparent',
                  backgroundColor: 'transparent',
                  border: 'none',
                  outline: 'none',
                  padding: '4px',
                  cursor: 'pointer',
                  transition: 'transform 0.2s ease',
                }}
                className="hover:scale-125 focus:outline-none"
                aria-label={`Rate ${star} stars`}
              >
                <svg width="36" height="36" viewBox="0 0 24 24" fill={rating >= star ? 'var(--neon)' : 'none'} stroke="var(--neon)" strokeWidth="1.5">
                  <path d="M12 2L14.5 9.5L22 12L14.5 14.5L12 22L9.5 14.5L2 12L9.5 9.5L12 2Z" />
                </svg>
              </button>
            ))}
          </div>

          <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
            <div style={{ fontSize: '0.92rem', color: 'var(--neon)', fontWeight: 'bold', letterSpacing: '0.12em' }}>
              RATING: {rating} / 5 STARS
            </div>

            {/* Explicit SUBMIT button with in-flight duplicate-click guard */}
            <button
              type="button"
              disabled={isSubmitting}
              onClick={async () => {
                if (isSubmitting) return;
                setIsSubmitting(true);
                setSubmittedRating(false);
                try {
                  await saveRating(rating);
                  setSubmittedRating(true);
                } finally {
                  setIsSubmitting(false);
                }
              }}
              className="pill-button"
              style={{
                fontSize: '0.82rem',
                padding: '8px 28px',
                opacity: isSubmitting ? 0.65 : 1,
                cursor: isSubmitting ? 'wait' : 'pointer',
              }}
            >
              {isSubmitting ? 'TRANSMITTING...' : 'SUBMIT RATING'}
            </button>

            {submittedRating && (
              <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', marginTop: '2px', letterSpacing: '0.1em', fontWeight: 600 }}>
                ✔ TRANSMISSION LOGGED. THANK YOU!
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 3. REPORT A BUG Window (full-width below FEEDBACK + RATE) */}
      <BugReportPanel />
    </div>
  );
};

/* ─────────────────────────────────────────────────
   SettingsPage — 5 cards: ACCOUNT · THEME · NUMBER DISPLAY · REVIEW · REFERENCES
───────────────────────────────────────────────── */
const SettingsPage = () => {
  const location = useLocation();
  const [view, setView] = useState(() => location.state?.initialView || null); // null | 'account' | 'theme' | 'number-display' | 'review' | 'references'

  useEffect(() => {
    if (location.state?.initialView) {
      setView(location.state.initialView);
    }
  }, [location.state]);

  return (
    <div className="settings-page-shell">
      <Navbar
        backTo={view ? () => setView(null) : '/'}
        label={view ? 'RETURN TO SETTINGS' : 'RETURN TO MAIN SYSTEM'}
      />
      <div
        className="settings-version-banner"
        aria-label={`Operations Daily POD.VER.${APP_RELEASE_VERSION}`}
      >
        POD.VER.{APP_RELEASE_VERSION}
      </div>

      <div className="settings-stage">
        {!view ? (
          /* Settings Selection — 5 cards in a row */
          <div className="settings-grid">
            <Window
              title="ACCOUNT"
              iconSrc={iconAccount}
              onClick={() => setView('account')}
              altText="Account"
            />
            <Window
              title="THEME"
              iconSrc={iconTheme}
              onClick={() => setView('theme')}
              altText="Change Theme"
            />
            <Window
              title="NUMBER DISPLAY"
              svgIcon={<NumberDisplayIcon />}
              onClick={() => setView('number-display')}
              altText="Number Display Settings"
            />
            <Window
              title="REVIEW"
              iconSrc={iconReview}
              onClick={() => setView('review')}
              altText="Review"
            />
            <Window
              title="REFERENCES"
              svgIcon={<ReferencesIcon />}
              onClick={() => setView('references')}
              altText="Additional References"
            />
          </div>
        ) : view === 'account' ? (
          <AuthModal onClose={() => setView(null)} />
        ) : view === 'theme' ? (
          <ThemePanel />
        ) : view === 'number-display' ? (
          <NumberDisplayPanel />
        ) : view === 'references' ? (
          <ReferencesPanel />
        ) : (
          /* Review = Feedback QR + 5-Star Rating matching Feedback Form.png */
          <ReviewPanel />
        )}
      </div>
    </div>
  );
};

export default SettingsPage;
