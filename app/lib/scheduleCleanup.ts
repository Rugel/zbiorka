import redis from './redis';
import { isValidIsoDate, todayInWarsaw } from '../../utils/dates';

/**
 * Usuwa z harmonogramu daty wcześniejsze niż wskazana data.
 * Redis nie obsługuje TTL dla pojedynczych elementów SET, dlatego
 * przeterminowane terminy są usuwane podczas pracy aplikacji.
 */
export async function cleanupExpiredSchedule(scheduleKey: string, today = todayInWarsaw()): Promise<string[]> {
  const dates = await redis.smembers(scheduleKey);
  const expiredDates = dates.filter((date) => isValidIsoDate(date) && date < today);

  if (expiredDates.length > 0) {
    await redis.srem(scheduleKey, ...expiredDates);
  }

  const remainingDates = dates.filter((date) => !expiredDates.includes(date));
  if (remainingDates.length === 0) {
    await redis.del(scheduleKey);
    return [];
  }

  return remainingDates;
}

/** Czyści wszystkie klucze harmonogramów i zwraca liczbę usuniętych terminów. */
export async function cleanupExpiredSchedules(today = todayInWarsaw()): Promise<number> {
  const scheduleKeys = await redis.keys('schedule:*');
  let removedDates = 0;

  for (const scheduleKey of scheduleKeys) {
    const dates = await redis.smembers(scheduleKey);
    const expiredDates = dates.filter((date) => isValidIsoDate(date) && date < today);

    if (expiredDates.length > 0) {
      await redis.srem(scheduleKey, ...expiredDates);
      removedDates += expiredDates.length;
    }

    if (dates.length === expiredDates.length) {
      await redis.del(scheduleKey);
    }
  }

  return removedDates;
}