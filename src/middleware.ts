import { type NextRequest, NextResponse } from 'next/server';

// Signed-out visitors are sent to the login page before these areas render.
// This only checks that a session cookie exists; every page and action still
// verifies the session and the role on the server.
const PROTECTED = ['/keranjang', '/checkout', '/pesanan', '/akun', '/admin', '/petani'];

export function middleware(request: NextRequest): NextResponse {
  const { pathname, search } = request.nextUrl;
  if (PROTECTED.some((p) => pathname === p || pathname.startsWith(`${p}/`)) && !request.cookies.has('kop_session')) {
    const url = request.nextUrl.clone();
    url.pathname = '/masuk';
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/keranjang/:path*', '/checkout/:path*', '/pesanan/:path*', '/akun/:path*', '/admin/:path*', '/petani/:path*'],
};
