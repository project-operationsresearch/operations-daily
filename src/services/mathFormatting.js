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

  // Goal programming deviational variables: d1- / d1⁻ / d_1^- -> d₁⁻, d1+ / d1⁺ / d_1^+ -> d₁⁺
  const devMatch = cleanCaret.match(/^d_?(\d+)\^?([+\-⁺⁻])$/i);
  if (devMatch) {
    const [, digits, sign] = devMatch;
    const supSign = sign === '+' || sign === '⁺' ? '⁺' : '⁻';
    return `d${toSubscriptDigits(digits)}${supSign}`;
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
  if (cleanCaret === 'c_f') return 'c₍f₎';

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

const MATH_TOKEN_REGEX = new RegExp(
  [
    // 1. Preserve URLs verbatim so underscores/slashes inside links are never modified
    '(https?:\\/\\/[^\\s)]+)',
    // 2. Special shorthand M/Ek/1 -> M/E + <sub>k</sub> + /1
    '(M\\/Ek\\/1)',
    // 3. Braced subscript with optional chained superscript: e.g. max_{0 <= k <= floor(w/3)}, a_{ij}^2
    '((?<![A-Za-z0-9_.:-])[A-Za-z\\u0370-\\u03FF\\u2200-\\u22FF][A-Za-z0-9]{0,5})_\\{([^}]+)\\}(?:\\^(?:\\(([^)]+)\\)|\\{([^}]+)\\}|([A-Za-z0-9\\u0370-\\u03FF+*\\-]+)))?',
    // 4. Single-char math base + subscript + optional chained superscript: e.g. L_q, W_q^(M/M/c), σ_DLT, d_1^-, C_p/C_pk
    '((?<![A-Za-z0-9_.:-])[A-Za-z\\u0370-\\u03FF])_([a-z0-9]+|[A-Z]{1,3}(?![A-Za-z]))(?:\\^(?:\\(([^)]+)\\)|\\{([^}]+)\\}|([A-Za-z0-9\\u0370-\\u03FF+*\\-]+)))?',
    // 5. Short multi-char math base (2-6 chars) + lowercase/digit sub + optional chained sup: e.g. EOQ_k, EF_pred, Regret_ij
    '((?<![A-Za-z0-9_.:-])[A-Za-z]{2,6})_([a-z0-9]+)(?:\\^(?:\\(([^)]+)\\)|\\{([^}]+)\\}|([A-Za-z0-9\\u0370-\\u03FF+*\\-]+)))?',
    // 6. Parenthesized math expression + subscript + optional chained sup: e.g. (Aw)_i, (x + y)_0, (λ/μ)_k^2
    '(\\([^)\\s]{1,16}\\))_([a-z0-9]+|[A-Z]{1,3}(?![A-Za-z])|\\{[^}]+\\})(?:\\^(?:\\(([^)]+)\\)|\\{([^}]+)\\}|([A-Za-z0-9\\u0370-\\u03FF+*\\-]+)))?',
    // 7. Standalone superscript attached to math base/closing paren/Unicode sub: e.g. P^3, π^(3), (λ/μ)^s, P₀^(M/M/c), e^-λ
    '(?<=[A-Za-z0-9\\u0370-\\u03FF\\u2080-\\u2089)\\]])\\^(?:\\(([^)]+)\\)|\\{([^}]+)\\}|([A-Za-z0-9\\u0370-\\u03FF+*\\-]+))',
  ].join('|'),
  'g'
);

const normalizeSupText = (raw) => (raw === '-' ? '−' : raw);

/**
 * Tokenizes a math/prose string into an array of { type: 'text' | 'sub' | 'sup', value }
 * for clean React rendering via <MathText> without corrupting URLs or ALL_CAPS identifiers.
 */
export const tokenizeMathText = (input) => {
  if (input === null || input === undefined) return [];
  const str = String(input);
  if (!str) return [];

  const tokens = [];
  const pushToken = (type, value) => {
    if (!value) return;
    if (type === 'text' && tokens.length > 0 && tokens[tokens.length - 1].type === 'text') {
      tokens[tokens.length - 1].value += value;
    } else {
      tokens.push({ type, value });
    }
  };

  let lastIndex = 0;
  MATH_TOKEN_REGEX.lastIndex = 0;
  let match;

  while ((match = MATH_TOKEN_REGEX.exec(str)) !== null) {
    if (match.index > lastIndex) {
      pushToken('text', str.slice(lastIndex, match.index));
    }

    const [
      ,
      urlMatch,
      mekMatch,
      bracedBase,
      bracedSub,
      bracedSupParen,
      bracedSupBrace,
      bracedSupSimple,
      singleBase,
      singleSub,
      singleSupParen,
      singleSupBrace,
      singleSupSimple,
      multiBase,
      multiSub,
      multiSupParen,
      multiSupBrace,
      multiSupSimple,
      parenBase,
      parenSub,
      parenSupParen,
      parenSupBrace,
      parenSupSimple,
      standSupParen,
      standSupBrace,
      standSupSimple,
    ] = match;

    if (urlMatch) {
      pushToken('text', urlMatch);
    } else if (mekMatch) {
      pushToken('text', 'M/E');
      pushToken('sub', 'k');
      pushToken('text', '/1');
    } else if (bracedBase !== undefined) {
      pushToken('text', bracedBase);
      pushToken('sub', bracedSub);
      const supRaw =
        bracedSupParen !== undefined
          ? `(${bracedSupParen})`
          : bracedSupBrace !== undefined
            ? bracedSupBrace
            : bracedSupSimple;
      if (supRaw !== undefined) pushToken('sup', normalizeSupText(supRaw));
    } else if (singleBase !== undefined) {
      pushToken('text', singleBase);
      pushToken('sub', singleSub);
      const supRaw =
        singleSupParen !== undefined
          ? `(${singleSupParen})`
          : singleSupBrace !== undefined
            ? singleSupBrace
            : singleSupSimple;
      if (supRaw !== undefined) pushToken('sup', normalizeSupText(supRaw));
    } else if (multiBase !== undefined) {
      pushToken('text', multiBase);
      pushToken('sub', multiSub);
      const supRaw =
        multiSupParen !== undefined
          ? `(${multiSupParen})`
          : multiSupBrace !== undefined
            ? multiSupBrace
            : multiSupSimple;
      if (supRaw !== undefined) pushToken('sup', normalizeSupText(supRaw));
    } else if (parenBase !== undefined) {
      const cleanSub =
        parenSub.startsWith('{') && parenSub.endsWith('}') ? parenSub.slice(1, -1) : parenSub;
      pushToken('text', parenBase);
      pushToken('sub', cleanSub);
      const supRaw =
        parenSupParen !== undefined
          ? `(${parenSupParen})`
          : parenSupBrace !== undefined
            ? parenSupBrace
            : parenSupSimple;
      if (supRaw !== undefined) pushToken('sup', normalizeSupText(supRaw));
    } else {
      const supRaw =
        standSupParen !== undefined
          ? `(${standSupParen})`
          : standSupBrace !== undefined
            ? standSupBrace
            : standSupSimple;
      if (supRaw !== undefined) pushToken('sup', normalizeSupText(supRaw));
    }

    lastIndex = MATH_TOKEN_REGEX.lastIndex;
  }

  if (lastIndex < str.length) {
    pushToken('text', str.slice(lastIndex));
  }

  return tokens;
};
