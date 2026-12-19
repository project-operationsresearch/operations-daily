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

// 3. OR II — Dynamic Programming Icon (Multi-stage layered node recursion)
export const DPIcon = ({ className = 'w-full h-full' }) => (
  <svg
    viewBox="0 0 200 200"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`settings-number-icon ${className}`}
  >
    <line x1="34" y1="100" x2="86" y2="54" stroke="currentColor" strokeWidth="4.5" strokeDasharray="6 4" />
    <line x1="34" y1="100" x2="86" y2="146" stroke="currentColor" strokeWidth="4.5" />
    <line x1="86" y1="54" x2="138" y2="54" stroke="currentColor" strokeWidth="4.5" />
    <line x1="86" y1="146" x2="138" y2="54" stroke="currentColor" strokeWidth="5.5" />
    <line x1="86" y1="146" x2="138" y2="146" stroke="currentColor" strokeWidth="4.5" strokeDasharray="6 4" />
    <line x1="138" y1="54" x2="172" y2="100" stroke="currentColor" strokeWidth="5.5" />
    <line x1="138" y1="146" x2="172" y2="100" stroke="currentColor" strokeWidth="4.5" />
    <circle cx="34" cy="100" r="13" fill="var(--bg-panel, #000)" stroke="currentColor" strokeWidth="5" />
    <circle cx="86" cy="54" r="12" fill="var(--bg-panel, #000)" stroke="currentColor" strokeWidth="5" />
    <circle cx="86" cy="146" r="12" fill="currentColor" stroke="currentColor" strokeWidth="5" />
    <circle cx="138" cy="54" r="12" fill="currentColor" stroke="currentColor" strokeWidth="5" />
    <circle cx="138" cy="146" r="12" fill="var(--bg-panel, #000)" stroke="currentColor" strokeWidth="5" />
    <circle cx="172" cy="100" r="13" fill="var(--bg-panel, #000)" stroke="currentColor" strokeWidth="5" />
    <text x="100" y="186" textAnchor="middle" fill="currentColor" fontFamily="Orbitron, monospace" fontWeight="800" fontSize="22">
      fₙ(s)
    </text>
  </svg>
);

// 4. OR II — Queueing Theory Icon (Arrival queue buffer + server + departure)
export const QTIcon = ({ className = 'w-full h-full' }) => (
  <svg
    viewBox="0 0 200 200"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`settings-number-icon ${className}`}
  >
    <text x="34" y="64" textAnchor="middle" fill="currentColor" fontFamily="Orbitron, monospace" fontWeight="800" fontSize="24">
      λ
    </text>
    <path d="M18 96 H46 M38 88 L46 96 L38 104" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    <rect x="52" y="70" width="66" height="52" rx="8" stroke="currentColor" strokeWidth="5" fill="none" />
    <line x1="74" y1="70" x2="74" y2="122" stroke="currentColor" strokeWidth="4" />
    <line x1="96" y1="70" x2="96" y2="122" stroke="currentColor" strokeWidth="4" />
    <circle cx="63" cy="96" r="5" fill="currentColor" />
    <circle cx="85" cy="96" r="5" fill="currentColor" />
    <circle cx="107" cy="96" r="5" fill="currentColor" />
    <circle cx="152" cy="96" r="24" stroke="currentColor" strokeWidth="5" fill="none" />
    <text x="152" y="104" textAnchor="middle" fill="currentColor" fontFamily="Orbitron, monospace" fontWeight="800" fontSize="24">
      μ
    </text>
    <path d="M176 96 H192 M186 90 L192 96 L186 102" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
    <text x="100" y="166" textAnchor="middle" fill="currentColor" fontFamily="Orbitron, monospace" fontWeight="800" fontSize="20">
      A/S/c
    </text>
  </svg>
);

// 5. OR II — Markov Chains Icon (3-state transition graph with self-loop)
export const MCIcon = ({ className = 'w-full h-full' }) => (
  <svg
    viewBox="0 0 200 200"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`settings-number-icon ${className}`}
  >
    <path d="M62 66 Q100 32 138 66" stroke="currentColor" strokeWidth="4.5" fill="none" />
    <path d="M132 54 L140 67 L126 67" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M142 96 L112 138" stroke="currentColor" strokeWidth="4.5" />
    <path d="M88 138 L58 96" stroke="currentColor" strokeWidth="4.5" />
    <path d="M100 164 C118 188 82 188 100 164" stroke="currentColor" strokeWidth="4" fill="none" />
    <circle cx="50" cy="80" r="20" fill="var(--bg-panel, #000)" stroke="currentColor" strokeWidth="5" />
    <circle cx="150" cy="80" r="20" fill="var(--bg-panel, #000)" stroke="currentColor" strokeWidth="5" />
    <circle cx="100" cy="148" r="20" fill="var(--bg-panel, #000)" stroke="currentColor" strokeWidth="5" />
    <text x="50" y="87" textAnchor="middle" fill="currentColor" fontFamily="Orbitron, monospace" fontWeight="800" fontSize="18">S₁</text>
    <text x="150" y="87" textAnchor="middle" fill="currentColor" fontFamily="Orbitron, monospace" fontWeight="800" fontSize="18">S₂</text>
    <text x="100" y="155" textAnchor="middle" fill="currentColor" fontFamily="Orbitron, monospace" fontWeight="800" fontSize="18">S₃</text>
  </svg>
);

// 6. OR II — Inventory Control Icon (EOQ Sawtooth Cycle)
export const ICIcon = ({ className = 'w-full h-full' }) => (
  <svg
    viewBox="0 0 200 200"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`settings-number-icon ${className}`}
  >
    <line x1="28" y1="30" x2="28" y2="152" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
    <line x1="28" y1="152" x2="178" y2="152" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
    <polyline points="28,54 78,152 78,54 128,152 128,54 174,142" stroke="currentColor" strokeWidth="5" strokeLinejoin="round" fill="none" />
    <line x1="28" y1="114" x2="174" y2="114" stroke="currentColor" strokeWidth="3.5" strokeDasharray="7 5" />
    <text x="50" y="44" textAnchor="middle" fill="currentColor" fontFamily="Orbitron, monospace" fontWeight="800" fontSize="20">Q*</text>
    <text x="156" y="106" textAnchor="middle" fill="currentColor" fontFamily="Orbitron, monospace" fontWeight="800" fontSize="16">ROP</text>
  </svg>
);

