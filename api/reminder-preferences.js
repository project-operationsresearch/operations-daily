import { getAdminAuth, getAdminDb } from './_lib/firebaseAdmin.js';
import { sanitizeLeadHours, sanitizeTimeZone } from './_lib/reminderLogic.js';

function normalizeDisplayName(existingName, tokenName, email) {
  const candidate = String(existingName || tokenName || email?.split('@')[0] || 'Operator')
    .trim()
    .slice(0, 120);
  return candidate || 'Operator';
}

export async function POST(request) {
  try {
    if (!((process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim())) {
      return Response.json(
        { ok: false, error: 'FIREBASE ADMIN SERVICE IS NOT CONFIGURED ON THE SERVER YET.' },
        { status: 503 }
      );
    }

    const authHeader = request.headers.get('authorization') || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match) {
      return Response.json({ ok: false, error: 'MISSING AUTHORIZATION TOKEN.' }, { status: 401 });
    }

    let decoded;
    try {
      const adminAuth = await getAdminAuth();
      decoded = await adminAuth.verifyIdToken(match[1].trim());
    } catch {
      return Response.json({ ok: false, error: 'INVALID OR EXPIRED AUTHENTICATION TOKEN.' }, { status: 401 });
    }

    const uid = decoded?.uid;
    const email = (decoded?.email || '').trim().slice(0, 254);
    if (!uid || !email || !decoded.email_verified) {
      return Response.json(
        { ok: false, error: 'VERIFIED GOOGLE ACCOUNT EMAIL IS REQUIRED.' },
        { status: 403 }
      );
    }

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

    const { db, FieldValue, Timestamp } = await getAdminDb();
    const userRef = db.collection('users').doc(uid);
    const userSnap = await userRef.get();
    const existing = userSnap.exists ? (userSnap.data() || {}) : {};

    const payload = {
      uid,
      email,
      displayName: normalizeDisplayName(existing.displayName, decoded.name, email),
      emailRemindersEnabled,
      reminderHoursBeforeReset,
      reminderTimezone,
      reminderOnlyWhenStreakAtRisk,
      updatedAt: FieldValue.serverTimestamp(),
    };

    // Ensure photoURL is valid if provided on auth token and missing on doc
    if (!existing.photoURL && decoded.picture) {
      payload.photoURL = String(decoded.picture).trim().slice(0, 500);
    }

    // Heal missing or string-typed legacy v1 createdAt fields into valid Firestore Timestamps
    const hasValidCreatedAt =
      existing.createdAt && typeof existing.createdAt.toDate === 'function';
    if (!hasValidCreatedAt) {
      if (typeof existing.createdAt === 'string') {
        const parsed = new Date(existing.createdAt);
        payload.createdAt = Number.isNaN(parsed.getTime())
          ? FieldValue.serverTimestamp()
          : Timestamp.fromDate(parsed);
      } else {
        payload.createdAt = FieldValue.serverTimestamp();
      }
    }

    // Clean up legacy v1 `username` field if present so client profile rules stay satisfied
    if ('username' in existing) {
      payload.username = FieldValue.delete();
    }

    await userRef.set(payload, { merge: true });

    return Response.json({
      ok: true,
      prefs: {
        emailRemindersEnabled,
        reminderHoursBeforeReset,
        reminderTimezone,
        reminderOnlyWhenStreakAtRisk,
        lastReminderDateKey:
          typeof existing.lastReminderDateKey === 'string' ? existing.lastReminderDateKey : null,
      },
    });
  } catch (err) {
    console.error('[reminder-preferences] Error:', err?.message || err);
    return Response.json(
      { ok: false, error: 'FAILED TO SAVE REMINDER PREFERENCES ON SERVER.' },
      { status: 500 }
    );
  }
}
