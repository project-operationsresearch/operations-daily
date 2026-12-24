#!/usr/bin/env node
/**
 * One-time idempotent migration script: Firebase Firestore -> Supabase Postgres
 *
 * Loads `firebase-admin` dynamically from `../project-operations-daily-v4.0.0/node_modules`
 * (keeping v5.0.0's package.json 100% Firebase-free).
 *
 * Usage:
 *   node scripts/migrate-firebase-to-supabase.mjs --help
 *   node scripts/migrate-firebase-to-supabase.mjs --dry-run --service-account C:\path\to\service-account.json
 *   node scripts/migrate-firebase-to-supabase.mjs --service-account C:\path\to\service-account.json
 *
 * Required environment variables:
 *   SUPABASE_URL               (or VITE_SUPABASE_URL)
 *   SUPABASE_SERVICE_ROLE_KEY  (required for live run; optional for --dry-run)
 *   FIREBASE_SERVICE_ACCOUNT_JSON (optional if --service-account <path> is passed)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { createClient } from '@supabase/supabase-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const require = createRequire(import.meta.url);

const VALID_SOLVE_TYPES = new Set([
  'LP','IP','SA','SENSITIVITY','TP','AS','SR','NF','PS',
  'DP','QT','MC','IC','DA','DT','GT','GP','NLP','AHP',
  'ST','FL','LY','FC','CB','LQ','SS',
]);
const VALID_CHALLENGE_TYPES = new Set([
  'LP','IP','SA','SP',
  'OR2_DP','OR2_ST','OR2_DG','OR2_NL',
  'OM_ST','OM_FL','OM_LY','OM_FC','OM_CB','OM_LQ',
]);
const VALID_VISUAL_MODULES = new Set([
  'optimization-2d','optimization-3d','pert-cpm','network-flow','decision-tree',
  'markov-chain','queueing-sim','fishbone','why-why','rel-chart','facility-layout',
  'vsm','spc-chart','pareto-chart','qc-stats-plot','affinity-relations','tree-pdpc',
  'matrix-prioritization','sipoc-ctq','tpm-oee',
]);
const VALID_COURSES = new Set(['OR1', 'OR2', 'OM']);
const VALID_SOURCES = new Set(['SAVE', 'EXPORT_SVG', 'EXPORT_PNG', 'EXPORT_JSON']);
const VALID_REMINDER_HOURS = new Set([1, 2, 3, 6]);
const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

function printHelp() {
  console.log(`
Operations Daily (POD v5.0.0) — Firebase -> Supabase Migration Script

Options:
  --help                      Show this help message
  --dry-run                   Read Firestore and validate counts without writing to Supabase
  --service-account <path>    Path to Firebase Service Account JSON file
                              (alternatively set FIREBASE_SERVICE_ACCOUNT_JSON env var)

Environment Variables:
  SUPABASE_URL                Supabase project URL (or VITE_SUPABASE_URL)
  SUPABASE_SERVICE_ROLE_KEY   Supabase service role key (never commit this!)
  FIREBASE_SERVICE_ACCOUNT_JSON  Raw or base64-encoded service account JSON
`);
}

function parseArgs(argv) {
  const args = { dryRun: false, help: false, serviceAccountPath: '' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') args.help = true;
    else if (a === '--dry-run') args.dryRun = true;
    else if (a === '--service-account' && argv[i + 1]) {
      args.serviceAccountPath = argv[++i];
    }
  }
  return args;
}

function loadServiceAccount(filePath) {
  if (filePath) {
    const raw = fs.readFileSync(path.resolve(filePath), 'utf8').trim();
    const parsed = JSON.parse(raw);
    if (typeof parsed.private_key === 'string') {
      parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
    }
    return parsed;
  }

  const envRaw = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
  if (!envRaw) {
    throw new Error(
      'Missing Firebase credentials. Pass --service-account <path> or set FIREBASE_SERVICE_ACCOUNT_JSON.'
    );
  }
  const text = envRaw.startsWith('{')
    ? envRaw
    : Buffer.from(envRaw, 'base64').toString('utf8').trim();
  const parsed = JSON.parse(text);
  if (typeof parsed.private_key === 'string') {
    parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
  }
  return parsed;
}

function loadFirebaseAdmin() {
  const v4PkgPath = path.resolve(__dirname, '../../project-operations-daily-v4.0.0/package.json');
  const loaders = [];
  if (fs.existsSync(v4PkgPath)) {
    loaders.push(createRequire(v4PkgPath));
  }
  loaders.push(require);

  for (const loader of loaders) {
    try {
      const appMod = loader('firebase-admin/app');
      const firestoreMod = loader('firebase-admin/firestore');
      return { appMod, firestoreMod };
    } catch {
      // try next loader
    }
  }
  throw new Error(
    'Could not locate firebase-admin. Ensure project-operations-daily-v4.0.0/node_modules exists or install it temporarily.'
  );
}

/**
 * Restores legacy Firestore Map-encoded nested lists (`__nestedList: true`) back into standard JS arrays
 * and converts Firestore Timestamps to ISO strings for native Postgres jsonb storage.
 */
