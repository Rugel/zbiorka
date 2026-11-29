import redis from './redis';

export function getClientIp(request: Request): string {
  const fwd = request.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return request.headers.get('x-real-ip') ?? 'unknown';
}

/**
 * Prosty rate limit (stałe okno) oparty o INCR + EXPIRE w Redisie.
 * Zwraca true, gdy żądanie mieści się w limicie.
 * Przy awarii Redisa przepuszcza ruch (fail open), żeby nie wyłączyć całej strony.
 */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  try {
    const redisKey = `ratelimit:${key}`;
    const count = await redis.incr(redisKey);
    if (count === 1) {
      await redis.expire(redisKey, windowSeconds);
    }
    return count <= limit;
  } catch (error) {
    console.error('Błąd rate limitu:', error);
    return true;
  }
}
