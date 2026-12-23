import { Fraction, BigMValue, toFraction } from './fractionUtils';

export const NUMBER_DISPLAY_MODES = {
  FRACTION: 'fraction',
  DECIMAL: 'decimal',
};

export const DECIMAL_PLACE_OPTIONS = [0, 1, 2, 3, 4, 5, 6];

export const DEFAULT_NUMBER_FORMAT = {
  mode: NUMBER_DISPLAY_MODES.FRACTION,
  decimalPlaces: 2,
};

/**
 * Clamp and validate decimal places option to an integer in [0, 6].
 */
export function normalizeDecimalPlaces(places) {
  const n = Number(places);
  if (!Number.isFinite(n)) return DEFAULT_NUMBER_FORMAT.decimalPlaces;
  return Math.min(6, Math.max(0, Math.round(n)));
}

/**
 * Validate display mode string.
 */
export function normalizeDisplayMode(mode) {
  return mode === NUMBER_DISPLAY_MODES.DECIMAL
    ? NUMBER_DISPLAY_MODES.DECIMAL
    : NUMBER_DISPLAY_MODES.FRACTION;
}

/**
 * Round a finite number to `decimalPlaces` (0 = whole number, 1..6 = decimal places).
 * Strips trailing decimal zeros for clean, compact tableau readability and normalizes -0 to "0".
 */
function roundToDecimalPlaces(num, decimalPlaces = 2) {
  if (!Number.isFinite(num)) return String(num);
  const dp = normalizeDecimalPlaces(decimalPlaces);
  const factor = Math.pow(10, dp);
  const rounded = Math.round((num + Number.EPSILON * (num >= 0 ? 1 : -1)) * factor) / factor;
  const safeVal = Object.is(rounded, -0) || Math.abs(rounded) < 1e-12 ? 0 : rounded;

  if (dp === 0) {
    return String(Math.round(safeVal));
  }

  // Use toFixed then trim unnecessary trailing fractional zeros
  const fixed = safeVal.toFixed(dp);
  const trimmed = fixed.replace(/\.?0+$/, '');
  return trimmed === '-0' || trimmed === '' ? '0' : trimmed;
}

/**
 * Parse a single numeric or rational token (e.g. "-1/3", "4.5", 2.75, Fraction) into a float.
 * Returns null if not parseable as a pure number/fraction.
 */
function parseNumericToken(value) {
  if (value instanceof Fraction) {
    return value.toNumber();
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const fracMatch = trimmed.match(/^(-?\d+)\s*\/\s*(\d+)$/);
    if (fracMatch) {
      const n = Number(fracMatch[1]);
      const d = Number(fracMatch[2]);
      if (d !== 0 && Number.isFinite(n) && Number.isFinite(d)) {
        return n / d;
      }
      return null;
    }
    if (/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(trimmed)) {
      const parsed = Number(trimmed);
      return Number.isFinite(parsed) ? parsed : null;
    }
  }
  return null;
}

/**
 * Format a finite float in fraction mode:
 * - Exact integers return integer string.
 * - Clean rationals (denominator <= 1000, error < 1e-9) return "n/d".
 * - Irrational values (e.g., sqrt(5)/3) fall back to 4 decimal places rather than noisy fractions.
 */
function formatFloatAsFraction(num) {
  if (!Number.isFinite(num)) return String(num);
  if (Math.abs(num) < 1e-12) return '0';
  const nearestInt = Math.round(num);
  if (Math.abs(num - nearestInt) < 1e-10) {
    return String(nearestInt);
  }
  const frac = Fraction.fromFloat(num, 1000);
  if (Math.abs(frac.toNumber() - num) < 1e-9) {
    return frac.toDisplayString();
  }
  return roundToDecimalPlaces(num, 4);
}

/**
 * Format a single Big-M token (e.g., "-1/3M", "2/3M", "M", "-M", "-1/3", "4")
 */
