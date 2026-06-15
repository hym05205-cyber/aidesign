import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseClient } from '@/storage/database/supabase-client';

// Internal: convert account name to email for Supabase Auth
// Users never see this - they only use account names
function accountToEmail(input: string): string {
  const trimmed = input.trim();
  if (!trimmed.includes('@')) {
    return `${trimmed}@mk.com`;
  }
  return trimmed;
}

// Extract display account name from email
function emailToAccount(email: string): string {
  return email.replace('@mk.com', '');
}

/**
 * POST /api/auth/login - Login with account + password
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as { account: string; password: string; action: 'login' | 'register' };
    const { account, password, action } = body;

    if (!account || !password) {
      return NextResponse.json({ error: '账号和密码不能为空' }, { status: 400 });
    }

    const email = accountToEmail(account);
    const client = getSupabaseClient();

    if (action === 'register') {
      if (password.length < 3) {
        return NextResponse.json({ error: '密码至少3位' }, { status: 400 });
      }

      const { data, error: authError } = await client.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });

      if (authError) {
        if (authError.message.includes('already registered') || authError.message.includes('already been registered')) {
          return NextResponse.json({ error: '该账号已注册，请直接登录' }, { status: 400 });
        }
        return NextResponse.json({ error: authError.message }, { status: 500 });
      }

      return NextResponse.json({
        success: true,
        message: '注册成功，请登录',
        user: { id: data.user.id, account },
      });
    }

    // Login action - use anon client for login (respects RLS)
    const { getSupabaseCredentials } = await import('@/storage/database/supabase-client');
    const { url, anonKey } = getSupabaseCredentials();

    const { createClient } = await import('@supabase/supabase-js');
    const authClient = createClient(url, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data, error: authError } = await authClient.auth.signInWithPassword({
      email,
      password,
    });

    if (authError) {
      if (authError.message.includes('Invalid login credentials')) {
        return NextResponse.json({ error: '账号或密码错误' }, { status: 401 });
      }
      return NextResponse.json({ error: authError.message }, { status: 401 });
    }

    // Extract account name from email (remove @mk.com)
    const displayAccount = emailToAccount(data.user.email || email);

    // Set auth cookies in response
    const response = NextResponse.json({
      success: true,
      user: { id: data.user.id, account: displayAccount },
      // Include tokens for client-side cookie setting (fallback if proxy strips Set-Cookie)
      tokens: {
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token,
        expiresIn: data.session.expires_in,
      },
    });

    // Set the Supabase auth tokens as cookies (server-side)
    if (data.session) {
      response.cookies.set('sb-access-token', data.session.access_token, {
        path: '/',
        maxAge: data.session.expires_in,
        httpOnly: false,
        sameSite: 'lax',
      });
      response.cookies.set('sb-refresh-token', data.session.refresh_token, {
        path: '/',
        maxAge: 60 * 60 * 24 * 365, // 1 year
        httpOnly: false,
        sameSite: 'lax',
      });
    }

    return response;
  } catch (err) {
    const message = err instanceof Error ? err.message : '服务器错误';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
