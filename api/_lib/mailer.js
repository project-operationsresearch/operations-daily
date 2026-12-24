import crypto from 'node:crypto';
import { CURRENT_RELEASE } from '../../shared/releaseNotes.js';

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getUnsubscribeSecret(overrideSecret) {
  const secret = (overrideSecret ?? process.env.UNSUBSCRIBE_SECRET ?? '').trim();
  if (!secret) {
    throw new Error('UNSUBSCRIBE_SECRET environment variable is not configured.');
  }
  return secret;
}

export function createUnsubscribeToken(uid, scope = 'reminder', overrideSecret) {
  const secret = getUnsubscribeSecret(overrideSecret);
  const normalizedScope = scope === 'release' ? 'release' : 'reminder';
  const payload =
    normalizedScope === 'release'
      ? `unsub:release:${String(uid || '')}`
      : `unsub:${String(uid || '')}`;
  return crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('hex');
}

export function verifyUnsubscribeToken(uid, sig, scope = 'reminder', overrideSecret) {
  if (!uid || typeof sig !== 'string' || !/^[0-9a-f]{64}$/i.test(sig.trim())) {
    return false;
  }
  try {
    const expected = createUnsubscribeToken(uid, scope, overrideSecret);
    const a = Buffer.from(expected, 'hex');
    const b = Buffer.from(sig.trim(), 'hex');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function formatRemainingLabel(minutesUntilMidnight) {
  const mins = Math.max(1, Math.round(Number(minutesUntilMidnight) || 0));
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hrs > 0 && rem > 0) return `${hrs}h ${rem}m`;
  if (hrs > 0) return `${hrs}h`;
  return `${rem}m`;
}

export function getPublicAppUrl() {
  const raw = (process.env.APP_PUBLIC_URL || 'https://operations-daily.vercel.app').trim();
  return raw.replace(/\/+$/, '');
}

export function buildReminderEmail({
  displayName = 'Operator',
  streak = 0,
  minutesUntilMidnight = 120,
  localDateKey = '',
  timeZone = 'UTC',
  appUrl = getPublicAppUrl(),
  unsubscribeUrl = '',
  isTest = false,
}) {
  const safeName = String(displayName || 'Operator').trim().slice(0, 80) || 'Operator';
  const remainingText = formatRemainingLabel(minutesUntilMidnight);
  const hasStreak = Number(streak) > 0;
  const challengeUrl = `${appUrl}/#/challenge`;

  const baseSubject = hasStreak
    ? `Operations Daily: Your ${streak}-day streak resets in ${remainingText}!`
    : `Operations Daily: Today's Daily Challenges reset in ${remainingText}`;
  const subject = isTest ? `[TEST] ${baseSubject}` : baseSubject;

  const statusHeadline = hasStreak
    ? `${streak}-DAY STREAK AT RISK`
    : 'DAILY CHALLENGES RESET SOON';

  const statusSummary = hasStreak
    ? `You have an active ${streak}-day Daily Challenge streak. Solve at least 1 active challenge before local midnight (${localDateKey || 'today'}, ${timeZone}) to keep your streak alive.`
    : `Today's Daily Challenges across OR I, OR II, and OM (14 active tracks) reset in about ${remainingText} at midnight (${timeZone}). Solve any 1 active track to start your streak.`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#07140b;font-family:'Courier New',Courier,monospace;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#07140b;padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border:2px solid #064e3b;border-radius:10px;overflow:hidden;">
          <tr>
            <td style="background-color:#0d2818;padding:16px 22px;border-bottom:2px solid #4ade80;">
              <div style="font-size:12px;letter-spacing:2px;color:#86efac;font-weight:bold;">
                OPERATIONS DAILY · RESET ALERT${isTest ? ' [TEST]' : ''}
              </div>
              <div style="margin-top:4px;font-size:18px;letter-spacing:1.5px;color:#4ade80;font-weight:bold;">
                ${escapeHtml(statusHeadline)}
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:22px;color:#022c22;font-size:14px;line-height:1.6;">
              <p style="margin:0 0 12px;">Hello <strong>${escapeHtml(safeName)}</strong>,</p>
              <p style="margin:0 0 16px;">${escapeHtml(statusSummary)}</p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#ecfdf5;border:1.5px solid #047857;border-radius:6px;margin-bottom:18px;">
                <tr>
                  <td style="padding:12px 14px;font-size:13px;color:#065f46;">
                    <div><strong>CURRENT STREAK:</strong> ${escapeHtml(String(streak))} ${streak === 1 ? 'day' : 'days'}</div>
                    <div><strong>TIME UNTIL RESET:</strong> ~${escapeHtml(remainingText)} (${escapeHtml(timeZone)})</div>
                    <div><strong>TRACKS AVAILABLE:</strong> OR I (LP, IP, SA, SP) · OR II · OM (14 tracks)</div>
                  </td>
                </tr>
              </table>

              <div style="text-align:center;margin:20px 0 8px;">
                <a href="${escapeHtml(challengeUrl)}" style="display:inline-block;padding:12px 24px;background-color:#0d2818;color:#4ade80;border:2px solid #4ade80;border-radius:999px;text-decoration:none;font-weight:bold;font-size:13px;letter-spacing:1.5px;">
                  OPEN DAILY CHALLENGES &rarr;
                </a>
              </div>
            </td>
          </tr>
          <tr>
            <td style="background-color:#f2f6f3;padding:14px 22px;border-top:1px solid #d1fae5;font-size:11px;color:#1b5e47;line-height:1.5;">
              <div>Sent because Daily Reset Email Reminders are enabled on your Operations Daily account.</div>
              ${
                unsubscribeUrl
                  ? `<div style="margin-top:6px;"><a href="${escapeHtml(unsubscribeUrl)}" style="color:#064e3b;font-weight:bold;">Unsubscribe from reset reminders</a></div>`
                  : ''
              }
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    `OPERATIONS DAILY${isTest ? ' [TEST]' : ''} — ${statusHeadline}`,
    '',
    `Hello ${safeName},`,
    '',
    statusSummary,
    '',
    `Current Streak: ${streak} ${streak === 1 ? 'day' : 'days'}`,
    `Time Until Midnight Reset: ~${remainingText} (${timeZone})`,
    `Open Daily Challenges: ${challengeUrl}`,
    '',
    unsubscribeUrl ? `Unsubscribe: ${unsubscribeUrl}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return { subject, html, text };
}

export function buildReleaseUpdateEmail({
  displayName = 'Operator',
  release = CURRENT_RELEASE,
  appUrl = getPublicAppUrl(),
  unsubscribeUrl = '',
  isTest = false,
} = {}) {
  const safeName = String(displayName || 'Operator').trim().slice(0, 80) || 'Operator';
  const version = String(release?.version || CURRENT_RELEASE.version).trim();
  const title = String(release?.title || `Version ${version} Release Update`).trim();
  const summary = String(release?.summary || '').trim();
  const highlights = Array.isArray(release?.highlights)
    ? release.highlights.filter((item) => typeof item === 'string' && item.trim())
    : [];
  const actionRoute = String(release?.actionRoute || '/challenge/stats').trim();
  const normalizedRoute = actionRoute.startsWith('/') ? actionRoute : `/${actionRoute}`;
  const actionUrl = `${appUrl}/#${normalizedRoute}`;
  const actionLabel = String(release?.actionLabel || 'OPEN OPERATIONS DAILY →').trim();

  const baseSubject = `Operations Daily v${version}: ${title}`;
  const subject = isTest ? `[TEST] ${baseSubject}` : baseSubject;
  const statusHeadline = `VERSION ${version} IS LIVE`;

  const highlightsHtml = highlights.length
    ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#ecfdf5;border:1.5px solid #047857;border-radius:6px;margin-bottom:18px;">
                <tr>
                  <td style="padding:14px 16px;font-size:13px;color:#065f46;">
                    <div style="font-weight:bold;letter-spacing:1px;margin-bottom:8px;">WHAT&apos;S INCLUDED IN v${escapeHtml(version)}:</div>
                    <ul style="margin:0;padding-left:18px;line-height:1.55;">
                      ${highlights.map((item) => `<li style="margin-bottom:6px;">${escapeHtml(item)}</li>`).join('\n                      ')}
                    </ul>
                  </td>
                </tr>
              </table>`
    : '';

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#07140b;font-family:'Courier New',Courier,monospace;color:#0f172a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#07140b;padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border:2px solid #064e3b;border-radius:10px;overflow:hidden;">
          <tr>
            <td style="background-color:#0d2818;padding:16px 22px;border-bottom:2px solid #4ade80;">
              <div style="font-size:12px;letter-spacing:2px;color:#86efac;font-weight:bold;">
                OPERATIONS DAILY · RELEASE UPDATE${isTest ? ' [TEST]' : ''}
              </div>
              <div style="margin-top:4px;font-size:18px;letter-spacing:1.5px;color:#4ade80;font-weight:bold;">
                ${escapeHtml(statusHeadline)}
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:22px;color:#022c22;font-size:14px;line-height:1.6;">
              <p style="margin:0 0 12px;">Hello <strong>${escapeHtml(safeName)}</strong>,</p>
              <p style="margin:0 0 16px;">${escapeHtml(summary)}</p>

              ${highlightsHtml}

              <div style="text-align:center;margin:20px 0 8px;">
                <a href="${escapeHtml(actionUrl)}" style="display:inline-block;padding:12px 24px;background-color:#0d2818;color:#4ade80;border:2px solid #4ade80;border-radius:999px;text-decoration:none;font-weight:bold;font-size:13px;letter-spacing:1.5px;">
                  ${escapeHtml(actionLabel)}
                </a>
              </div>
            </td>
          </tr>
          <tr>
            <td style="background-color:#f2f6f3;padding:14px 22px;border-top:1px solid #d1fae5;font-size:11px;color:#1b5e47;line-height:1.5;">
              <div>Sent because Site &amp; Release Update Emails are enabled on your Operations Daily account.</div>
              ${
                unsubscribeUrl
                  ? `<div style="margin-top:6px;"><a href="${escapeHtml(unsubscribeUrl)}" style="color:#064e3b;font-weight:bold;">Unsubscribe from release update emails</a> (Daily Reset Reminders are unaffected)</div>`
                  : ''
              }
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    `OPERATIONS DAILY${isTest ? ' [TEST]' : ''} — ${statusHeadline}`,
    title,
    '',
    `Hello ${safeName},`,
    '',
    summary,
    '',
    highlights.length ? `What's included in v${version}:` : '',
    ...highlights.map((item) => `- ${item}`),
    '',
    `Open Operations Daily: ${actionUrl}`,
    '',
    unsubscribeUrl
      ? `Unsubscribe from release update emails (Daily Reset Reminders are unaffected): ${unsubscribeUrl}`
      : '',
  ]
    .filter((line) => line !== undefined && line !== null)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return { subject, html, text };
}

export async function sendReminderMail({ to, subject, html, text }) {
  const user = (process.env.GMAIL_USER || '').trim();
  const pass = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');
  if (!user || !pass) {
    throw new Error('GMAIL_USER and GMAIL_APP_PASSWORD environment variables must be configured.');
  }

  const { default: nodemailer } = await import('nodemailer');
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user, pass },
  });

  return transporter.sendMail({
    from: `"Operations Daily" <${user}>`,
    to,
    subject,
    html,
    text,
  });
}
