/**
 * mathFormatting.js
 * Centralized Operations Research mathematical typography service.
 * Eliminates raw programmatic characters (underscores `_` and carets `^`)
 * across all tableaux, summary cards, and solver step narratives by converting
 * them into proper Unicode subscripts, superscripts, and canonical notation.
 */

// Mapping of standard digits to Unicode subscripts
const SUB_DIGITS = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
};

// Common mathematical subscript letters
const SUB_LETTERS = {
  'a': 'ₐ',
  'e': 'ₑ',
  'h': 'ₕ',
  'i': 'ᵢ',
  'j': 'ⱼ',
  'k': 'ₖ',
  'l': 'ₗ',
  'm': 'ₘ',
  'n': 'ₙ',
  'o': 'ₒ',
  'p': 'ₚ',
  'r': 'ᵣ',
  's': 'ₛ',
  't': 'ₜ',
  'u': 'ᵤ',
  'v': 'ᵥ',
  'x': 'ₓ',
};

/**
 * Converts any numeric characters in a string to subscript equivalents
 */
export const toSubscriptDigits = (val) =>
  String(val).replace(/\d/g, (d) => SUB_DIGITS[d] || d);

/**
 * Formats a canonical decision or auxiliary variable name without raw underscores.
 * Examples:
 *   'X1' -> 'X₁'
 *   'X_1' -> 'X₁'
 *   'S2' -> 'S₂'
 *   'A1' -> 'A₁'
 *   'Y3' -> 'Y₃'
 *   'Sc1' -> 'Sc₁'
 *   'f_A_B' -> 'f₍A,B₎'
 *   'f_S_A' -> 'f₍S,A₎'
 *   't_A' -> 't₍A₎'
 *   'X_A_B' -> 'X₍A,B₎'
 *   'y_1' -> 'y₁'
 *   'c_uv' -> 'cᵤᵥ'
 *   'f_uv' -> 'fᵤᵥ'
 *   'c_f' -> 'cբ'
 *   'Z*' -> 'Z*'
 *   'Z^*' -> 'Z*'
 */
export const formatVariable = (name) => {
  if (name === null || name === undefined) return '';
  const str = String(name).trim();
  if (!str) return '';

  // Clean carets like Z^* or X^*
  const cleanCaret = str.replace(/\^\*/g, '*').replace(/\^T/g, 'ᵀ');

  // Network Flow multi-arc variables: e.g. f_S_A, f_A_B, f_1_2
  const flowArcMatch = cleanCaret.match(/^f_([A-Za-z0-9]+)_([A-Za-z0-9]+)$/i);
  if (flowArcMatch) {
    const [, u, v] = flowArcMatch;
    return `f₍${u},${v}₎`;
  }

  // Project Scheduling task completion variables: e.g. t_A, t_B, t_Task1
  const taskMatch = cleanCaret.match(/^t_([A-Za-z0-9]+)$/i);
  if (taskMatch) {
    const [, t] = taskMatch;
    return `t₍${t}₎`;
  }

  // Shortest Route segment variables: e.g. X_A_B, X_S_T
  const routeSegmentMatch = cleanCaret.match(/^X_([A-Za-z0-9]+)_([A-Za-z0-9]+)$/i);
  if (routeSegmentMatch) {
    const [, u, v] = routeSegmentMatch;
    return `X₍${u},${v}₎`;
  }

  // Standard indexed variables: X_1 -> X₁, X1 -> X₁, S2 -> S₂, Sc_1 -> Sc₁, etc.
  const stdIndexedMatch = cleanCaret.match(/^([A-Za-z]+)_?(\d+)$/);
  if (stdIndexedMatch) {
    const [, base, digits] = stdIndexedMatch;
    return `${base}${toSubscriptDigits(digits)}`;
  }

  // Two-character letter subscripts: c_uv -> cᵤᵥ, f_uv -> fᵤᵥ
  if (cleanCaret === 'c_uv' || cleanCaret === 'c_u_v') return 'cᵤᵥ';
  if (cleanCaret === 'f_uv' || cleanCaret === 'f_u_v') return 'fᵤᵥ';
  if (cleanCaret === 'c_f') return 'cբ';

  // Single letter subscripts: c_j -> cⱼ, z_j -> zⱼ, y_i -> yᵢ, b_i -> bᵢ, y_i* -> yᵢ*
  const singleLetterSub = cleanCaret.match(/^([A-Za-z])_([A-Za-z])(\*?)$/);
  if (singleLetterSub) {
    const [, base, sub, star] = singleLetterSub;
    const subChar = SUB_LETTERS[sub.toLowerCase()] || `₍${sub}₎`;
    return `${base}${subChar}${star}`;
  }

  // If there are lingering digits preceded by an underscore (e.g. var_1)
  let result = cleanCaret.replace(/_(\d+)/g, (_, d) => toSubscriptDigits(d));
  // If digits are at the end without an underscore (e.g. S1, A2)
  result = result.replace(/(\d+)/g, (d) => toSubscriptDigits(d));
  // Remove any remaining stray underscores in display
  result = result.replace(/_/g, '');

  return result;
};

// Backwards-compatible alias for displayVariable
export const displayVariable = formatVariable;
