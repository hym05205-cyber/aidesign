import { NextResponse } from 'next/server';

export async function POST() {
  const response = NextResponse.json({ success: true });

  // Clear Supabase auth cookies
  response.cookies.set('sb-access-token', '', { path: '/', maxAge: 0 });
  response.cookies.set('sb-refresh-token', '', { path: '/', maxAge: 0 });
  response.cookies.set('supabase-auth-token', '', { path: '/', maxAge: 0 });
  response.cookies.set('anon_user_id', '', { path: '/', maxAge: 0 });

  return response;
}