// 7. OR II — Decision Theory Icon (Decision Square -> Chance Circles)
export const DTIcon = ({ className = 'w-full h-full' }) => (
  <svg
    viewBox="0 0 200 200"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`settings-number-icon ${className}`}
  >
    <line x1="48" y1="100" x2="96" y2="56" stroke="currentColor" strokeWidth="5" />
    <line x1="48" y1="100" x2="96" y2="144" stroke="currentColor" strokeWidth="5" />
    <line x1="112" y1="56" x2="162" y2="38" stroke="currentColor" strokeWidth="4" />
    <line x1="112" y1="56" x2="162" y2="74" stroke="currentColor" strokeWidth="4" />
    <line x1="112" y1="144" x2="162" y2="126" stroke="currentColor" strokeWidth="4" />
    <line x1="112" y1="144" x2="162" y2="162" stroke="currentColor" strokeWidth="4" />
    <rect x="24" y="84" width="32" height="32" rx="4" fill="var(--bg-panel, #000)" stroke="currentColor" strokeWidth="5" />
    <circle cx="104" cy="56" r="14" fill="var(--bg-panel, #000)" stroke="currentColor" strokeWidth="5" />
    <circle cx="104" cy="144" r="14" fill="var(--bg-panel, #000)" stroke="currentColor" strokeWidth="5" />
    <polygon points="166,38 176,32 176,44" fill="currentColor" />
    <polygon points="166,74 176,68 176,80" fill="currentColor" />
    <polygon points="166,126 176,120 176,132" fill="currentColor" />
    <polygon points="166,162 176,156 176,168" fill="currentColor" />
    <text x="58" y="182" textAnchor="middle" fill="currentColor" fontFamily="Orbitron, monospace" fontWeight="800" fontSize="18">EMV</text>
  </svg>
);

export const DAIcon = DTIcon;

// 8. OR II — Game Theory Icon (2x2 Payoff Saddle Matrix)
export const GTIcon = ({ className = 'w-full h-full' }) => (
  <svg
    viewBox="0 0 200 200"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`settings-number-icon ${className}`}
  >
    <rect x="44" y="38" width="112" height="104" rx="8" stroke="currentColor" strokeWidth="5" fill="none" />
    <line x1="100" y1="38" x2="100" y2="142" stroke="currentColor" strokeWidth="4.5" />
    <line x1="44" y1="90" x2="156" y2="90" stroke="currentColor" strokeWidth="4.5" />
    <text x="72" y="72" textAnchor="middle" fill="currentColor" fontFamily="Orbitron, monospace" fontWeight="800" fontSize="22">A</text>
    <text x="128" y="72" textAnchor="middle" fill="currentColor" fontFamily="Orbitron, monospace" fontWeight="800" fontSize="22">B</text>
    <circle cx="72" cy="116" r="10" fill="currentColor" />
    <text x="128" y="124" textAnchor="middle" fill="currentColor" fontFamily="Orbitron, monospace" fontWeight="800" fontSize="22">v*</text>
    <text x="100" y="176" textAnchor="middle" fill="currentColor" fontFamily="Orbitron, monospace" fontWeight="800" fontSize="18">MINIMAX</text>
  </svg>
);

// 9. OR II — Goal Programming Icon (Concentric Priority Target + Deviations)
export const GPIcon = ({ className = 'w-full h-full' }) => (
  <svg
    viewBox="0 0 200 200"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`settings-number-icon ${className}`}
  >
    <circle cx="100" cy="88" r="56" stroke="currentColor" strokeWidth="5" fill="none" />
    <circle cx="100" cy="88" r="36" stroke="currentColor" strokeWidth="4.5" strokeDasharray="8 5" fill="none" />
    <circle cx="100" cy="88" r="14" fill="currentColor" />
    <line x1="28" y1="88" x2="172" y2="88" stroke="currentColor" strokeWidth="3.5" />
    <line x1="100" y1="18" x2="100" y2="156" stroke="currentColor" strokeWidth="3.5" />
    <text x="100" y="182" textAnchor="middle" fill="currentColor" fontFamily="Orbitron, monospace" fontWeight="800" fontSize="18">
      d⁻ / d⁺
    </text>
  </svg>
);

// 10. OR II — Nonlinear / Parabolic Programming Icon (Parabola + Tangent Optimum)
export const NLPIcon = ({ className = 'w-full h-full' }) => (
  <svg
    viewBox="0 0 200 200"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`settings-number-icon ${className}`}
  >
    <line x1="28" y1="146" x2="174" y2="146" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" />
    <line x1="100" y1="26" x2="100" y2="156" stroke="currentColor" strokeWidth="3.5" strokeDasharray="5 5" />
    <path d="M36 140 Q100 -10 164 140" stroke="currentColor" strokeWidth="6" fill="none" strokeLinecap="round" />
    <line x1="56" y1="65" x2="144" y2="65" stroke="currentColor" strokeWidth="4" />
    <circle cx="100" cy="65" r="10" fill="currentColor" />
    <text x="100" y="180" textAnchor="middle" fill="currentColor" fontFamily="Orbitron, monospace" fontWeight="800" fontSize="18">
      ∇f = 0
    </text>
  </svg>
);

// 11. Course Hub — Operations Management (OM) Icon (Gear + Flow Arrow)
export const OMIcon = ({ className = 'w-full h-full' }) => (
  <svg
    viewBox="0 0 200 200"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`settings-number-icon ${className}`}
  >
    <circle cx="88" cy="92" r="32" stroke="currentColor" strokeWidth="5.5" />
    <circle cx="88" cy="92" r="12" fill="currentColor" />
    <path
      d="M88 46 V58 M88 126 V138 M42 92 H54 M122 92 H134 M55 59 L64 68 M112 116 L121 125 M55 125 L64 116 M112 68 L121 59"
      stroke="currentColor"
      strokeWidth="6"
      strokeLinecap="round"
    />
    <path d="M132 76 H172 M162 66 L172 76 L162 86" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M132 108 H172 M162 98 L172 108 L162 118" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
    <text x="100" y="178" textAnchor="middle" fill="currentColor" fontFamily="Orbitron, monospace" fontWeight="800" fontSize="22">
      OPS MGMT
    </text>
  </svg>
);

// 12. OM — Scheduling Theory (ST) Icon (Gantt Sequence Bars & Timeline)
export const STIcon = ({ className = 'w-full h-full' }) => (
  <svg
    viewBox="0 0 200 200"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`settings-number-icon ${className}`}
  >
    <line x1="30" y1="34" x2="30" y2="148" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
    <line x1="30" y1="148" x2="176" y2="148" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
    <rect x="38" y="46" width="54" height="20" rx="4" fill="currentColor" />
    <rect x="68" y="78" width="66" height="20" rx="4" stroke="currentColor" strokeWidth="4.5" fill="var(--bg-panel, #000)" />
    <rect x="104" y="110" width="62" height="20" rx="4" fill="currentColor" />
    <line x1="142" y1="36" x2="142" y2="148" stroke="currentColor" strokeWidth="3.5" strokeDasharray="6 5" />
    <text x="100" y="180" textAnchor="middle" fill="currentColor" fontFamily="Orbitron, monospace" fontWeight="800" fontSize="19">
      C<tspan dy="5" fontSize="13">max</tspan>
    </text>
  </svg>
);

