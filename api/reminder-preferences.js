import {
  isSupabaseAdminConfigured,
  getSupabaseAdmin,
  verifySupabaseBearerToken,
} from './_lib/supabaseAdmin.js';
import { sanitizeLeadHours, sanitizeTimeZone } from './_lib/reminderLogic.js';

const JSON_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

function jsonResponse(payload, status = 200) {
  return Response.json(payload, { status, headers: JSON_HEADERS });
}

export async function POST(request) {
  try {
    if (!isSupabaseAdminConfigured()) {
      return jsonResponse(
        { ok: false, error: 'SUPABASE ADMIN SERVICE IS NOT CONFIGURED ON THE SERVER YET.' },
        503
      );
    }

    const authResult = await verifySupabaseBearerToken(request);
    if (!authResult.ok) {
      return jsonResponse({ ok: false, error: authResult.error }, authResult.status);
    }

    const { uid, email, displayName: tokenName, photoURL } = authResult.user;

    let body = {};
    try {
      body = (await request.json()) || {};
    } catch {
      body = {};
    }

    const emailRemindersEnabled = Boolean(body.emailRemindersEnabled);
    const reminderHoursBeforeReset = sanitizeLeadHours(body.reminderHoursBeforeReset);
    const reminderTimezone = sanitizeTimeZone(body.reminderTimezone);
    const reminderOnlyWhenStreakAtRisk = Boolean(body.reminderOnlyWhenStreakAtRisk);

    const supabase = getSupabaseAdmin();
    const { data: existing, error: selectErr } = await supabase
      .from('profiles')
      .select('id, display_name, photo_url, last_reminder_date_key')
      .eq('id', uid)
      .maybeSingle();

    if (selectErr) throw selectErr;

    const payload = {
      id: uid,
      email,
      display_name:
        String(existing?.display_name || tokenName || 'Operator').trim().slice(0, 120) ||
        'Operator',
      photo_url: String(existing?.photo_url || photoURL || '').trim().slice(0, 500),
      email_reminders_enabled: emailRemindersEnabled,
      reminder_hours_before_reset: reminderHoursBeforeReset,
      reminder_timezone: reminderTimezone,
      reminder_only_when_streak_at_risk: reminderOnlyWhenStreakAtRisk,
    };

    const { error: upsertErr } = await supabase
      .from('profiles')
      .upsert(payload, { onConflict: 'id' });

    if (upsertErr) throw upsertErr;

    return jsonResponse({
      ok: true,
      prefs: {
        emailRemindersEnabled,
        reminderHoursBeforeReset,
        reminderTimezone,
        reminderOnlyWhenStreakAtRisk,
        lastReminderDateKey:
          typeof existing?.last_reminder_date_key === 'string'
            ? existing.last_reminder_date_key
            : null,
      },
    });
  } catch (err) {
    console.error('[reminder-preferences] Error:', err?.message || err);
    return jsonResponse(
      { ok: false, error: 'FAILED TO SAVE REMINDER PREFERENCES ON SERVER.' },
      500
    );
  }
}
