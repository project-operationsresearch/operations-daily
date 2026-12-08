import React from 'react';

/**
 * Shared Monochromatic SVG Icons
 * Uses theme-aware CSS variables (currentColor / var(--neon)) for full Dark & Light mode parity.
 */

// 1. Number Display Icon: Fraction (a/b) <-> Decimal (0.00) notation matching Operations Daily retro style
export const NumberDisplayIcon = ({ className = 'w-full h-full' }) => (
  <svg
    viewBox="0 0 200 200"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`settings-number-icon ${className}`}
  >
    {/* Left stacked fraction: 3 / 4 */}
    <text
      x="54"
      y="74"
      textAnchor="middle"
      fill="currentColor"
      fontFamily="Orbitron, monospace"
      fontWeight="800"
      fontSize="38"
    >
      3
    </text>
    <line
      x1="28"
      y1="92"
      x2="80"
      y2="92"
      stroke="currentColor"
      strokeWidth="6"
      strokeLinecap="round"
    />
    <text
      x="54"
      y="134"
      textAnchor="middle"
      fill="currentColor"
      fontFamily="Orbitron, monospace"
      fontWeight="800"
      fontSize="38"
    >
      4
    </text>

    {/* Center bidirectional conversion arrows */}
    <path
      d="M90 80 H116 M109 73 L116 80 L109 87"
      stroke="currentColor"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M116 112 H90 M97 105 L90 112 L97 119"
      stroke="currentColor"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />

    {/* Right decimal badge: .75 */}
    <rect
      x="124"
      y="64"
      width="62"
      height="64"
      rx="10"
      stroke="currentColor"
      strokeWidth="5"
      fill="none"
    />
    <text
      x="155"
      y="108"
      textAnchor="middle"
      fill="currentColor"
      fontFamily="Orbitron, monospace"
      fontWeight="800"
      fontSize="28"
    >
      .75
    </text>

    {/* Precision underline ticks */}
    <line x1="32" y1="164" x2="168" y2="164" stroke="currentColor" strokeWidth="4" strokeLinecap="round" opacity="0.65" />
    <circle cx="52" cy="164" r="4.5" fill="currentColor" />
    <circle cx="100" cy="164" r="4.5" fill="currentColor" />
    <circle cx="148" cy="164" r="4.5" fill="currentColor" />
  </svg>
);

// 2. Trash Can Icon: Standard waste receptacle with lid, handle, and vertical ribs
export const TrashIcon = ({ className = 'w-3.5 h-3.5', style = {} }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    style={{ display: 'inline-block', verticalAlign: 'middle', flexShrink: 0, ...style }}
  >
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    <line x1="10" y1="11" x2="10" y2="17" />
    <line x1="14" y1="11" x2="14" y2="17" />
  </svg>
);
