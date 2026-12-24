import {
  isSupabaseAdminConfigured,
  getSupabaseAdmin,
  verifySupabaseBearerToken,
} from './_lib/supabaseAdmin.js';
import {
  getLocalClockInTimezone,
  computeServerStreakFromDocs,
  sanitizeTimeZone,
} from './_lib/reminderLogic.js';
import {
  createUnsubscribeToken,
  getPublicAppUrl,
  buildReminderEmail,
  sendReminderMail,
} from './_lib/mailer.js';

const TEST_COOLDOWN_MS = 5 * 60 * 1000;
const JSON_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

function jsonResponse(payload, status = 200) {
  return Response.json(payload, { status, headers: JSON_HEADERS });
}

export async function POST(request) {
  try {
    const missingEnv =
      !isSupabaseAdminConfigured() ||
      !((process.env.GMAIL_USER || '').trim()) ||
      !((process.env.GMAIL_APP_PASSWORD || '').trim()) ||
      !((process.env.UNSUBSCRIBE_SECRET || '').trim());

    if (missingEnv) {
      return jsonResponse(
        { ok: false, error: 'EMAIL REMINDER SERVICE IS NOT CONFIGURED ON THE SERVER YET.' },
        503
      );
    }

    const authResult = await verifySupabaseBearerToken(request);
    if (!authResult.ok) {
      return jsonResponse({ ok: false, error: authResult.error }, authResult.status);
    }

    const { uid, email, displayName: tokenName, photoURL } = authResult.user;

    let body;
    try {
      body = await request.json();
    } catch {
      body = undefined;
    }

    const supabase = getSupabaseAdmin();
    const { data: userData, error: userErr } = await supabase
      .from('profiles')
      .select('id, display_name, reminder_timezone, last_test_reminder_at, photo_url')
      .eq('id', uid)
      .maybeSingle();

    if (userErr) throw userErr;

    const lastTestMs = userData?.last_test_reminder_at
      ? Date.parse(userData.last_test_reminder_at)
      : 0;
    const elapsed = Date.now() - lastTestMs;
    if (lastTestMs > 0 && elapsed < TEST_COOLDOWN_MS) {
      const waitSecs = Math.ceil((TEST_COOLDOWN_MS - elapsed) / 1000);
      return jsonResponse(
        {
          ok: false,
          error: `PLEASE WAIT ${waitSecs}S BEFORE SENDING ANOTHER TEST EMAIL.`,
        },
        429
      );
    }

    const timeZone = sanitizeTimeZone(userData?.reminder_timezone || body?.timezone || 'UTC');
    const clock = getLocalClockInTimezone(new Date(), timeZone);

    const { data: challengeRows, error: chalErr } = await supabase
      .from('challenge_solves')
      .select('date_key, is_live_solve, solved_at')
      .eq('user_id', uid)
      .order('date_key', { ascending: false })
      .limit(60);

    if (chalErr) throw chalErr;

    const streakInfo = computeServerStreakFromDocs(challengeRows || [], clock.dateKey, clock.timeZone);

    const appUrl = getPublicAppUrl();
    const sig = createUnsubscribeToken(uid);
    const unsubscribeUrl = `${appUrl}/api/unsubscribe-reminder?uid=${encodeURIComponent(uid)}&sig=${encodeURIComponent(sig)}`;

    const { subject, html, text } = buildReminderEmail({
      displayName: userData?.display_name || tokenName || 'Operator',
      streak: streakInfo.currentStreak,
      minutesUntilMidnight: clock.minutesUntilMidnight,
      localDateKey: clock.dateKey,
      timeZone: clock.timeZone,
      appUrl,
      unsubscribeUrl,
      isTest: true,
    });

    await sendReminderMail({ to: email, subject, html, text });

    const { error: upsertErr } = await supabase.from('profiles').upsert(
      {
        id: uid,
        email,
        display_name: String(userData?.display_name || tokenName || 'Operator').trim().slice(0, 120) || 'Operator',
        photo_url: String(userData?.photo_url || photoURL || '').trim().slice(0, 500),
        last_test_reminder_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );

    if (upsertErr) throw upsertErr;

    return jsonResponse({
      ok: true,
      sentTo: email,
      timezone: clock.timeZone,
    });
  } catch (err) {
    console.error('[send-test-reminder] Error:', err?.message || err);
    return jsonResponse(
      { ok: false, error: 'FAILED TO SEND TEST REMINDER EMAIL. CHECK SERVER LOGS.' },
      500
    );
  }
}
