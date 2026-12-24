import { handleSchedule } from '@vercel/schedules';
import { isSupabaseAdminConfigured, getSupabaseAdmin } from './_lib/supabaseAdmin.js';
import {
  getLocalClockInTimezone,
  computeServerStreakFromDocs,
  shouldSendReminderNow,
} from './_lib/reminderLogic.js';
import {
  createUnsubscribeToken,
  getPublicAppUrl,
  buildReminderEmail,
  buildReleaseUpdateEmail,
  sendReminderMail,
} from './_lib/mailer.js';
import { CURRENT_RELEASE } from '../shared/releaseNotes.js';

export const POST = handleSchedule(async (metadata) => {
  const hasRequiredEnv =
    isSupabaseAdminConfigured() &&
    Boolean((process.env.GMAIL_USER || '').trim()) &&
    Boolean((process.env.GMAIL_APP_PASSWORD || '').trim()) &&
    Boolean((process.env.UNSUBSCRIBE_SECRET || '').trim());

  if (!hasRequiredEnv) {
    console.warn('[send-reset-reminders] Skipped run: missing required server environment variables.');
    return;
  }

  const supabase = getSupabaseAdmin();
  const now = new Date();
  const appUrl = getPublicAppUrl();

  // Hourly query also keeps free-tier Supabase Postgres active
  const { data: optedInUsers, error: queryErr } = await supabase
    .from('profiles')
    .select(
      'id, email, display_name, reminder_timezone, reminder_hours_before_reset, reminder_only_when_streak_at_risk, last_reminder_date_key'
    )
    .eq('email_reminders_enabled', true);

  if (queryErr) {
    console.error('[send-reset-reminders] Failed querying opted-in profiles:', queryErr.message);
    return;
  }

  let checked = 0;
  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const userData of optedInUsers || []) {
    checked++;
    const uid = userData.id;
    const email = typeof userData.email === 'string' ? userData.email.trim() : '';

    if (!email) {
      skipped++;
      continue;
    }

    const timeZone = userData.reminder_timezone || 'UTC';
    const leadHours = userData.reminder_hours_before_reset ?? 2;
    const onlyWhenStreakAtRisk = Boolean(userData.reminder_only_when_streak_at_risk);
    const prevLastReminderDateKey = userData.last_reminder_date_key || null;

    const clock = getLocalClockInTimezone(now, timeZone);
    const preCheck = shouldSendReminderNow({
      now,
      timeZone: clock.timeZone,
      leadHours,
      lastReminderDateKey: prevLastReminderDateKey,
      hasSolvedToday: false,
      onlyWhenStreakAtRisk: false,
      currentStreak: 1,
    });

    if (!preCheck.eligible) {
      skipped++;
      continue;
    }

    try {
      const { data: challengeRows, error: chalErr } = await supabase
        .from('challenge_solves')
        .select('date_key, is_live_solve, solved_at')
        .eq('user_id', uid)
        .order('date_key', { ascending: false })
        .limit(90);

      if (chalErr) throw chalErr;

      const streakInfo = computeServerStreakFromDocs(challengeRows || [], clock.dateKey, clock.timeZone);

      const finalCheck = shouldSendReminderNow({
        now,
        timeZone: clock.timeZone,
        leadHours,
        lastReminderDateKey: prevLastReminderDateKey,
        hasSolvedToday: streakInfo.solvedToday,
        onlyWhenStreakAtRisk,
        currentStreak: streakInfo.currentStreak,
      });

      if (!finalCheck.eligible) {
        skipped++;
        continue;
      }

      // Atomically claim today's reminder slot with a conditional UPDATE to prevent duplicate sends
      const { data: claimedRows, error: claimErr } = await supabase
        .from('profiles')
        .update({
          last_reminder_date_key: finalCheck.localDateKey,
          last_reminder_execution_id: String(metadata?.executionId || 'manual').slice(0, 128),
        })
        .eq('id', uid)
        .eq('email_reminders_enabled', true)
        .or(`last_reminder_date_key.is.null,last_reminder_date_key.neq.${finalCheck.localDateKey}`)
        .select('id');

      if (claimErr) throw claimErr;
      if (!Array.isArray(claimedRows) || claimedRows.length === 0) {
        skipped++;
        continue;
      }

      const sig = createUnsubscribeToken(uid);
      const unsubscribeUrl = `${appUrl}/api/unsubscribe-reminder?uid=${encodeURIComponent(uid)}&sig=${encodeURIComponent(sig)}`;

      const { subject, html, text } = buildReminderEmail({
        displayName: userData.display_name || 'Operator',
        streak: streakInfo.currentStreak,
        minutesUntilMidnight: finalCheck.minutesUntilMidnight,
        localDateKey: finalCheck.localDateKey,
        timeZone: finalCheck.timeZone,
        appUrl,
        unsubscribeUrl,
        isTest: false,
      });

      try {
        await sendReminderMail({ to: email, subject, html, text });
        sent++;
      } catch (mailErr) {
        failed++;
        console.error(`[send-reset-reminders] SMTP send failed for uid=${uid}:`, mailErr?.message || mailErr);
        // Roll back claim so next hourly run can retry cleanly
        try {
          await supabase
            .from('profiles')
            .update({ last_reminder_date_key: prevLastReminderDateKey })
            .eq('id', uid);
        } catch {
          // ignore rollback errors
        }
      }
    } catch (userErr) {
      failed++;
      console.error(`[send-reset-reminders] Failed processing uid=${uid}:`, userErr?.message || userErr);
    }
  }

  // Phase 2: One-time Site & Release Update Emails (gated by CURRENT_RELEASE.sendEmail)
  const releaseVersion = String(CURRENT_RELEASE?.version || '').trim();
  const releaseEmailEnabled = CURRENT_RELEASE?.sendEmail === true && Boolean(releaseVersion);
  let releaseChecked = 0;
  let releaseSent = 0;
  let releaseSkipped = 0;
  let releaseFailed = 0;

  if (releaseEmailEnabled) {
    const { data: releaseSubscribers, error: releaseQueryErr } = await supabase
      .from('profiles')
      .select('id, email, display_name, last_emailed_release_version')
      .eq('email_release_updates_enabled', true)
      .or(`last_emailed_release_version.is.null,last_emailed_release_version.neq.${releaseVersion}`);

    if (releaseQueryErr) {
      console.error(
        '[send-reset-reminders] Failed querying release update subscribers:',
        releaseQueryErr.message
      );
    } else {
      for (const userData of releaseSubscribers || []) {
        releaseChecked++;
        const uid = userData.id;
        const email = typeof userData.email === 'string' ? userData.email.trim() : '';
        if (!email) {
          releaseSkipped++;
          continue;
        }

        const prevVersion = userData.last_emailed_release_version || null;

        try {
          // Atomically claim this release version slot to prevent duplicate sends across overlapping runs
          const { data: claimedRows, error: claimErr } = await supabase
            .from('profiles')
            .update({ last_emailed_release_version: releaseVersion })
            .eq('id', uid)
            .eq('email_release_updates_enabled', true)
            .or(`last_emailed_release_version.is.null,last_emailed_release_version.neq.${releaseVersion}`)
            .select('id');

          if (claimErr) throw claimErr;
          if (!Array.isArray(claimedRows) || claimedRows.length === 0) {
            releaseSkipped++;
            continue;
          }

          const sig = createUnsubscribeToken(uid, 'release');
          const unsubscribeUrl = `${appUrl}/api/unsubscribe-reminder?uid=${encodeURIComponent(uid)}&sig=${encodeURIComponent(sig)}&type=release`;

          const { subject, html, text } = buildReleaseUpdateEmail({
            displayName: userData.display_name || 'Operator',
            release: CURRENT_RELEASE,
            appUrl,
            unsubscribeUrl,
            isTest: false,
          });

          try {
            await sendReminderMail({ to: email, subject, html, text });
            releaseSent++;
          } catch (mailErr) {
            releaseFailed++;
            console.error(
              `[send-reset-reminders] Release email SMTP send failed for uid=${uid}:`,
              mailErr?.message || mailErr
            );
            // Roll back claim so the next hourly run retries cleanly
            try {
              await supabase
                .from('profiles')
                .update({ last_emailed_release_version: prevVersion })
                .eq('id', uid);
            } catch {
              // ignore rollback errors
            }
          }
        } catch (userErr) {
          releaseFailed++;
          console.error(
            `[send-reset-reminders] Failed processing release email for uid=${uid}:`,
            userErr?.message || userErr
          );
        }
      }
    }
  }

  console.log(
    JSON.stringify({
      event: 'daily-reset-reminders-complete',
      executionId: metadata?.executionId || null,
      checked,
      sent,
      skipped,
      failed,
      releaseVersion,
      releaseEmailEnabled,
      releaseChecked,
      releaseSent,
      releaseSkipped,
      releaseFailed,
    })
  );
});