function formatSingleBigMTerm(token, config) {
  const trimmed = token.trim();
  if (!trimmed) return '';
  if (trimmed === 'M' || trimmed === '-M' || trimmed === '+M') return trimmed;

  const hasM = trimmed.endsWith('M');
  const coeffStr = hasM ? trimmed.slice(0, -1).trim() : trimmed;
  const numVal = parseNumericToken(coeffStr);
  if (numVal === null) return trimmed;

  const formattedCoeff = formatNumericValue(coeffStr, config);
  if (!hasM) return formattedCoeff;

  if (formattedCoeff === '1') return 'M';
  if (formattedCoeff === '-1') return '-M';
  if (formattedCoeff === '0') return '0';
  return `${formattedCoeff}M`;
}

/**
 * Format compound Big-M or symbolic strings (e.g., "-1/3 + 2/3M", "4 - 7/3M", "-1/3M")
 * into either fraction notation or decimal notation.
 */
function formatBigMString(text, config = DEFAULT_NUMBER_FORMAT) {
  const str = String(text ?? '').trim();
  if (!str || str === '-' || str === '—' || str === '∞' || str === '-∞' || str === '+∞') {
    return str;
  }

  const mode = normalizeDisplayMode(config?.mode);
  if (mode === NUMBER_DISPLAY_MODES.FRACTION) {
    // Convert plain decimal strings to exact fraction if needed, preserve existing fraction strings
    if (!str.includes('M') && !str.includes(' + ') && !str.includes(' - ')) {
      if (str.includes('/')) return str;
      const parsed = parseNumericToken(str);
      if (parsed !== null) return formatFloatAsFraction(parsed);
    }
    return str;
  }

  // Decimal mode
  if (str.includes(' + ') || str.includes(' - ')) {
    const parts = str.split(/(\s+[+-]\s+)/);
    return parts
      .map((part) => {
        const t = part.trim();
        if (t === '+' || t === '-') return ` ${t} `;
        return formatSingleBigMTerm(t, config);
      })
      .join('');
  }

  return formatSingleBigMTerm(str, config);
}

/**
 * Format any numeric value, Fraction, BigMValue, or numeric string according to user preference.
 */
export function formatNumericValue(value, config = DEFAULT_NUMBER_FORMAT) {
  if (value === null || value === undefined || value === '') return '—';

  const mode = normalizeDisplayMode(config?.mode);
  const decimalPlaces = normalizeDecimalPlaces(config?.decimalPlaces);

  if (value instanceof BigMValue) {
    return formatBigMString(value.toDisplayString(), { mode, decimalPlaces });
  }

  if (value instanceof Fraction) {
    if (mode === NUMBER_DISPLAY_MODES.FRACTION) {
      return value.toDisplayString();
    }
    return roundToDecimalPlaces(value.toNumber(), decimalPlaces);
  }

  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      if (value === Infinity) return '∞';
      if (value === -Infinity) return '-∞';
      return '—';
    }
    if (mode === NUMBER_DISPLAY_MODES.FRACTION) {
      return formatFloatAsFraction(value);
    }
    return roundToDecimalPlaces(value, decimalPlaces);
  }

  const text = String(value).trim();
  if (!text) return '—';
  if (text === '-' || text === '—' || text === '∞' || text === '-∞' || text === '+∞') {
    return text;
  }

  // Handle Big-M or compound expressions
  if (text.includes('M') || text.includes(' + ') || text.includes(' - ')) {
    return formatBigMString(text, { mode, decimalPlaces });
  }

  // Handle pure fraction string "a/b"
  const fracMatch = text.match(/^(-?\d+)\s*\/\s*(\d+)$/);
  if (fracMatch) {
    const frac = toFraction(text);
    if (mode === NUMBER_DISPLAY_MODES.FRACTION) {
      return frac.toDisplayString();
    }
    return roundToDecimalPlaces(frac.toNumber(), decimalPlaces);
  }

  // Handle numeric string
  const parsed = parseNumericToken(text);
  if (parsed !== null) {
    if (mode === NUMBER_DISPLAY_MODES.FRACTION) {
      return formatFloatAsFraction(parsed);
    }
    return roundToDecimalPlaces(parsed, decimalPlaces);
  }

  return text;
}

