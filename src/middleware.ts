import { NextRequest, NextResponse } from 'next/server';

const PUBLIC_PATHS = ['/login', '/api/auth'];
const STATIC_PATHS = ['/_next', '/uploads', '/favicon'];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Allow public paths (login, auth callbacks)
  if (PUBLIC_PATHS.some(p => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  // Allow static assets
  if (STATIC_PATHS.some(p => pathname.startsWith(p)) || pathname.includes('.')) {
    return NextResponse.next();
  }

  // Allow API routes that don't need auth
  if (pathname.startsWith('/api/placeholder')) {
    return NextResponse.next();
  }
  // Auto-design APIs are called from authenticated pages via fetch()
  if (pathname.includes('/auto-design/')) {
    return NextResponse.next();
  }

  // Check for access token cookie - if present, allow through
  // Token verification happens in server-side API routes via auth.ts
  const accessToken = request.cookies.get('sb-access-token')?.value;

  if (accessToken) {
    // Cookie exists - pass user ID header from cookie for API routes
    const requestHeaders = new Headers(request.headers);
    // Don't try to verify JWT in Edge Runtime (unreliable env vars + network)
    // Let server-side routes handle actual auth verification
    return NextResponse.next({
      request: { headers: requestHeaders },
    });
  }

  // Not authenticated, redirect to login
  const loginUrl = new URL('/login', request.url);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|uploads).*)',
  ],
};
