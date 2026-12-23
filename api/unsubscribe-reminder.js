import { getAdminDb } from './_lib/firebaseAdmin.js';
import { verifyUnsubscribeToken, getPublicAppUrl, escapeHtml } from './_lib/mailer.js';

const SECURITY_HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
};

function renderHtmlPage({ title, heading, message, appUrl, isError = false, confirmForm = null }) {
  const accent = isError ? '#f87171' : '#4ade80';
  const formHtml = confirmForm
    ? `<form method="POST" action="${escapeHtml(confirmForm.action)}" style="margin:0 0 18px;">
        <input type="hidden" name="uid" value="${escapeHtml(confirmForm.uid)}" />
        <input type="hidden" name="sig" value="${escapeHtml(confirmForm.sig)}" />
        <button type="submit" style="display:inline-block;padding:10px 24px;border:1.5px solid #4ade80;border-radius:999px;background:#0a2614;color:#4ade80;font-family:'Courier New',Courier,monospace;font-weight:bold;font-size:13px;letter-spacing:1.2px;cursor:pointer;">
          CONFIRM UNSUBSCRIBE
        </button>
      </form>`
    : '';
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)} — Operations Daily</title>
</head>
<body style="margin:0;padding:40px 16px;background:#000000;color:${accent};font-family:'Courier New',Courier,monospace;text-align:center;">
  <div style="max-width:480px;margin:0 auto;border:2px solid ${accent};border-radius:10px;background:#07140b;padding:28px 22px;">
    <div style="font-size:12px;letter-spacing:2px;opacity:0.85;margin-bottom:8px;">OPERATIONS DAILY</div>
    <h1 style="margin:0 0 12px;font-size:20px;letter-spacing:1.5px;">${escapeHtml(heading)}</h1>
    <p style="margin:0 0 22px;font-size:14px;line-height:1.6;color:#d1fae5;">${escapeHtml(message)}</p>
    ${formHtml}
    <a href="${escapeHtml(appUrl)}/#/settings" style="display:inline-block;padding:10px 22px;border:1.5px solid #4ade80;border-radius:999px;color:#4ade80;text-decoration:none;font-weight:bold;font-size:13px;letter-spacing:1.2px;">
      OPEN SETTINGS &rarr;
    </a>
  </div>
</body>
</html>`;
}

function invalidLinkResponse(appUrl) {
  return new Response(
    renderHtmlPage({
      title: 'Invalid Unsubscribe Link',
      heading: 'INVALID UNSUBSCRIBE LINK',
      message: 'This unsubscribe link is invalid or expired. You can update your email preferences anytime under Settings -> Account.',
      appUrl,
      isError: true,
    }),
    { status: 400, headers: SECURITY_HEADERS }
  );
}

export async function GET(request) {
  const appUrl = getPublicAppUrl();
  try {
    const { searchParams } = new URL(request.url);
    const uid = (searchParams.get('uid') || '').trim();
    const sig = (searchParams.get('sig') || '').trim();

    if (!verifyUnsubscribeToken(uid, sig)) {
      return invalidLinkResponse(appUrl);
    }

    return new Response(
      renderHtmlPage({
        title: 'Confirm Unsubscribe',
        heading: 'UNSUBSCRIBE FROM REMINDERS?',
        message: 'Click the button below to stop receiving Daily Challenge near-reset email notifications. Email scanners cannot trigger this automatically.',
        appUrl,
        confirmForm: {
          action: `${appUrl}/api/unsubscribe-reminder?uid=${encodeURIComponent(uid)}&sig=${encodeURIComponent(sig)}`,
          uid,
          sig,
        },
      }),
      { status: 200, headers: SECURITY_HEADERS }
    );
  } catch (err) {
    console.error('[unsubscribe-reminder] GET Error:', err?.message || err);
    return new Response(
      renderHtmlPage({
        title: 'Unsubscribe Error',
        heading: 'UNABLE TO LOAD PREFERENCES',
        message: 'Could not load your unsubscribe confirmation right now. Please sign in and toggle Reminders OFF under Settings -> Account.',
        appUrl,
        isError: true,
      }),
      { status: 500, headers: SECURITY_HEADERS }
    );
  }
}

export async function POST(request) {
  const appUrl = getPublicAppUrl();
  try {
    const { searchParams } = new URL(request.url);
    let uid = (searchParams.get('uid') || '').trim();
    let sig = (searchParams.get('sig') || '').trim();

    // Support both form POST fields and RFC 8058 List-Unsubscribe-Post (uid/sig in query string)
    if (!uid || !sig) {
      const contentType = request.headers.get('content-type') || '';
      if (contentType.includes('application/x-www-form-urlencoded') || contentType.includes('multipart/form-data')) {
        const formData = await request.formData();
        uid = uid || String(formData.get('uid') || '').trim();
        sig = sig || String(formData.get('sig') || '').trim();
      } else {
        const raw = await request.text();
        const params = new URLSearchParams(raw);
        uid = uid || (params.get('uid') || '').trim();
        sig = sig || (params.get('sig') || '').trim();
      }
    }

    if (!verifyUnsubscribeToken(uid, sig)) {
      return invalidLinkResponse(appUrl);
    }

    const { db, FieldValue } = await getAdminDb();
    const userRef = db.collection('users').doc(uid);
    const snap = await userRef.get();
    if (snap.exists) {
      await userRef.update({
        emailRemindersEnabled: false,
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    return new Response(
      renderHtmlPage({
        title: 'Unsubscribed',
        heading: 'REMINDERS DISABLED',
        message: 'You have been unsubscribed from Daily Challenge near-reset email notifications. You can re-enable them anytime under Settings -> Account.',
        appUrl,
      }),
      { status: 200, headers: SECURITY_HEADERS }
    );
  } catch (err) {
    console.error('[unsubscribe-reminder] POST Error:', err?.message || err);
    return new Response(
      renderHtmlPage({
        title: 'Unsubscribe Error',
        heading: 'UNABLE TO UPDATE PREFERENCES',
        message: 'Could not update your notification preferences right now. Please sign in and toggle Reminders OFF under Settings -> Account.',
        appUrl,
        isError: true,
      }),
      { status: 500, headers: SECURITY_HEADERS }
    );
  }
}
