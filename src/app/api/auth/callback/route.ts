import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = searchParams.get('next') ?? '/';

  if (code) {
    const supabase = createServerClient(
      process.env.COZE_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '',
      process.env.COZE_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
      {
        cookies: {
          getAll() { return request.cookies.getAll(); },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value }) =>
              request.cookies.set(name, value)
            );
          },
        },
      }
    );

    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const response = NextResponse.redirect(`${origin}${next}`);
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        response.cookies.set('sb-access-token', session.access_token, {
          path: '/',
          httpOnly: true,
          sameSite: 'lax',
        });
        response.cookies.set('sb-refresh-token', session.refresh_token, {
          path: '/',
          httpOnly: true,
          sameSite: 'lax',
        });
      }
      return response;
    }
  }

  return NextResponse.redirect(`${origin}/login`);
}