function fromFirestoreNative(val) {
  if (val === null || val === undefined) return val;
  if (typeof val !== 'object') return val;
  if (typeof val.toDate === 'function') {
    return val.toDate().toISOString();
  }
  if (val.__nestedList === true && val.entries && typeof val.entries === 'object') {
    return Object.keys(val.entries)
      .sort((a, b) => Number(a) - Number(b))
      .map((k) => fromFirestoreNative(val.entries[k]));
  }
  if (Array.isArray(val)) {
    return val.map((item) => fromFirestoreNative(item));
  }
  const out = {};
  for (const [k, v] of Object.entries(val)) {
    out[k] = fromFirestoreNative(v);
  }
  return out;
}

function toIsoTimestamp(val, fallback = new Date().toISOString()) {
  if (!val) return fallback;
  if (typeof val.toDate === 'function') {
    const dt = val.toDate();
    return Number.isNaN(dt.getTime()) ? fallback : dt.toISOString();
  }
  if (val instanceof Date) {
    return Number.isNaN(val.getTime()) ? fallback : val.toISOString();
  }
  const parsed = new Date(val);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed.toISOString();
}

function sanitizeId(raw) {
  const cleaned = String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return SAFE_ID_RE.test(cleaned) ? cleaned : '';
}

function toJsonObject(val) {
  const converted = fromFirestoreNative(val);
  return converted && typeof converted === 'object' && !Array.isArray(converted) ? converted : {};
}

