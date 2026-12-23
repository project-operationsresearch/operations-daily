import { getAdminAuth, getAdminDb } from './_lib/firebaseAdmin.js';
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
      !((process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim()) ||
      !((process.env.GMAIL_USER || '').trim()) ||
      !((process.env.GMAIL_APP_PASSWORD || '').trim()) ||
      !((process.env.UNSUBSCRIBE_SECRET || '').trim());

    if (missingEnv) {
      return jsonResponse(
        { ok: false, error: 'EMAIL REMINDER SERVICE IS NOT CONFIGURED ON THE SERVER YET.' },
        503
      );
    }

    const authHeader = request.headers.get('authorization') || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match) {
      return jsonResponse({ ok: false, error: 'MISSING AUTHORIZATION TOKEN.' }, 401);
    }

    let decoded;
    try {
      const adminAuth = await getAdminAuth();
      decoded = await adminAuth.verifyIdToken(match[1].trim());
    } catch {
      return jsonResponse({ ok: false, error: 'INVALID OR EXPIRED AUTHENTICATION TOKEN.' }, 401);
    }

    const uid = decoded?.uid;
    const email = decoded?.email;
    if (!uid || !email || !decoded.email_verified) {
      return jsonResponse(
        { ok: false, error: 'VERIFIED GOOGLE ACCOUNT EMAIL IS REQUIRED.' },
        403
      );
    }

    let body;
    try {
      body = await request.json();
    } catch {
      body = undefined;
    }

    const { db, FieldValue } = await getAdminDb();
    const userRef = db.collection('users').doc(uid);
    const userSnap = await userRef.get();
    const userData = userSnap.exists ? (userSnap.data() || {}) : {};

    const lastTestMs = userData.lastTestReminderAt?.toMillis?.() || 0;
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

    const timeZone = sanitizeTimeZone(userData.reminderTimezone || body?.timezone || 'UTC');
    const clock = getLocalClockInTimezone(new Date(), timeZone);

    const challengeSnap = await userRef
      .collection('challenges')
      .orderBy('dateKey', 'desc')
      .limit(60)
      .get();

    const challengeDocs = challengeSnap.docs.map((d) => d.data());
    const streakInfo = computeServerStreakFromDocs(challengeDocs, clock.dateKey, clock.timeZone);

    const appUrl = getPublicAppUrl();
    const sig = createUnsubscribeToken(uid);
    const unsubscribeUrl = `${appUrl}/api/unsubscribe-reminder?uid=${encodeURIComponent(uid)}&sig=${encodeURIComponent(sig)}`;

    const { subject, html, text } = buildReminderEmail({
      displayName: userData.displayName || decoded.name || 'Operator',
      streak: streakInfo.currentStreak,
      minutesUntilMidnight: clock.minutesUntilMidnight,
      localDateKey: clock.dateKey,
      timeZone: clock.timeZone,
      appUrl,
      unsubscribeUrl,
      isTest: true,
    });

    await sendReminderMail({ to: email, subject, html, text });

    const profilePatch = {
      lastTestReminderAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };
    if (!userSnap.exists || !userData.uid || !userData.email) {
      profilePatch.uid = uid;
      profilePatch.email = email.trim().slice(0, 254);
      profilePatch.displayName =
        String(userData.displayName || decoded.name || email.split('@')[0] || 'Operator')
          .trim()
          .slice(0, 120) || 'Operator';
    }
    if (!userData.createdAt) {
      profilePatch.createdAt = FieldValue.serverTimestamp();
    }
    await userRef.set(profilePatch, { merge: true });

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
