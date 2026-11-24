import { NextResponse, type NextRequest } from 'next/server';
import {
  createDemoSession,
  DEMO_COOKIE,
  DEMO_TTL_SECONDS,
  readDemoSession,
} from './lib/demo-session';
import { privateWorkspaceEnabled } from './lib/workspace-config';

export function proxy(request: NextRequest) {
  if (privateWorkspaceEnabled()) return NextResponse.next();

  const token = request.cookies.get(DEMO_COOKIE)?.value;
  if (readDemoSession(token)) return NextResponse.next();
  const session = createDemoSession();
  request.cookies.set(DEMO_COOKIE, session);
  const response = NextResponse.next({ request: { headers: request.headers } });
  response.cookies.set(DEMO_COOKIE, session, {
    httpOnly: true,
    sameSite: 'lax',
    secure: request.nextUrl.protocol === 'https:',
    path: '/',
    maxAge: DEMO_TTL_SECONDS,
  });
  return response;
}

export const config = {
  matcher: [
    '/((?!_next/|favicon.ico|icon.svg|robots.txt|sitemap.xml|opengraph-image).*)',
  ],
};
