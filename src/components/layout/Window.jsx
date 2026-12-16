import React from 'react';

/**
 * Window component that displays:
 * 1. A pure scripted vector retro window card (title + svgIcon), matching Image 1 & 2, OR
 * 2. An image asset (iconSrc) as backward-compatible fallback.
 * 3. Optional 'comingSoon' diagonal watermark overlay matching PDF & GUI mockups.
 */
const Window = ({
  iconSrc,
  title,
  svgIcon,
  onClick,
  altText = 'Window Icon',
  className = '',
  comingSoon = false,
  badge = null,
}) => {
  const handleClick = (e) => {
    if (onClick) {
      onClick(e);
    }
  };

  // Structured retro window card is used when title or svgIcon is provided
  const isScripted = Boolean(title || svgIcon);
  const accessibleLabel = comingSoon ? `${title || altText} (Coming Soon)` : (title || altText);

  const comingSoonOverlay = comingSoon ? (
    <div className="window-coming-soon-overlay" aria-hidden="true">
      <div className="window-coming-soon-label">COMING SOON</div>
    </div>
  ) : null;

  return (
    <div
      onClick={handleClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleClick(e);
        }
      }}
      className={`window-card relative cursor-pointer select-none transition-all duration-300 hover:scale-105 active:scale-95 group ${comingSoon ? 'window-card-coming-soon' : ''} ${className}`}
      aria-label={accessibleLabel}
    >
      {isScripted ? (
        /* Render structured scripted retro window card (Matching Image 1 & 2) */
        <div className="scripted-window-card">
          {/* Header Bar with 3 green dots and title */}
          <div className="scripted-window-header">
            <div className="scripted-window-dots">
              <span className="scripted-window-dot" />
              <span className="scripted-window-dot" />
              <span className="scripted-window-dot" />
            </div>
            <div className="scripted-window-title">
              {title || altText}
            </div>
          </div>

          {/* Window Body with embedded Symbol (Image icon or Vector SVG) */}
          <div className="scripted-window-body">
            <div className="scripted-window-icon">
              {iconSrc ? (
                <img
                  src={iconSrc}
                  alt={title || altText}
                  className="w-full h-full object-contain select-none pointer-events-none block transition-all duration-300"
                  loading="eager"
                  draggable={false}
                />
              ) : (
                svgIcon
              )}
            </div>

            {comingSoonOverlay}

            {!comingSoon && badge && (
              <span className={`window-track-badge is-${badge.tone || 'active'}`}>
                {badge.label}
              </span>
            )}
          </div>
        </div>
      ) : (
        /* Image fallback */
        <div className="relative w-full h-full overflow-hidden rounded-[14px] flex items-center justify-center">
          <img
            src={iconSrc}
            alt={altText}
            className="w-full h-full object-contain drop-shadow-[0_8px_20px_rgba(0,0,0,0.8)] group-hover:drop-shadow-[0_0_25px_rgba(74,222,128,0.55)] transition-all duration-300 block"
            loading="eager"
          />

          {comingSoonOverlay}
        </div>
      )}
    </div>
  );
};

export default Window;