const PROSE_DECIMAL_PREFIX_RE =
  /(?:\b(?:CR|Cpk|Ppk|Cp|Pp|DPMO|mean|SD|SE|CV|MAPE|MAD|MSE|RMSE|OEE|TEEP|GRR|ndc|F|t|p)\s*(?:<|<=|>|>=|=|≤|≥)\s*|[αŷȳμσρλ]\s*(?:<|<=|>|>=|=|≤|≥)\s*|R²\s*=\s*|r\s*=\s*|[+\-−]\s*)$/i;

const PROSE_DECIMAL_SUFFIX_RE = /^\s*(?:\/(?:period|hr|hour|min|day|wk|week|mo|month|yr|year|shift|unit)|%)/i;

const NON_FRACTION_SLASH_FOLLOW_RE = /^\s+(?:knapsack|integer|binary|rule|pareto|split|cutoff|ratio)\b/i;

/**
 * Format embedded rational fractions or decimals inside prose/equation strings
 * (e.g. Gomory cut strings, Sensitivity bounds equations, PERT step logs).
 */
export function formatEmbeddedFractions(text, config = DEFAULT_NUMBER_FORMAT) {
  if (text === null || text === undefined) return '';
  const str = String(text);
  const mode = normalizeDisplayMode(config?.mode);
  const decimalPlaces = normalizeDecimalPlaces(config?.decimalPlaces);

  if (mode === NUMBER_DISPLAY_MODES.FRACTION) {
    // Keep OM/Six Sigma empirical regression/threshold equations as clean decimals
    if (/^\s*ŷ\s*=/.test(str) || /\bDPMO\s*=/i.test(str)) {
      return str;
    }

    // Replace decimal floats inside step descriptions (e.g. 1.833333) with clean fractions,
    // while keeping statistical thresholds, percentages, and per-period rates as decimals.
    return str.replace(/(?<![A-Za-z0-9_])(-?\d+\.\d+)(?![A-Za-z0-9_%])/g, (match, _num, offset, fullStr) => {
      const n = Number(match);
      if (!Number.isFinite(n)) return match;
      const before = fullStr.slice(Math.max(0, offset - 20), offset);
      const after = fullStr.slice(offset + match.length, offset + match.length + 14);
      if (PROSE_DECIMAL_PREFIX_RE.test(before) || PROSE_DECIMAL_SUFFIX_RE.test(after)) {
        return match;
      }
      // Keep empirical regression/mean decimals inside parenthesized summaries (e.g. "mean = 88.8")
      if (/\b(?:mean|avg|slope|intercept|cost)\s*[=:]\s*$/i.test(before)) {
        return match;
      }
      return formatFloatAsFraction(n);
    });
  }

  // In decimal mode: convert embedded fractions a/b and floats to rounded decimals,
  // skipping dates (MM/DD/YYYY), 0/1 discrete labels, and 80/20 rule prose ratios.
  return str
    .replace(/(?<![A-Za-z0-9_/])(-?\d+)\/(\d+)(?![A-Za-z0-9_/])/g, (match, num, den, offset, fullStr) => {
      const d = Number(den);
      if (!d) return match;
      const after = fullStr.slice(offset + match.length, offset + match.length + 18);
      if ((match === '0/1' || match === '80/20') && NON_FRACTION_SLASH_FOLLOW_RE.test(after)) {
        return match;
      }
      return roundToDecimalPlaces(Number(num) / d, decimalPlaces);
    })
    .replace(/(?<![A-Za-z0-9_])(-?\d+\.\d+)(?![A-Za-z0-9_])/g, (match) => {
      const n = Number(match);
      if (!Number.isFinite(n)) return match;
      return roundToDecimalPlaces(n, decimalPlaces);
    });
}
