import type { NextRequest } from 'next/server';
import { handlers } from '../../../../lib/auth';
import { privateWorkspaceEnabled } from '../../../../lib/workspace-config';

export function GET(request: NextRequest) {
  return privateWorkspaceEnabled()
    ? handlers.GET(request)
    : new Response(null, { status: 404 });
}

export function POST(request: NextRequest) {
  return privateWorkspaceEnabled()
    ? handlers.POST(request)
    : new Response(null, { status: 404 });
}