// 13. OM — Facility Location (FL) Icon (Coordinate Grid & Weighted Centroid)
export const FLIcon = ({ className = 'w-full h-full' }) => (
  <svg
    viewBox="0 0 200 200"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`settings-number-icon ${className}`}
  >
    <line x1="32" y1="32" x2="32" y2="148" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
    <line x1="32" y1="148" x2="174" y2="148" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
    <line x1="60" y1="62" x2="106" y2="92" stroke="currentColor" strokeWidth="3.5" strokeDasharray="5 4" />
    <line x1="152" y1="54" x2="106" y2="92" stroke="currentColor" strokeWidth="3.5" strokeDasharray="5 4" />
    <line x1="138" y1="126" x2="106" y2="92" stroke="currentColor" strokeWidth="3.5" strokeDasharray="5 4" />
    <circle cx="60" cy="62" r="9" fill="var(--bg-panel, #000)" stroke="currentColor" strokeWidth="4.5" />
    <circle cx="152" cy="54" r="9" fill="var(--bg-panel, #000)" stroke="currentColor" strokeWidth="4.5" />
    <circle cx="138" cy="126" r="9" fill="var(--bg-panel, #000)" stroke="currentColor" strokeWidth="4.5" />
    <circle cx="106" cy="92" r="13" fill="currentColor" />
    <line x1="106" y1="70" x2="106" y2="114" stroke="var(--bg-panel, #000)" strokeWidth="3.5" />
    <line x1="84" y1="92" x2="128" y2="92" stroke="var(--bg-panel, #000)" strokeWidth="3.5" />
    <text x="100" y="180" textAnchor="middle" fill="currentColor" fontFamily="Orbitron, monospace" fontWeight="800" fontSize="19">
      (x*, y*)
    </text>
  </svg>
);

// 14. OM — Facility Layout & Line Balancing (LY) Icon (2x2 Department Swap Grid)
export const LYIcon = ({ className = 'w-full h-full' }) => (
  <svg
    viewBox="0 0 200 200"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`settings-number-icon ${className}`}
  >
    <rect x="40" y="36" width="54" height="46" rx="6" stroke="currentColor" strokeWidth="4.5" fill="none" />
    <rect x="106" y="36" width="54" height="46" rx="6" stroke="currentColor" strokeWidth="4.5" fill="none" />
    <rect x="40" y="94" width="54" height="46" rx="6" stroke="currentColor" strokeWidth="4.5" fill="none" />
    <rect x="106" y="94" width="54" height="46" rx="6" stroke="currentColor" strokeWidth="4.5" fill="currentColor" fillOpacity="0.18" />
    <path d="M74 60 L126 116 M116 116 H126 V106" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M126 60 L74 116 M84 116 H74 V106" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
    <text x="100" y="178" textAnchor="middle" fill="currentColor" fontFamily="Orbitron, monospace" fontWeight="800" fontSize="18">
      CRAFT / RPW
    </text>
  </svg>
);

// 15. Home — Visual Optimization Graphing Icon (2D Feasible Region & Optimal Vertex)
export const VisualIcon = ({ className = 'w-full h-full' }) => (
  <svg
    viewBox="0 0 200 200"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`settings-number-icon ${className}`}
  >
    {/* Coordinate axes */}
    <path d="M36 28 V152 H174" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M29 36 L36 26 L43 36" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M166 145 L176 152 L166 159" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />

    {/* Shaded LP feasible region polygon */}
    <polygon
      points="36,152 36,68 92,68 134,110 134,152"
      fill="currentColor"
      fillOpacity="0.2"
    />

    {/* Constraint boundary lines */}
    <line x1="36" y1="68" x2="152" y2="68" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    <line x1="64" y1="40" x2="162" y2="138" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    <line x1="134" y1="48" x2="134" y2="152" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />

    {/* Iso-profit objective line tangent at optimal vertex */}
    <line x1="58" y1="42" x2="148" y2="104" stroke="currentColor" strokeWidth="3.5" strokeDasharray="6 5" strokeLinecap="round" />

    {/* Feasible corner vertices */}
    <circle cx="36" cy="68" r="6" fill="var(--bg-panel, #000)" stroke="currentColor" strokeWidth="4" />
    <circle cx="134" cy="110" r="6" fill="var(--bg-panel, #000)" stroke="currentColor" strokeWidth="4" />
    <circle cx="134" cy="152" r="6" fill="var(--bg-panel, #000)" stroke="currentColor" strokeWidth="4" />

    {/* Highlighted optimal corner vertex */}
    <circle cx="92" cy="68" r="9.5" fill="currentColor" />
    <circle cx="92" cy="68" r="14" stroke="currentColor" strokeWidth="2.5" opacity="0.65" />

    <text x="100" y="182" textAnchor="middle" fill="currentColor" fontFamily="Orbitron, monospace" fontWeight="800" fontSize="18">
      GRAPH / NET
    </text>
  </svg>
);

// 16. OM — Forecasting & Aggregate Planning (FC) Icon (Trend Curve + Forecast Projection)
export const ForecastingIcon = ({ className = 'w-full h-full' }) => (
  <svg
    viewBox="0 0 200 200"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`settings-number-icon ${className}`}
  >
    <path d="M32 32 V146 H172" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    <line x1="32" y1="112" x2="172" y2="112" stroke="currentColor" strokeWidth="2" strokeDasharray="4 6" opacity="0.45" />
    <line x1="32" y1="76" x2="172" y2="76" stroke="currentColor" strokeWidth="2" strokeDasharray="4 6" opacity="0.45" />
    <polyline
      points="46,126 74,98 102,108 130,74"
      stroke="currentColor"
      strokeWidth="4.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
    <line x1="130" y1="74" x2="164" y2="48" stroke="currentColor" strokeWidth="4.5" strokeDasharray="7 5" strokeLinecap="round" />
    <polygon points="168,45 154,48 162,58" fill="currentColor" />
    <circle cx="46" cy="126" r="5.5" fill="var(--bg-panel, #000)" stroke="currentColor" strokeWidth="3.5" />
    <circle cx="74" cy="98" r="5.5" fill="var(--bg-panel, #000)" stroke="currentColor" strokeWidth="3.5" />
    <circle cx="102" cy="108" r="5.5" fill="var(--bg-panel, #000)" stroke="currentColor" strokeWidth="3.5" />
    <circle cx="130" cy="74" r="7" fill="currentColor" />
    <text x="100" y="180" textAnchor="middle" fill="currentColor" fontFamily="Orbitron, monospace" fontWeight="800" fontSize="18">
      FORECAST
    </text>
  </svg>
);

