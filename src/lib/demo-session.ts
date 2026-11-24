import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

export const DEMO_COOKIE = 'nexus-demo';
export const DEMO_TTL_SECONDS = 7 * 24 * 60 * 60;
export type DemoSession = { id: string; expires: number };

function signature(value: string) {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32)
    throw new Error('AUTH_SECRET must contain at least 32 characters.');
  return createHmac('sha256', secret)
    .update('nexus-demo:' + value)
    .digest();
}

export function createDemoSession(now = Date.now()) {
  const body = randomUUID() + '.' + (Math.floor(now / 1000) + DEMO_TTL_SECONDS);
  return body + '.' + signature(body).toString('base64url');
}

export function readDemoSession(
  value: string | undefined,
  now = Date.now(),
): DemoSession | null {
  const parsed = value?.match(
    /^([a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12})\.([0-9]{10})\.([A-Za-z0-9_-]{43})$/,
  );
  if (!parsed) return null;
  const [, id, expiry, mac] = parsed;
  const expires = Number(expiry);
  if (expires <= Math.floor(now / 1000)) return null;
  const authenticated = timingSafeEqual(
    signature(id + '.' + expiry),
    Buffer.from(mac, 'base64url'),
  );
  return authenticated ? { id, expires } : null;
}
