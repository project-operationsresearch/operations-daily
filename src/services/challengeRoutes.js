/**
 * Daily Challenge URL slug <-> internal track key mapping.
 * e.g. /challenge/lp <-> 'LP', /challenge/or2-dp <-> 'OR2_DP'
 */
export const CHALLENGE_TRACK_SLUGS = {
  LP: 'lp',
  IP: 'ip',
  SA: 'sa',
  SP: 'sp',
  OR2_DP: 'or2-dp',
  OR2_ST: 'or2-st',
  OR2_DG: 'or2-dg',
  OR2_NL: 'or2-nl',
  OM_ST: 'om-st',
  OM_FL: 'om-fl',
  OM_LY: 'om-ly',
  OM_FC: 'om-fc',
  OM_CB: 'om-cb',
  OM_LQ: 'om-lq',
};

const SLUG_TO_TRACK = Object.fromEntries(
  Object.entries(CHALLENGE_TRACK_SLUGS).map(([track, slug]) => [slug, track])
);

export function trackToSlug(track) {
  return CHALLENGE_TRACK_SLUGS[String(track || '').toUpperCase()] || null;
}

export function slugToTrack(slug) {
  return SLUG_TO_TRACK[String(slug || '').toLowerCase()] || null;
}

/** Build the URL for a challenge track, adding ?date= only for non-today dates. */
export function buildChallengePath(track, dateKey, todayKey) {
  const slug = trackToSlug(track);
  if (!slug) return '/challenge';
  if (dateKey && dateKey !== todayKey) return `/challenge/${slug}?date=${dateKey}`;
  return `/challenge/${slug}`;
}