// 17. OM — Cost–Benefit Analysis (CB) Icon (Balanced Scale / Benefit-to-Cost Ratio)
export const CostBenefitIcon = ({ className = 'w-full h-full' }) => (
  <svg
    viewBox="0 0 200 200"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`settings-number-icon ${className}`}
  >
    <line x1="100" y1="34" x2="100" y2="142" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
    <line x1="68" y1="142" x2="132" y2="142" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" />
    <line x1="42" y1="62" x2="158" y2="46" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" />
    <circle cx="100" cy="54" r="6.5" fill="currentColor" />
    {/* Left pan (Costs) */}
    <path d="M42 62 L28 96 H56 L42 62 Z" stroke="currentColor" strokeWidth="3.5" strokeLinejoin="round" fill="none" />
    <path d="M26 96 C26 110 58 110 58 96 Z" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="3.5" />
    {/* Right pan (Benefits) */}
    <path d="M158 46 L144 82 H172 L158 46 Z" stroke="currentColor" strokeWidth="3.5" strokeLinejoin="round" fill="none" />
    <path d="M142 82 C142 96 174 96 174 82 Z" fill="currentColor" fillOpacity="0.35" stroke="currentColor" strokeWidth="3.5" />
    <text x="100" y="180" textAnchor="middle" fill="currentColor" fontFamily="Orbitron, monospace" fontWeight="800" fontSize="18">
      B / C ≥ 1
    </text>
  </svg>
);

// 18. OM — Lean, Total Productive Maintenance & Quality (LQ) Icon (Control Limits + Cpk Gauge)
export const LeanQualityIcon = ({ className = 'w-full h-full' }) => (
  <svg
    viewBox="0 0 200 200"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`settings-number-icon ${className}`}
  >
    <rect x="30" y="34" width="140" height="110" rx="8" stroke="currentColor" strokeWidth="4.5" fill="none" />
    {/* UCL and LCL dashed lines */}
    <line x1="42" y1="54" x2="158" y2="54" stroke="currentColor" strokeWidth="3" strokeDasharray="6 4" />
    <line x1="42" y1="124" x2="158" y2="124" stroke="currentColor" strokeWidth="3" strokeDasharray="6 4" />
    {/* Center Line */}
    <line x1="42" y1="89" x2="158" y2="89" stroke="currentColor" strokeWidth="2.5" opacity="0.55" />
    {/* SPC Control Signal */}
    <polyline
      points="46,96 68,72 90,104 114,68 136,92 156,82"
      stroke="currentColor"
      strokeWidth="4"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
    <circle cx="68" cy="72" r="5" fill="currentColor" />
    <circle cx="114" cy="68" r="5" fill="currentColor" />
    <circle cx="156" cy="82" r="5.5" fill="var(--bg-panel, #000)" stroke="currentColor" strokeWidth="3.5" />
    <text x="100" y="180" textAnchor="middle" fill="currentColor" fontFamily="Orbitron, monospace" fontWeight="800" fontSize="18">
      OEE / SPC
    </text>
  </svg>
);

// 19. Settings — Additional References Icon (Open Book & Bookmark Emblem)
export const ReferencesIcon = ({ className = 'w-full h-full' }) => (
  <svg
    viewBox="0 0 200 200"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`settings-number-icon ${className}`}
  >
    {/* Left & Right Book Covers */}
    <path
      d="M28 50 C54 42 82 46 100 60 C118 46 146 42 172 50 V150 C146 142 118 146 100 160 C82 146 54 142 28 150 Z"
      stroke="currentColor"
      strokeWidth="5.5"
      strokeLinejoin="round"
      fill="currentColor"
      fillOpacity="0.08"
    />
    {/* Center Spine */}
    <line x1="100" y1="60" x2="100" y2="160" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" />
    {/* Left Page Lines */}
    <line x1="44" y1="74" x2="84" y2="78" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    <line x1="44" y1="96" x2="84" y2="100" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    <line x1="44" y1="118" x2="80" y2="122" stroke="currentColor" strokeWidth="4" strokeLinecap="round" opacity="0.7" />
    {/* Right Page Lines */}
    <line x1="116" y1="78" x2="156" y2="74" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    <line x1="116" y1="100" x2="156" y2="96" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    <line x1="118" y1="122" x2="154" y2="118" stroke="currentColor" strokeWidth="4" strokeLinecap="round" opacity="0.7" />
    {/* Bookmark Ribbon */}
    <path
      d="M132 45 V90 L142 82 L152 90 V47"
      fill="currentColor"
      fillOpacity="0.35"
      stroke="currentColor"
      strokeWidth="3.5"
      strokeLinejoin="round"
    />
  </svg>
);


/* ── Visual Studio 12-Module Icons (v4.0.0) ── */

export const Opt2DIcon = ({ className = 'w-full h-full' }) => (
  <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" className={`settings-number-icon ${className}`}>
    <line x1="34" y1="28" x2="34" y2="166" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
    <line x1="34" y1="166" x2="172" y2="166" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
    <polygon points="34,166 34,82 88,68 134,110 134,166" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="4.5" strokeLinejoin="round" />
    <line x1="26" y1="54" x2="162" y2="118" stroke="currentColor" strokeWidth="4" strokeDasharray="7 6" />
    <circle cx="88" cy="68" r="9" fill="currentColor" />
    <circle cx="134" cy="110" r="6" fill="currentColor" opacity="0.7" />
  </svg>
);

export const Opt3DIcon = ({ className = 'w-full h-full' }) => (
  <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" className={`settings-number-icon ${className}`}>
    <line x1="100" y1="26" x2="100" y2="108" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    <line x1="100" y1="108" x2="34" y2="148" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    <line x1="100" y1="108" x2="166" y2="148" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    <polygon points="100,44 150,74 150,128 100,158 50,128 50,74" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="5" strokeLinejoin="round" />
    <polyline points="50,74 100,104 150,74" stroke="currentColor" strokeWidth="4" fill="none" />
    <line x1="100" y1="104" x2="100" y2="158" stroke="currentColor" strokeWidth="4" />
    <circle cx="100" cy="44" r="7" fill="currentColor" />
    <circle cx="150" cy="74" r="6" fill="currentColor" />
  </svg>
);

