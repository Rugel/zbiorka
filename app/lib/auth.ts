import crypto from 'crypto';

/** Porównanie w stałym czasie (hashujemy, by długości były równe). */
export function safeEqual(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

/**
 * Autoryzacja Bearer (Vercel Cron wysyła `Authorization: Bearer $CRON_SECRET`).
 * Gdy sekret nie jest ustawiony, odmawiamy dostępu (fail closed).
 */
export function isBearerAuthorized(request: Request, secret: string | undefined): boolean {
  if (!secret) return false;
  const header = request.headers.get('authorization') ?? '';
  if (!header.startsWith('Bearer ')) return false;
  return safeEqual(header.slice(7), secret);
}

/** Autoryzacja administratora przez nagłówek `x-admin-token`. */
export function isAdminAuthorized(request: Request, secret: string | undefined): boolean {
  if (!secret) return false;
  const token = request.headers.get('x-admin-token') ?? '';
  if (!token) return false;
  return safeEqual(token, secret);
}
