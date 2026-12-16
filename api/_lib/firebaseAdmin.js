import { getApps, initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, FieldValue, Timestamp } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';

function parseServiceAccountFromEnv() {
  const raw = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
  if (!raw) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON environment variable is not configured.');
  }

  let jsonText = raw;
  if (!raw.startsWith('{')) {
    jsonText = Buffer.from(raw, 'base64').toString('utf8').trim();
  }

  const parsed = JSON.parse(jsonText);
  if (typeof parsed.private_key === 'string') {
    parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
  }
  return parsed;
}

function getOrInitAdminApp() {
  if (getApps().length > 0) {
    return getApps()[0];
  }
  const serviceAccount = parseServiceAccountFromEnv();
  return initializeApp({
    credential: cert(serviceAccount),
  });
}

export function getAdminDb() {
  return getFirestore(getOrInitAdminApp());
}

export function getAdminAuth() {
  return getAuth(getOrInitAdminApp());
}

export { FieldValue, Timestamp };