export const PertCpmIcon = ({ className = 'w-full h-full' }) => (
  <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" className={`settings-number-icon ${className}`}>
    <rect x="20" y="82" width="40" height="36" rx="5" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="4.5" />
    <rect x="80" y="34" width="40" height="36" rx="5" fill="currentColor" fillOpacity="0.28" stroke="currentColor" strokeWidth="5" />
    <rect x="80" y="130" width="40" height="36" rx="5" fill="currentColor" fillOpacity="0.1" stroke="currentColor" strokeWidth="4" />
    <rect x="140" y="82" width="40" height="36" rx="5" fill="currentColor" fillOpacity="0.28" stroke="currentColor" strokeWidth="5" />
    <line x1="60" y1="94" x2="80" y2="56" stroke="currentColor" strokeWidth="4.5" />
    <line x1="60" y1="106" x2="80" y2="144" stroke="currentColor" strokeWidth="3.5" strokeDasharray="5 4" />
    <line x1="120" y1="56" x2="140" y2="94" stroke="currentColor" strokeWidth="4.5" />
    <line x1="120" y1="144" x2="140" y2="106" stroke="currentColor" strokeWidth="3.5" strokeDasharray="5 4" />
  </svg>
);

export const NetFlowIcon = ({ className = 'w-full h-full' }) => (
  <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" className={`settings-number-icon ${className}`}>
    <circle cx="36" cy="100" r="15" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="4.5" />
    <circle cx="100" cy="46" r="15" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeWidth="4.5" />
    <circle cx="100" cy="154" r="15" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeWidth="4.5" />
    <circle cx="164" cy="100" r="15" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="4.5" />
    <line x1="49" y1="90" x2="87" y2="56" stroke="currentColor" strokeWidth="4.5" />
    <line x1="49" y1="110" x2="87" y2="144" stroke="currentColor" strokeWidth="4.5" />
    <line x1="100" y1="61" x2="100" y2="139" stroke="currentColor" strokeWidth="3.5" />
    <line x1="113" y1="56" x2="151" y2="90" stroke="currentColor" strokeWidth="4.5" />
    <line x1="113" y1="144" x2="151" y2="110" stroke="currentColor" strokeWidth="4.5" />
    <line x1="130" y1="26" x2="130" y2="174" stroke="currentColor" strokeWidth="3.5" strokeDasharray="6 6" opacity="0.7" />
  </svg>
);

export const DecTreeIcon = ({ className = 'w-full h-full' }) => (
  <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" className={`settings-number-icon ${className}`}>
    <rect x="22" y="84" width="28" height="28" rx="3" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="4.5" />
    <circle cx="100" cy="54" r="14" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="4.5" />
    <circle cx="100" cy="146" r="14" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeWidth="4.5" />
    <polygon points="168,28 182,52 154,52" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="4" />
    <polygon points="168,68 182,92 154,92" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeWidth="4" />
    <polygon points="168,124 182,148 154,148" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeWidth="4" />
    <line x1="50" y1="92" x2="87" y2="60" stroke="currentColor" strokeWidth="4.5" />
    <line x1="50" y1="104" x2="87" y2="140" stroke="currentColor" strokeWidth="4" />
    <line x1="114" y1="50" x2="156" y2="42" stroke="currentColor" strokeWidth="4" />
    <line x1="114" y1="60" x2="156" y2="80" stroke="currentColor" strokeWidth="4" />
    <line x1="114" y1="146" x2="156" y2="138" stroke="currentColor" strokeWidth="4" />
  </svg>
);

export const MarkovVizIcon = ({ className = 'w-full h-full' }) => (
  <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" className={`settings-number-icon ${className}`}>
    <circle cx="54" cy="124" r="22" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="4.5" />
    <circle cx="146" cy="124" r="22" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="4.5" />
    <circle cx="100" cy="52" r="22" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="4.5" />
    <circle cx="100" cy="52" r="14" stroke="currentColor" strokeWidth="2.5" opacity="0.7" />
    <path d="M72 114 Q100 94 128 114" stroke="currentColor" strokeWidth="4" fill="none" />
    <path d="M128 134 Q100 154 72 134" stroke="currentColor" strokeWidth="4" fill="none" />
    <path d="M64 104 Q72 78 82 68" stroke="currentColor" strokeWidth="4" fill="none" />
    <path d="M136 104 Q128 78 118 68" stroke="currentColor" strokeWidth="4" fill="none" />
    <path d="M36 112 C14 84 44 68 54 102" stroke="currentColor" strokeWidth="3.5" fill="none" />
  </svg>
);

export const QueueSimIcon = ({ className = 'w-full h-full' }) => (
  <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" className={`settings-number-icon ${className}`}>
    <circle cx="34" cy="100" r="11" fill="currentColor" fillOpacity="0.4" stroke="currentColor" strokeWidth="4" />
    <circle cx="66" cy="100" r="11" fill="currentColor" fillOpacity="0.7" stroke="currentColor" strokeWidth="4" />
    <circle cx="98" cy="100" r="11" fill="currentColor" stroke="currentColor" strokeWidth="4" />
    <line x1="20" y1="74" x2="114" y2="74" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    <line x1="20" y1="126" x2="114" y2="126" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    <rect x="130" y="42" width="46" height="44" rx="8" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="4.5" />
    <rect x="130" y="114" width="46" height="44" rx="8" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeWidth="4.5" />
    <path d="M110 92 L130 66 M110 108 L130 136" stroke="currentColor" strokeWidth="3.5" strokeDasharray="4 4" />
  </svg>
);

export const FishboneIcon = ({ className = 'w-full h-full' }) => (
  <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" className={`settings-number-icon ${className}`}>
    <line x1="24" y1="100" x2="136" y2="100" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" />
    <polygon points="136,72 178,100 136,128" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="4.5" strokeLinejoin="round" />
    <line x1="56" y1="42" x2="82" y2="100" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" />
    <line x1="98" y1="42" x2="124" y2="100" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" />
    <line x1="56" y1="158" x2="82" y2="100" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" />
    <line x1="98" y1="158" x2="124" y2="100" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" />
    <line x1="40" y1="68" x2="68" y2="68" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
    <line x1="84" y1="132" x2="110" y2="132" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
  </svg>
);

export const WhyWhyIcon = ({ className = 'w-full h-full' }) => (
  <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" className={`settings-number-icon ${className}`}>
    <rect x="20" y="82" width="38" height="36" rx="5" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="4.5" />
    <rect x="82" y="42" width="38" height="34" rx="5" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="4" />
    <rect x="82" y="124" width="38" height="34" rx="5" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="4" />
    <rect x="144" y="26" width="36" height="28" rx="5" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="4" />
    <rect x="144" y="72" width="36" height="28" rx="5" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeWidth="4" />
    <rect x="144" y="128" width="36" height="28" rx="5" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="4" />
    <path d="M58 94 L82 60 M58 106 L82 140 M120 56 L144 40 M120 64 L144 86 M120 142 L144 142" stroke="currentColor" strokeWidth="4" />
  </svg>
);

