import { NextRequest, NextResponse } from 'next/server';

const SESSION_COOKIE_NAME = 'flowforage_session';

const PUBLIC_ROUTES = ['/login', '/signup', '/auth/callback'];

const PROTECTED_PREFIXES = [
  '/dashboard',
  '/workflows',
  '/integrations',
  '/connections',
  '/executions',
  '/onboarding',
];

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // Skip Next.js internals and static files
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname === '/favicon.ico' ||
    pathname.includes('.')
  ) {
    return NextResponse.next();
  }

  const sessionUserId = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
  const isPublicAuthRoute = PUBLIC_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );

  // 1. Block unauthenticated access to any protected route
  if (isProtected && !sessionUserId) {
    const loginUrl = new URL('/login', request.url);
    const target = `${pathname}${search}`;
    if (target && target !== '/dashboard') {
      loginUrl.searchParams.set('redirect', target);
    }
    return NextResponse.redirect(loginUrl);
  }

  // 2. Redirect already-authenticated users away from /login or /signup
  if (isPublicAuthRoute && pathname !== '/auth/callback' && sessionUserId) {
    const isOnboarded =
      request.cookies.get(`flowforage_onboarded_${sessionUserId}`)?.value === 'true';
    const dest = isOnboarded ? '/dashboard' : '/onboarding';
    return NextResponse.redirect(new URL(dest, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
