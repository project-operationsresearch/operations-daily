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

    const supabase = getSupabaseAdmin();
    const { data: existing, error: selectErr } = await supabase
      .from('profiles')
      .select(
        'id, display_name, photo_url, email_reminders_enabled, reminder_hours_before_reset, reminder_timezone, reminder_only_when_streak_at_risk, last_reminder_date_key, email_release_updates_enabled, last_emailed_release_version'
      )
      .eq('id', uid)
      .maybeSingle();

    if (selectErr) throw selectErr;

    const emailRemindersEnabled =
      typeof body.emailRemindersEnabled === 'boolean'
        ? body.emailRemindersEnabled
        : Boolean(existing?.email_reminders_enabled);
    const reminderHoursBeforeReset =
      body.reminderHoursBeforeReset !== undefined
        ? sanitizeLeadHours(body.reminderHoursBeforeReset)
        : sanitizeLeadHours(existing?.reminder_hours_before_reset ?? 2);
    const reminderTimezone =
      body.reminderTimezone !== undefined
        ? sanitizeTimeZone(body.reminderTimezone)
        : sanitizeTimeZone(existing?.reminder_timezone || 'UTC');
    const reminderOnlyWhenStreakAtRisk =
      typeof body.reminderOnlyWhenStreakAtRisk === 'boolean'
        ? body.reminderOnlyWhenStreakAtRisk
        : Boolean(existing?.reminder_only_when_streak_at_risk);
    const emailReleaseUpdatesEnabled =
      typeof body.emailReleaseUpdatesEnabled === 'boolean'
        ? body.emailReleaseUpdatesEnabled
        : Boolean(existing?.email_release_updates_enabled);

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
      email_release_updates_enabled: emailReleaseUpdatesEnabled,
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
        emailReleaseUpdatesEnabled,
        lastEmailedReleaseVersion:
          typeof existing?.last_emailed_release_version === 'string'
            ? existing.last_emailed_release_version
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
