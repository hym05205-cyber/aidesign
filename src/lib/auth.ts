import { createServerClient } from '@supabase/ssr';
import { NextRequest } from 'next/server';

/**
 * Get user ID from request - uses Supabase Auth if available, falls back to anonymous cookie
 */
export async function getUserIdFromRequest(request: NextRequest): Promise<string> {
  // 1. Check x-user-id header (set by middleware)
  const headerUserId = request.headers.get('x-user-id');
  if (headerUserId) return headerUserId;

  // 2. Try Supabase Auth session
  const supabaseUrl = process.env.COZE_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const supabaseKey = process.env.COZE_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

  if (supabaseUrl && supabaseKey) {
    try {
      const supabase = createServerClient(supabaseUrl, supabaseKey, {
        cookies: {
          getAll() { return request.cookies.getAll(); },
          setAll() {},
        },
      });
      const { data: { user } } = await supabase.auth.getUser();
      if (user) return user.id;
    } catch {
      // Supabase not available, fall through
    }
  }

  // 3. Fall back to anonymous cookie
  const anonId = request.cookies.get('anon_user_id')?.value;
  if (anonId) return anonId;

  // 4. Generate new anonymous ID
  return `anon_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Get user email from request
 */
export function getUserEmailFromRequest(request: NextRequest): string | null {
  return request.headers.get('x-user-email') || null;
}

/**
 * Check if user is admin
 */
export async function isAdmin(userId: string): Promise<boolean> {
  try {
    const { getSupabaseClient } = await import('@/storage/database/supabase-client');
    const adminClient = getSupabaseClient();
    const { data } = await adminClient.from('admin_users').select('user_id').eq('user_id', userId).single();
    return !!data;
  } catch {
    return false;
  }
}