export const RelChartIcon = ({ className = 'w-full h-full' }) => (
  <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" className={`settings-number-icon ${className}`}>
    <polygon points="55,10 145,100 55,190" stroke="currentColor" strokeWidth="4.2" strokeLinejoin="round" />
    <line x1="55" y1="46" x2="73" y2="28" stroke="currentColor" strokeWidth="3.8" strokeLinecap="round" />
    <line x1="55" y1="82" x2="91" y2="46" stroke="currentColor" strokeWidth="3.8" strokeLinecap="round" />
    <line x1="55" y1="118" x2="109" y2="64" stroke="currentColor" strokeWidth="3.8" strokeLinecap="round" />
    <line x1="55" y1="154" x2="127" y2="82" stroke="currentColor" strokeWidth="3.8" strokeLinecap="round" />
    <line x1="55" y1="46" x2="127" y2="118" stroke="currentColor" strokeWidth="3.8" strokeLinecap="round" />
    <line x1="55" y1="82" x2="109" y2="136" stroke="currentColor" strokeWidth="3.8" strokeLinecap="round" />
    <line x1="55" y1="118" x2="91" y2="154" stroke="currentColor" strokeWidth="3.8" strokeLinecap="round" />
    <line x1="55" y1="154" x2="73" y2="172" stroke="currentColor" strokeWidth="3.8" strokeLinecap="round" />
    <text x="73" y="46" fill="currentColor" fontSize="16" fontWeight="600" textAnchor="middle" dominantBaseline="central">E</text>
    <text x="73" y="82" fill="currentColor" fontSize="16" fontWeight="600" textAnchor="middle" dominantBaseline="central">A</text>
    <text x="73" y="118" fill="currentColor" fontSize="16" fontWeight="600" textAnchor="middle" dominantBaseline="central">U</text>
    <text x="73" y="154" fill="currentColor" fontSize="16" fontWeight="600" textAnchor="middle" dominantBaseline="central">O</text>
    <text x="91" y="64" fill="currentColor" fontSize="16" fontWeight="600" textAnchor="middle" dominantBaseline="central">I</text>
    <text x="91" y="100" fill="currentColor" fontSize="16" fontWeight="600" textAnchor="middle" dominantBaseline="central">O</text>
    <text x="91" y="136" fill="currentColor" fontSize="16" fontWeight="600" textAnchor="middle" dominantBaseline="central">U</text>
    <text x="109" y="82" fill="currentColor" fontSize="16" fontWeight="600" textAnchor="middle" dominantBaseline="central">U</text>
    <text x="109" y="118" fill="currentColor" fontSize="16" fontWeight="600" textAnchor="middle" dominantBaseline="central">O</text>
    <text x="127" y="100" fill="currentColor" fontSize="16" fontWeight="600" textAnchor="middle" dominantBaseline="central">U</text>
  </svg>
);

export const LayoutVizIcon = ({ className = 'w-full h-full' }) => (
  <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" className={`settings-number-icon ${className}`}>
    <rect x="26" y="34" width="148" height="132" rx="6" stroke="currentColor" strokeWidth="5" fill="none" />
    <rect x="34" y="42" width="62" height="54" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="3.5" />
    <rect x="104" y="42" width="62" height="54" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeWidth="3.5" />
    <rect x="34" y="104" width="62" height="54" fill="currentColor" fillOpacity="0.12" stroke="currentColor" strokeWidth="3.5" />
    <rect x="104" y="104" width="62" height="54" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="3.5" />
    <path d="M65 69 L135 69 L135 131" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="65" cy="69" r="5" fill="currentColor" />
    <circle cx="135" cy="131" r="5" fill="currentColor" />
  </svg>
);

export const VsmIcon = ({ className = 'w-full h-full' }) => (
  <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" className={`settings-number-icon ${className}`}>
    {/* Top-left speech bubble + clock */}
    <path
      d="M22 14 H74 Q78 14 78 18 V54 Q78 58 74 58 H68 V71 L55 58 H22 Q18 58 18 54 V18 Q18 14 22 14 Z"
      stroke="currentColor"
      strokeWidth="6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="48" cy="36" r="13.5" stroke="currentColor" strokeWidth="5.5" />
    <path d="M48 28 V36 L54 40" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />

    {/* Top-right speech bubble + dollar sign */}
    <path
      d="M126 14 H178 Q182 14 182 18 V54 Q182 58 178 58 H145 L132 71 V58 H126 Q122 58 122 54 V18 Q122 14 126 14 Z"
      stroke="currentColor"
      strokeWidth="6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path d="M152 21 V51" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" />
    <path
      d="M159 29 C159 24.5 145 24.5 145 30 C145 35 159 35 159 41.5 C159 47 145 47 145 42"
      stroke="currentColor"
      strokeWidth="5.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />

    {/* Middle row: 3 process boxes + arrows */}
    <rect x="12" y="88" width="38" height="30" rx="2.5" stroke="currentColor" strokeWidth="6" strokeLinejoin="round" />
    <rect x="81" y="88" width="38" height="30" rx="2.5" stroke="currentColor" strokeWidth="6" strokeLinejoin="round" />
    <rect x="150" y="88" width="38" height="30" rx="2.5" stroke="currentColor" strokeWidth="6" strokeLinejoin="round" />
    <path d="M52 103 H74 M67 96 L74 103 L67 110" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M121 103 H143 M136 96 L143 103 L136 110" stroke="currentColor" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />

    {/* Bottom row: 4 fan-out boxes */}
    <path
      d="M100 118 L34 160 M100 118 L77 160 M100 118 L123 160 M100 118 L166 160"
      stroke="currentColor"
      strokeWidth="6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <rect x="13" y="160" width="36" height="28" rx="2.5" stroke="currentColor" strokeWidth="6" strokeLinejoin="round" />
    <rect x="59" y="160" width="36" height="28" rx="2.5" stroke="currentColor" strokeWidth="6" strokeLinejoin="round" />
    <rect x="105" y="160" width="36" height="28" rx="2.5" stroke="currentColor" strokeWidth="6" strokeLinejoin="round" />
    <rect x="151" y="160" width="36" height="28" rx="2.5" stroke="currentColor" strokeWidth="6" strokeLinejoin="round" />
  </svg>
);

export const SpcChartIcon = ({ className = 'w-full h-full' }) => (
  <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" className={`settings-number-icon ${className}`}>
    {/* Frame axes */}
    <path d="M26 30 V168 H176" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
    {/* UCL & LCL dashed lines */}
    <line x1="28" y1="52" x2="174" y2="52" stroke="currentColor" strokeWidth="4" strokeDasharray="8 7" strokeOpacity="0.85" />
    <line x1="28" y1="142" x2="174" y2="142" stroke="currentColor" strokeWidth="4" strokeDasharray="8 7" strokeOpacity="0.85" />
    {/* Center Line (CL) */}
    <line x1="28" y1="97" x2="174" y2="97" stroke="currentColor" strokeWidth="3.5" strokeOpacity="0.5" />
    {/* Subgroup polyline */}
    <polyline
      points="42,108 68,84 94,116 120,76 146,36 168,88"
      stroke="currentColor"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
    <circle cx="42" cy="108" r="5" fill="currentColor" />
    <circle cx="68" cy="84" r="5" fill="currentColor" />
    <circle cx="94" cy="116" r="5" fill="currentColor" />
    <circle cx="120" cy="76" r="5" fill="currentColor" />
    {/* Ringed out-of-control point */}
    <circle cx="146" cy="36" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
    <circle cx="146" cy="36" r="4.5" fill="currentColor" />
    <circle cx="168" cy="88" r="5" fill="currentColor" />
  </svg>
);

