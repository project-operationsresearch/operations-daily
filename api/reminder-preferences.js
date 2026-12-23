import { getAdminAuth, getAdminDb } from './_lib/firebaseAdmin.js';
import { sanitizeLeadHours, sanitizeTimeZone } from './_lib/reminderLogic.js';

const JSON_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

function jsonResponse(payload, status = 200) {
  return Response.json(payload, { status, headers: JSON_HEADERS });
}

function normalizeDisplayName(existingName, tokenName, email) {
  const candidate = String(existingName || tokenName || email?.split('@')[0] || 'Operator')
    .trim()
    .slice(0, 120);
  return candidate || 'Operator';
}

export async function POST(request) {
  try {
    if (!((process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim())) {
      return jsonResponse(
        { ok: false, error: 'FIREBASE ADMIN SERVICE IS NOT CONFIGURED ON THE SERVER YET.' },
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
    const email = (decoded?.email || '').trim().slice(0, 254);
    if (!uid || !email || !decoded.email_verified) {
      return jsonResponse(
        { ok: false, error: 'VERIFIED GOOGLE ACCOUNT EMAIL IS REQUIRED.' },
        403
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

    return jsonResponse({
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
    return jsonResponse(
      { ok: false, error: 'FAILED TO SAVE REMINDER PREFERENCES ON SERVER.' },
      500
    );
  }
}
