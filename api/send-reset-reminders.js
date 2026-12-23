import { handleSchedule } from '@vercel/schedules';
import { getAdminDb } from './_lib/firebaseAdmin.js';
import {
  getLocalClockInTimezone,
  computeServerStreakFromDocs,
  shouldSendReminderNow,
} from './_lib/reminderLogic.js';
import {
  createUnsubscribeToken,
  getPublicAppUrl,
  buildReminderEmail,
  sendReminderMail,
} from './_lib/mailer.js';

export const POST = handleSchedule(async (metadata) => {
  const hasRequiredEnv =
    Boolean((process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim()) &&
    Boolean((process.env.GMAIL_USER || '').trim()) &&
    Boolean((process.env.GMAIL_APP_PASSWORD || '').trim()) &&
    Boolean((process.env.UNSUBSCRIBE_SECRET || '').trim());

  if (!hasRequiredEnv) {
    console.warn('[send-reset-reminders] Skipped run: missing required server environment variables.');
    return;
  }

  const { db, FieldValue } = await getAdminDb();
  const now = new Date();
  const appUrl = getPublicAppUrl();

  const optedInSnap = await db
    .collection('users')
    .where('emailRemindersEnabled', '==', true)
    .get();

  let checked = 0;
  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const userDoc of optedInSnap.docs) {
    checked++;
    const uid = userDoc.id;
    const userData = userDoc.data() || {};
    const email = typeof userData.email === 'string' ? userData.email.trim() : '';

    if (!email) {
      skipped++;
      continue;
    }

    const timeZone = userData.reminderTimezone || 'UTC';
    const leadHours = userData.reminderHoursBeforeReset ?? 2;
    const onlyWhenStreakAtRisk = Boolean(userData.reminderOnlyWhenStreakAtRisk);
    const prevLastReminderDateKey = userData.lastReminderDateKey || null;

    // Pre-check window and daily dedup before querying challenge subcollection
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
      const challengeSnap = await db
        .collection('users')
        .doc(uid)
        .collection('challenges')
        .orderBy('dateKey', 'desc')
        .limit(90)
        .get();

      const challengeDocs = challengeSnap.docs.map((d) => d.data());
      const streakInfo = computeServerStreakFromDocs(challengeDocs, clock.dateKey, clock.timeZone);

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

      // Atomically claim today's reminder slot inside a transaction to avoid duplicate sends
      const userRef = db.collection('users').doc(uid);
      const claimed = await db.runTransaction(async (tx) => {
        const freshSnap = await tx.get(userRef);
        const fresh = freshSnap.data() || {};
        if (!fresh.emailRemindersEnabled || fresh.lastReminderDateKey === finalCheck.localDateKey) {
          return false;
        }
        tx.update(userRef, {
          lastReminderDateKey: finalCheck.localDateKey,
          lastReminderExecutionId: String(metadata?.executionId || 'manual').slice(0, 128),
        });
        return true;
      });

      if (!claimed) {
        skipped++;
        continue;
      }

      const sig = createUnsubscribeToken(uid);
      const unsubscribeUrl = `${appUrl}/api/unsubscribe-reminder?uid=${encodeURIComponent(uid)}&sig=${encodeURIComponent(sig)}`;

      const { subject, html, text } = buildReminderEmail({
        displayName: userData.displayName || 'Operator',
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
          await userRef.update({
            lastReminderDateKey: prevLastReminderDateKey || FieldValue.delete(),
          });
        } catch {
          // ignore rollback errors
        }
      }
    } catch (userErr) {
      failed++;
      console.error(`[send-reset-reminders] Failed processing uid=${uid}:`, userErr?.message || userErr);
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
    })
  );
});
