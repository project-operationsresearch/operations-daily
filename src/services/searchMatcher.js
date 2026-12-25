/**
 * searchMatcher.js
 * Shared token-aware search matcher and relevance scorer used across all
 * Operations Daily search bars (Solver, Visuals, Daily Challenge hubs,
 * References catalog, and Solver/Visuals History).
 */

const EDGE_PUNCTUATION_REGEX = /^[([{"'`]+|[)\]}"'`,.:;!?]+$/g;
const SPLIT_SEPARATOR_REGEX = /[\s/(),:;&·•"'[\]{}|–—-]+/;
const SYMBOL_TERM_REGEX = /[-/^&%:._]/;

/**
 * Normalizes text for case-insensitive matching and dash equivalence.
 */
export const normalizeSearchText = (value) =>
  String(value ?? '')
    .toLowerCase()
    .replace(/[–—]/g, '-');

const flattenFields = (fields, out = []) => {
  if (fields == null) return out;
  if (Array.isArray(fields)) {
    for (let i = 0; i < fields.length; i += 1) {
      flattenFields(fields[i], out);
    }
    return out;
  }
  const normalized = normalizeSearchText(fields).trim();
  if (normalized) out.push(normalized);
  return out;
};

const addTokensFromPhrase = (phrase, tokenSet) => {
  // Raw whitespace tokens preserve compound notations like m/m/1, 80/20, 2^2, i-mr, r&r, 2026-12-25.
  const rawParts = phrase.split(/\s+/);
  for (let i = 0; i < rawParts.length; i += 1) {
    const cleaned = rawParts[i].replace(EDGE_PUNCTUATION_REGEX, '');
    if (!cleaned) continue;
    tokenSet.add(cleaned);
    if (cleaned.includes('.')) {
      const dotParts = cleaned.split('.');
      for (let j = 0; j < dotParts.length; j += 1) {
        if (dotParts[j]) tokenSet.add(dotParts[j]);
      }
    }
  }

  // Split tokens expose individual words inside compound labels (e.g., LP/IP, Cost-Benefit, 2026-12-25).
  const splitParts = phrase.split(SPLIT_SEPARATOR_REGEX);
  for (let i = 0; i < splitParts.length; i += 1) {
    const part = splitParts[i].replace(EDGE_PUNCTUATION_REGEX, '');
    if (!part) continue;
    tokenSet.add(part);
    if (part.includes('.')) {
      const dotParts = part.split('.');
      for (let j = 0; j < dotParts.length; j += 1) {
        if (dotParts[j]) tokenSet.add(dotParts[j]);
      }
    }
  }
};

const buildSearchIndex = (fields) => {
  const phrases = flattenFields(fields);
  const allTokens = new Set();
  const titleTokens = new Set();

  for (let i = 0; i < phrases.length; i += 1) {
    addTokensFromPhrase(phrases[i], allTokens);
    if (i === 0) {
      addTokensFromPhrase(phrases[i], titleTokens);
    }
  }

  return { phrases, allTokens, titleTokens };
};

const matchesTerm = (term, index) => {
  const { phrases, allTokens } = index;

  // Short terms (<= 2 chars: lp, ip, st, sa, cr, 5s, om, 25) require exact token/phrase match.
  if (term.length <= 2) {
    return allTokens.has(term) || phrases.includes(term);
  }

  // Longer terms (>= 3 chars): prefix-match any token.
  for (const token of allTokens) {
    if (token.startsWith(term)) return true;
  }

  // Compound/symbolic terms (dates, notations like m/m/1, 80/20, 2^2, r&r, i-mr, big-m):
  // allow normalized phrase substring matching.
  if (SYMBOL_TERM_REGEX.test(term)) {
    const spacedTerm = term.includes('-') ? term.replace(/-/g, ' ') : null;
    for (let i = 0; i < phrases.length; i += 1) {
      const phrase = phrases[i];
      if (phrase.includes(term)) return true;
      if (spacedTerm && phrase.replace(/-/g, ' ').includes(spacedTerm)) return true;
    }
  }

  return false;
};

/**
 * Returns true if every whitespace-separated term in `query` matches `fields`
 * using token-aware rules:
 *  - Short terms (length <= 2): exact token or exact phrase match only.
 *  - Longer terms (length >= 3): token prefix match, or normalized substring
 *    match when the term contains a symbol (-, /, ^, &, %, :, ., _).
 */
export const matchesSearchQuery = (fields, query) => {
  const normalizedQuery = normalizeSearchText(query).trim();
  if (!normalizedQuery) return true;

  const terms = normalizedQuery.split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;

  const index = buildSearchIndex(fields);
  return terms.every((term) => matchesTerm(term, index));
};

/**
 * Computes a relevance score for sorting matched results so exact title and
 * keyword matches appear ahead of prefix or secondary-field matches.
 * Returns 0 if the query is empty or does not match.
 */
export const scoreSearchMatch = (fields, query) => {
  const normalizedQuery = normalizeSearchText(query).trim();
  if (!normalizedQuery) return 0;

  const terms = normalizedQuery.split(/\s+/).filter(Boolean);
  if (terms.length === 0) return 0;

  const index = buildSearchIndex(fields);
  if (!terms.every((term) => matchesTerm(term, index))) return 0;

  let score = 0;

  if (index.phrases.length > 0 && index.phrases[0] === normalizedQuery) {
    score += 100;
  } else if (index.phrases.slice(1).includes(normalizedQuery)) {
    score += 70;
  }

  for (let i = 0; i < terms.length; i += 1) {
    const term = terms[i];
    if (index.titleTokens.has(term)) {
      score += 30;
    } else if (index.allTokens.has(term)) {
      score += 20;
    } else {
      let titlePrefixHit = false;
      if (term.length >= 3) {
        for (const token of index.titleTokens) {
          if (token.startsWith(term)) {
            titlePrefixHit = true;
            break;
          }
        }
      }
      score += titlePrefixHit ? 12 : 8;
    }
  }

  return score;
};