async function listAllSupabaseUsersByEmail(supabase) {
  const map = new Map();
  let page = 1;
  const perPage = 200;
  while (true) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage });
    if (error) throw error;
    const users = data?.users || [];
    for (const u of users) {
      if (u.email) {
        map.set(u.email.trim().toLowerCase(), u);
      }
    }
    if (users.length < perPage) break;
    page++;
  }
  return map;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    process.exit(0);
  }

  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  if (!args.dryRun && (!supabaseUrl || !serviceRoleKey)) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for live migration.');
  }

  const serviceAccount = loadServiceAccount(args.serviceAccountPath);
  const { appMod, firestoreMod } = loadFirebaseAdmin();

  const fbApp =
    appMod.getApps().length > 0
      ? appMod.getApps()[0]
      : appMod.initializeApp({ credential: appMod.cert(serviceAccount) });
  const fsDb = firestoreMod.getFirestore(fbApp);

  const supabase = !args.dryRun
    ? createClient(supabaseUrl, serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

  console.log(args.dryRun ? '[DRY-RUN] Reading Firestore...' : '[LIVE] Reading Firestore & syncing to Supabase...');

  const usersByEmail = supabase ? await listAllSupabaseUsersByEmail(supabase) : new Map();
  const fbUidToSupaId = new Map();

  const summary = {
    usersScanned: 0,
    usersCreated: 0,
    usersMatched: 0,
    usersSkippedNoEmail: 0,
    solvesImported: 0,
    challengesImported: 0,
    visualsImported: 0,
    ratingsImported: 0,
    errors: 0,
  };

  const usersSnap = await fsDb.collection('users').get();
  for (const userDoc of usersSnap.docs) {
    summary.usersScanned++;
    const fbUid = userDoc.id;
    const data = userDoc.data() || {};
    const email = String(data.email || '').trim().toLowerCase().slice(0, 254);

    if (!email || email.length < 3 || !email.includes('@')) {
      summary.usersSkippedNoEmail++;
      console.warn(`  [SKIP] Firestore user ${fbUid} has no valid email.`);
      continue;
    }

    const displayName =
      String(data.displayName || data.username || email.split('@')[0] || 'Operator')
        .trim()
        .slice(0, 120) || 'Operator';
    const photoURL = String(data.photoURL || '').trim().slice(0, 500);
    const createdAt = toIsoTimestamp(data.createdAt);
    const updatedAt = toIsoTimestamp(data.updatedAt, createdAt);
    const hoursRaw = Number(data.reminderHoursBeforeReset);
    const reminderHours = VALID_REMINDER_HOURS.has(hoursRaw) ? hoursRaw : 2;
    const reminderTz = String(data.reminderTimezone || 'UTC').trim().slice(0, 64) || 'UTC';
    const lastReminderKey = DATE_KEY_RE.test(String(data.lastReminderDateKey || ''))
      ? String(data.lastReminderDateKey)
      : null;

    let supaUserId = `dryrun:${fbUid}`;

    if (supabase) {
      let existing = usersByEmail.get(email);
      if (!existing) {
        const { data: created, error: createErr } = await supabase.auth.admin.createUser({
          email,
          email_confirm: true,
          user_metadata: {
            full_name: displayName,
            avatar_url: photoURL,
          },
        });
        if (createErr) {
          summary.errors++;
          console.error(`  [ERR] Failed creating auth user for ${email}: ${createErr.message}`);
          continue;
        }
        existing = created.user;
        usersByEmail.set(email, existing);
        summary.usersCreated++;
      } else {
        summary.usersMatched++;
      }
      supaUserId = existing.id;

      const { error: profErr } = await supabase.from('profiles').upsert(
        {
          id: supaUserId,
          display_name: displayName,
          email,
          photo_url: photoURL,
          email_reminders_enabled: Boolean(data.emailRemindersEnabled),
          reminder_hours_before_reset: reminderHours,
          reminder_timezone: reminderTz,
          reminder_only_when_streak_at_risk: Boolean(data.reminderOnlyWhenStreakAtRisk),
          last_reminder_date_key: lastReminderKey,
          last_reminder_execution_id: data.lastReminderExecutionId
            ? String(data.lastReminderExecutionId).slice(0, 128)
            : null,
          last_test_reminder_at: data.lastTestReminderAt
            ? toIsoTimestamp(data.lastTestReminderAt, null)
            : null,
          leaderboard_opt_in: data.leaderboardOptIn !== false,
          leaderboard_display_name: String(data.leaderboardDisplayName || '').trim().slice(0, 40),
          created_at: createdAt,
          updated_at: updatedAt,
        },
        { onConflict: 'id' }
      );
      if (profErr) {
        summary.errors++;
        console.error(`  [ERR] Profile upsert failed for ${email}: ${profErr.message}`);
        continue;
      }
    }

    fbUidToSupaId.set(fbUid, supaUserId);

    // 1. Subcollection: solves -> solver_history
    const solvesSnap = await userDoc.ref.collection('solves').get();
    const solveRows = [];
    for (const docSnap of solvesSnap.docs) {
      const s = docSnap.data() || {};
      const id = sanitizeId(s.id || docSnap.id);
      if (!id) continue;
      const type = VALID_SOLVE_TYPES.has(String(s.type || '').toUpperCase())
        ? String(s.type).toUpperCase()
        : 'LP';
      solveRows.push({
        id,
        user_id: supaUserId,
        type,
        timestamp_label: String(s.timestamp || 'MIGRATED').slice(0, 40),
        description: String(s.description || `SOLVED ${type}`).slice(0, 200),
        details: toJsonObject(s.details),
        created_at: toIsoTimestamp(s.createdAt),
      });
    }
    if (supabase && solveRows.length > 0) {
      const { error } = await supabase
        .from('solver_history')
        .upsert(solveRows, { onConflict: 'user_id,id' });
      if (error) {
        summary.errors++;
        console.error(`  [ERR] solver_history upsert failed for ${email}: ${error.message}`);
      }
    }
    summary.solvesImported += solveRows.length;

    // 2. Subcollection: challenges -> challenge_solves
    const chalSnap = await userDoc.ref.collection('challenges').get();
    const chalRows = [];
    for (const docSnap of chalSnap.docs) {
      const c = docSnap.data() || {};
      const track = String(c.type || '').toUpperCase();
      const dateKey = String(c.dateKey || '').slice(0, 10);
      if (!VALID_CHALLENGE_TYPES.has(track) || !DATE_KEY_RE.test(dateKey)) continue;
      const solvedAt = toIsoTimestamp(c.solvedAt);
      const isLiveSolve =
        typeof c.isLiveSolve === 'boolean'
          ? c.isLiveSolve
          : solvedAt.slice(0, 10) === dateKey;
      chalRows.push({
        user_id: supaUserId,
        track,
        date_key: dateKey,
        is_live_solve: isLiveSolve,
        model: toJsonObject(c.model),
        solved_at: solvedAt,
      });
    }
    if (supabase && chalRows.length > 0) {
      const { error } = await supabase
        .from('challenge_solves')
        .upsert(chalRows, { onConflict: 'user_id,track,date_key' });
      if (error) {
        summary.errors++;
        console.error(`  [ERR] challenge_solves upsert failed for ${email}: ${error.message}`);
      }
    }
    summary.challengesImported += chalRows.length;

    // 3. Subcollection: visuals -> visual_history
    const visSnap = await userDoc.ref.collection('visuals').get();
    const visRows = [];
    for (const docSnap of visSnap.docs) {
      const v = docSnap.data() || {};
      const id = sanitizeId(v.id || docSnap.id);
      const moduleId = String(v.moduleId || '').trim();
      if (!id || !VALID_VISUAL_MODULES.has(moduleId)) continue;
      const course = VALID_COURSES.has(String(v.course || '').toUpperCase())
        ? String(v.course).toUpperCase()
        : 'OR1';
      const source = VALID_SOURCES.has(String(v.source || '').toUpperCase())
        ? String(v.source).toUpperCase()
        : 'SAVE';
      visRows.push({
        id,
        user_id: supaUserId,
        module_id: moduleId,
        course,
        source,
        timestamp_label: String(v.timestamp || 'MIGRATED').slice(0, 40),
        description: String(v.description || moduleId).slice(0, 200),
        config: toJsonObject(v.config),
        created_at: toIsoTimestamp(v.createdAt),
      });
    }
    if (supabase && visRows.length > 0) {
      const { error } = await supabase
        .from('visual_history')
        .upsert(visRows, { onConflict: 'user_id,id' });
      if (error) {
        summary.errors++;
        console.error(`  [ERR] visual_history upsert failed for ${email}: ${error.message}`);
      }
    }
    summary.visualsImported += visRows.length;
  }

  // 4. Top-level collection: ratings
  const ratingsSnap = await fsDb.collection('ratings').get();
  const ratingRows = [];
  for (const docSnap of ratingsSnap.docs) {
    const r = docSnap.data() || {};
    const mappedUid = fbUidToSupaId.get(r.userId);
    const id = sanitizeId(docSnap.id);
    if (!mappedUid || !id) continue;
    const ratingVal = Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5)));
    ratingRows.push({
      id,
      user_id: mappedUid,
      rating: ratingVal,
      comment: String(r.comment || '').trim().slice(0, 500),
      submitted_at: toIsoTimestamp(r.submittedAt),
    });
  }
  if (supabase && ratingRows.length > 0) {
    const { error } = await supabase.from('ratings').upsert(ratingRows, { onConflict: 'id' });
    if (error) {
      summary.errors++;
      console.error(`  [ERR] ratings upsert failed: ${error.message}`);
    }
  }
  summary.ratingsImported = ratingRows.length;

  console.log('\n=== Migration Summary ===');
  console.table(summary);

  if (supabase) {
    const { count, error } = await supabase
      .from('leaderboard_stats')
      .select('user_id', { count: 'exact', head: true });
    if (!error) {
      console.log(`Verified leaderboard_stats rows populated by trigger: ${count ?? 0}`);
    }
  }

  if (summary.errors > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('[FATAL]', err?.message || err);
  process.exit(1);
});