export const ParetoChartIcon = ({ className = 'w-full h-full' }) => (
  <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" className={`settings-number-icon ${className}`}>
    {/* Axes */}
    <path d="M26 30 V168 H174 V30" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
    {/* 4 Descending frequency bars */}
    <rect x="38" y="68" width="24" height="100" rx="2" fill="currentColor" fillOpacity="0.32" stroke="currentColor" strokeWidth="4" />
    <rect x="70" y="102" width="24" height="66" rx="2" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="4" />
    <rect x="102" y="130" width="24" height="38" rx="2" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="4" />
    <rect x="134" y="148" width="24" height="20" rx="2" fill="currentColor" fillOpacity="0.10" stroke="currentColor" strokeWidth="4" />
    {/* 80% Dashed cutoff line */}
    <line x1="28" y1="60" x2="172" y2="60" stroke="currentColor" strokeWidth="3.5" strokeDasharray="7 6" strokeOpacity="0.7" />
    {/* Cumulative percentage polyline */}
    <polyline
      points="50,104 82,66 114,48 146,40"
      stroke="currentColor"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
    <circle cx="50" cy="104" r="5" fill="currentColor" />
    <circle cx="82" cy="66" r="5" fill="currentColor" />
    <circle cx="114" cy="48" r="5" fill="currentColor" />
    <circle cx="146" cy="40" r="5" fill="currentColor" />
  </svg>
);

export const QcStatsPlotIcon = ({ className = 'w-full h-full' }) => (
  <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" className={`settings-number-icon ${className}`}>
    {/* Axes */}
    <path d="M26 30 V168 H176" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
    {/* 4 Histogram bars */}
    <rect x="38" y="114" width="26" height="54" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="3.5" />
    <rect x="64" y="72" width="26" height="96" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="3.5" />
    <rect x="90" y="56" width="26" height="112" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="3.5" />
    <rect x="116" y="100" width="26" height="68" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="3.5" />
    {/* Scatter trendline + points */}
    <line x1="42" y1="142" x2="164" y2="50" stroke="currentColor" strokeWidth="4.5" strokeDasharray="7 5" strokeLinecap="round" />
    <circle cx="50" cy="134" r="5.5" fill="currentColor" />
    <circle cx="82" cy="108" r="5.5" fill="currentColor" />
    <circle cx="116" cy="86" r="5.5" fill="currentColor" />
    <circle cx="152" cy="56" r="5.5" fill="currentColor" />
  </svg>
);

export const AffinityRelationsIcon = ({ className = 'w-full h-full' }) => (
  <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" className={`settings-number-icon ${className}`}>
    {/* 3 Affinity Cluster Columns */}
    <rect x="22" y="34" width="44" height="132" rx="6" stroke="currentColor" strokeWidth="4.5" fill="currentColor" fillOpacity="0.08" />
    <rect x="78" y="34" width="44" height="132" rx="6" stroke="currentColor" strokeWidth="4.5" fill="currentColor" fillOpacity="0.08" />
    <rect x="134" y="34" width="44" height="132" rx="6" stroke="currentColor" strokeWidth="4.5" fill="currentColor" fillOpacity="0.08" />
    {/* Header bars */}
    <line x1="22" y1="58" x2="66" y2="58" stroke="currentColor" strokeWidth="4" />
    <line x1="78" y1="58" x2="122" y2="58" stroke="currentColor" strokeWidth="4" />
    <line x1="134" y1="58" x2="178" y2="58" stroke="currentColor" strokeWidth="4" />
    {/* Idea cards */}
    <rect x="30" y="70" width="28" height="22" rx="3" stroke="currentColor" strokeWidth="3.5" fill="currentColor" fillOpacity="0.18" />
    <rect x="30" y="102" width="28" height="22" rx="3" stroke="currentColor" strokeWidth="3.5" />
    <rect x="86" y="70" width="28" height="22" rx="3" stroke="currentColor" strokeWidth="3.5" />
    <rect x="86" y="102" width="28" height="22" rx="3" stroke="currentColor" strokeWidth="3.5" fill="currentColor" fillOpacity="0.18" />
    <rect x="142" y="70" width="28" height="22" rx="3" stroke="currentColor" strokeWidth="3.5" fill="currentColor" fillOpacity="0.18" />
    {/* Directed relation arrow across columns */}
    <path d="M58 81 H80 M73 74 L80 81 L73 88" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M114 113 H142 M135 106 L142 113 L135 120" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const TreePdpcIcon = ({ className = 'w-full h-full' }) => (
  <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" className={`settings-number-icon ${className}`}>
    {/* Root node */}
    <rect x="20" y="80" width="38" height="40" rx="5" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="5" />
    {/* Level 2 nodes */}
    <rect x="82" y="42" width="36" height="32" rx="5" stroke="currentColor" strokeWidth="4.5" />
    <rect x="82" y="126" width="36" height="32" rx="5" stroke="currentColor" strokeWidth="4.5" strokeDasharray="6 4" />
    {/* Level 3 leaves: O (circle) and X (cross) */}
    <circle cx="160" cy="44" r="14" stroke="currentColor" strokeWidth="4.5" />
    <path d="M150 76 L170 96 M170 76 L150 96" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" />
    <circle cx="160" cy="142" r="14" stroke="currentColor" strokeWidth="4.5" fill="currentColor" fillOpacity="0.18" />
    {/* Connectors */}
    <path d="M58 100 C70 100, 70 58, 82 58" stroke="currentColor" strokeWidth="4" fill="none" />
    <path d="M58 100 C70 100, 70 142, 82 142" stroke="currentColor" strokeWidth="4" strokeDasharray="5 4" fill="none" />
    <path d="M118 58 C132 58, 132 44, 145 44" stroke="currentColor" strokeWidth="4" fill="none" />
    <path d="M118 58 C132 58, 132 86, 145 86" stroke="currentColor" strokeWidth="4" fill="none" />
    <line x1="118" y1="142" x2="145" y2="142" stroke="currentColor" strokeWidth="4" />
  </svg>
);

