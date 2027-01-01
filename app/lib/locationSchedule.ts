import redis from './redis';
import { categoryLabels, wasteCategories } from '../../utils/wasteCategories';
import { normalizeLocation } from '../../utils/normalizeLocation';
import { toStoredLocation } from '../../utils/locationAliases';
import { cleanupExpiredSchedule } from './scheduleCleanup';

export type LocationSchedule = {
  postalCode: string;
  categories: Array<{
    category: string;
    label: string;
    dates: string[];
  }>;
};

/** Pobiera wyłącznie harmonogramy zapisane dla wskazanej lokalizacji. */
export async function getLocationSchedules(location: string): Promise<LocationSchedule[]> {
  const normalizedLocation = normalizeLocation(toStoredLocation(location));
  const keys = await redis.keys(`schedule:${normalizedLocation}:*:*`);
  const postalCodes = new Set<string>();

  for (const key of keys) {
    const [, storedLocation, postalCode] = key.split(':');
    if (storedLocation === normalizedLocation && /^\d{2}-\d{3}$/.test(postalCode)) {
      postalCodes.add(postalCode);
    }
  }

  const schedules: LocationSchedule[] = [];
  for (const postalCode of Array.from(postalCodes).sort()) {
    const categories = [];
    for (const category of wasteCategories) {
      const dates = await cleanupExpiredSchedule(`schedule:${normalizedLocation}:${postalCode}:${category}`);
      if (dates.length > 0) {
        categories.push({
          category,
          label: categoryLabels[category] ?? category,
          dates: dates.sort(),
        });
      }
    }
    if (categories.length > 0) schedules.push({ postalCode, categories });
  }

  return schedules;
}