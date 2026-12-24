import { createClient } from '@supabase/supabase-js';

function getSupabaseUrl() {
  return (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
}

function getServiceRoleKey() {
  return (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
}

export function isSupabaseAdminConfigured() {
  return Boolean(getSupabaseUrl() && getServiceRoleKey());
}

let cachedAdmin = null;

export function getSupabaseAdmin() {
  const url = getSupabaseUrl();
  const serviceRoleKey = getServiceRoleKey();
  if (!url || !serviceRoleKey) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY environment variables are required.');
  }
  if (!cachedAdmin) {
    cachedAdmin = createClient(url, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return cachedAdmin;
}

/**
 * Verifies a Supabase Auth JWT from the Authorization: Bearer header
 * and ensures the user has a confirmed email address.
 */
export async function verifySupabaseBearerToken(request) {
  const authHeader = request.headers.get('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return { ok: false, status: 401, error: 'MISSING AUTHORIZATION TOKEN.' };
  }

  const supabaseAdmin = getSupabaseAdmin();
  const { data, error } = await supabaseAdmin.auth.getUser(match[1].trim());
  if (error || !data?.user) {
    return { ok: false, status: 401, error: 'INVALID OR EXPIRED AUTHENTICATION TOKEN.' };
  }

  const user = data.user;
  const email = String(user.email || '').trim().slice(0, 254);
  if (!user.id || !email || !user.email_confirmed_at) {
    return { ok: false, status: 403, error: 'VERIFIED GOOGLE ACCOUNT EMAIL IS REQUIRED.' };
  }

  const meta = user.user_metadata || {};
  const displayName =
    String(meta.full_name || meta.name || email.split('@')[0] || 'Operator')
      .trim()
      .slice(0, 120) || 'Operator';
  const photoURL = String(meta.avatar_url || meta.picture || '').trim().slice(0, 500);

  return {
    ok: true,
    user: {
      uid: user.id,
      email,
      displayName,
      photoURL,
    },
  };
}