export const MatrixPrioritizationIcon = ({ className = 'w-full h-full' }) => (
  <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" className={`settings-number-icon ${className}`}>
    {/* 3x3 Matrix grid */}
    <rect x="28" y="34" width="144" height="108" rx="6" stroke="currentColor" strokeWidth="5" />
    <line x1="76" y1="34" x2="76" y2="142" stroke="currentColor" strokeWidth="4" />
    <line x1="124" y1="34" x2="124" y2="142" stroke="currentColor" strokeWidth="4" />
    <line x1="28" y1="70" x2="172" y2="70" stroke="currentColor" strokeWidth="4" />
    <line x1="28" y1="106" x2="172" y2="106" stroke="currentColor" strokeWidth="4" />
    {/* Relationship symbols: ● ○ △ */}
    <circle cx="52" cy="52" r="9" fill="currentColor" />
    <circle cx="100" cy="52" r="8" stroke="currentColor" strokeWidth="4" />
    <polygon points="148,43 157,60 139,60" stroke="currentColor" strokeWidth="3.5" fill="none" strokeLinejoin="round" />
    <circle cx="100" cy="88" r="9" fill="currentColor" />
    <circle cx="52" cy="124" r="8" stroke="currentColor" strokeWidth="4" />
    <circle cx="148" cy="124" r="9" fill="currentColor" />
    {/* Ranked bar below */}
    <rect x="28" y="156" width="118" height="12" rx="4" fill="currentColor" fillOpacity="0.8" />
    <rect x="28" y="174" width="76" height="10" rx="4" fill="currentColor" fillOpacity="0.35" />
  </svg>
);

// OR II — AHP & Pairwise Comparison Icon (3-tier Goal -> Criteria -> Alternatives hierarchy)
export const AhpIcon = ({ className = 'w-full h-full' }) => (
  <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" className={`settings-number-icon ${className}`}>
    {/* Goal -> Criteria connectors */}
    <path d="M100 54 L48 92 M100 54 L100 92 M100 54 L152 92" stroke="currentColor" strokeWidth="4" strokeLinecap="round" opacity="0.8" />
    {/* Criteria -> Alternatives connectors */}
    <path d="M48 118 L66 150 M48 118 L134 150 M100 118 L66 150 M100 118 L134 150 M152 118 L66 150 M152 118 L134 150" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" opacity="0.55" />
    {/* Tier 1: Goal node */}
    <rect x="64" y="24" width="72" height="30" rx="6" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="5" />
    <line x1="80" y1="39" x2="120" y2="39" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    {/* Tier 2: Criteria pairwise row */}
    <rect x="26" y="92" width="44" height="26" rx="5" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="4" />
    <rect x="78" y="92" width="44" height="26" rx="5" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="4" />
    <rect x="130" y="92" width="44" height="26" rx="5" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="4" />
    {/* Pairwise comparison arc indicator */}
    <path d="M70 105 H78 M122 105 H130" stroke="currentColor" strokeWidth="4" strokeDasharray="3 3" />
    {/* Tier 3: Alternatives */}
    <circle cx="66" cy="164" r="16" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="4.5" />
    <circle cx="134" cy="164" r="16" stroke="currentColor" strokeWidth="4.5" />
    <path d="M59 164 L64 169 L74 158" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

// OM — Six Sigma Statistics & DOE Icon (Normal curve + σ + 2x2 factorial nodes)
export const SixSigmaIcon = ({ className = 'w-full h-full' }) => (
  <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" className={`settings-number-icon ${className}`}>
    {/* Baseline */}
    <line x1="20" y1="146" x2="180" y2="146" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
    {/* Bell curve */}
    <path d="M24 146 C54 146, 68 122, 82 78 C91 48, 109 48, 118 78 C132 122, 146 146, 176 146" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" fill="currentColor" fillOpacity="0.14" />
    {/* Mean dashed line */}
    <line x1="100" y1="54" x2="100" y2="146" stroke="currentColor" strokeWidth="3.5" strokeDasharray="6 5" />
    {/* LSL / USL ticks */}
    <line x1="56" y1="120" x2="56" y2="152" stroke="currentColor" strokeWidth="4" />
    <line x1="144" y1="120" x2="144" y2="152" stroke="currentColor" strokeWidth="4" />
    {/* 6σ badge */}
    <text x="100" y="178" textAnchor="middle" fill="currentColor" fontFamily="Orbitron, monospace" fontWeight="800" fontSize="26">
      6σ
    </text>
  </svg>
);

// OM Visual — SIPOC & CTQ Tree Icon (5-stage flow board)
export const SipocCtqIcon = ({ className = 'w-full h-full' }) => (
  <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" className={`settings-number-icon ${className}`}>
    {[20, 54, 88, 122, 156].map((x, idx) => (
      <g key={x}>
        <rect
          x={x}
          y="46"
          width="26"
          height="108"
          rx="4"
          stroke="currentColor"
          strokeWidth="4"
          fill="currentColor"
          fillOpacity={idx === 2 ? '0.28' : '0.09'}
        />
        <line x1={x} y1="74" x2={x + 26} y2="74" stroke="currentColor" strokeWidth="3.5" />
        <line x1={x + 6} y1="92" x2={x + 20} y2="92" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        <line x1={x + 6} y1="112" x2={x + 20} y2="112" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        <line x1={x + 6} y1="132" x2={x + 20} y2="132" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </g>
    ))}
    <path d="M46 60 H54 M80 60 H88 M114 60 H122 M148 60 H156" stroke="currentColor" strokeWidth="4" />
  </svg>
);

// OM Visual — TPM OEE Waterfall & 5S/SMED Icon (Stepped waterfall bars + radar emblem)
export const TpmOeeIcon = ({ className = 'w-full h-full' }) => (
  <svg viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg" className={`settings-number-icon ${className}`}>
    <line x1="20" y1="162" x2="182" y2="162" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
    {/* Calendar total */}
    <rect x="26" y="38" width="26" height="124" rx="4" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="4" />
    {/* Loss 1 floating */}
    <rect x="64" y="38" width="22" height="30" rx="3" stroke="currentColor" strokeWidth="4" strokeDasharray="5 3" />
    {/* Operating */}
    <rect x="98" y="68" width="24" height="94" rx="4" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="4" />
    {/* Loss 2 floating */}
    <rect x="134" y="68" width="20" height="24" rx="3" stroke="currentColor" strokeWidth="4" strokeDasharray="5 3" />
    {/* Final OEE */}
    <rect x="156" y="92" width="22" height="70" rx="4" fill="currentColor" fillOpacity="0.6" stroke="currentColor" strokeWidth="4" />
    {/* Connectors */}
    <path d="M52 38 H64 M86 68 H98 M122 68 H134" stroke="currentColor" strokeWidth="2.8" opacity="0.7" />
  </svg>
);
