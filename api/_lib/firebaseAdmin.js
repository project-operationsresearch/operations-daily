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

async function getOrInitAdminApp() {
  const { getApps, initializeApp, cert } = await import('firebase-admin/app');
  if (getApps().length > 0) {
    return getApps()[0];
  }
  const serviceAccount = parseServiceAccountFromEnv();
  return initializeApp({
    credential: cert(serviceAccount),
  });
}

export async function getAdminDb() {
  const app = await getOrInitAdminApp();
  const { getFirestore, FieldValue, Timestamp } = await import('firebase-admin/firestore');
  return {
    db: getFirestore(app),
    FieldValue,
    Timestamp,
  };
}

export async function getAdminAuth() {
  const app = await getOrInitAdminApp();
  const { getAuth } = await import('firebase-admin/auth');
  return getAuth(app);
}
