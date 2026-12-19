import {
  EclipseKind,
  GeoMoon,
  KM_PER_AU,
  NextGlobalSolarEclipse,
  NextLunarEclipse,
  SearchGlobalSolarEclipse,
  SearchLunarEclipse,
  SearchMoonPhase,
} from 'astronomy-engine';

const DAY_MS = 24 * 60 * 60 * 1000;
const SUPERMOON_MAX_DISTANCE_KM = 360000;
const MICROMOON_MIN_DISTANCE_KM = 405000;

export type MoonEventKind = 'lunar-eclipse' | 'solar-eclipse' | 'named-full-moon';

export interface MoonEvent {
  id: string;
  name: string;
  date: Date;
  kind: MoonEventKind;
  badge?: string;
}

interface FullMoon {
  date: Date;
  distanceKm: number;
}

export const getNamedFullMoonLabels = (
  distanceKm: number,
  fullMoonNumberInMonth: number,
  isHarvestMoon: boolean,
): string[] => {
  const labels: string[] = [];

  if (distanceKm < SUPERMOON_MAX_DISTANCE_KM) labels.push('Supermoon');
  if (distanceKm > MICROMOON_MIN_DISTANCE_KM) labels.push('Micromoon');
  if (fullMoonNumberInMonth === 2) labels.push('Blue Moon');
  if (isHarvestMoon) labels.push('Harvest Moon');

  return labels;
};

const titleCase = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

const getFullMoons = (now: Date): FullMoon[] => {
  const fullMoons: FullMoon[] = [];
  let cursor = new Date(now.getTime() - 40 * DAY_MS);

  // Twenty lunations provide enough context for calendar Blue Moons and next year's Harvest Moon.
  for (let index = 0; index < 20; index += 1) {
    const fullMoon = SearchMoonPhase(180, cursor, 32);
    if (!fullMoon) break;

    fullMoons.push({
      date: fullMoon.date,
      distanceKm: GeoMoon(fullMoon.date).Length() * KM_PER_AU,
    });
    cursor = new Date(fullMoon.date.getTime() + DAY_MS);
  }

  return fullMoons;
};

const getNamedFullMoonEvents = (now: Date): MoonEvent[] => {
  const fullMoons = getFullMoons(now);
  const fullMoonNumbers = new Map<number, number>();
  const monthCounts = new Map<string, number>();
  const harvestMoonTimes = new Map<number, number>();

  fullMoons.forEach(({ date }) => {
    const monthKey = `${date.getUTCFullYear()}-${date.getUTCMonth()}`;
    const numberInMonth = (monthCounts.get(monthKey) || 0) + 1;
    monthCounts.set(monthKey, numberInMonth);
    fullMoonNumbers.set(date.getTime(), numberInMonth);

    const year = date.getUTCFullYear();
    const equinoxApproximation = Date.UTC(year, 8, 22, 12);
    const distanceFromEquinox = Math.abs(date.getTime() - equinoxApproximation);
    if (distanceFromEquinox > 45 * DAY_MS) return;

    const currentHarvestTime = harvestMoonTimes.get(year);
    if (
      currentHarvestTime === undefined ||
      distanceFromEquinox < Math.abs(currentHarvestTime - equinoxApproximation)
    ) {
      harvestMoonTimes.set(year, date.getTime());
    }
  });

  return fullMoons.flatMap(({ date, distanceKm }) => {
    const labels = getNamedFullMoonLabels(
      distanceKm,
      fullMoonNumbers.get(date.getTime()) || 1,
      harvestMoonTimes.get(date.getUTCFullYear()) === date.getTime(),
    );

    if (labels.length === 0) return [];

    return [{
      id: `named-full-moon-${date.getTime()}`,
      name: labels.join(' · '),
      date,
      kind: 'named-full-moon' as const,
    }];
  });
};

const getLunarEclipseEvents = (now: Date): MoonEvent[] => {
  const events: MoonEvent[] = [];
  let eclipse = SearchLunarEclipse(now);

  for (let index = 0; index < 8; index += 1) {
    const isBloodMoon = eclipse.kind === EclipseKind.Total;
    events.push({
      id: `lunar-eclipse-${eclipse.peak.date.getTime()}`,
      name: `${titleCase(eclipse.kind)} Lunar Eclipse`,
      date: eclipse.peak.date,
      kind: 'lunar-eclipse',
      badge: isBloodMoon ? 'Blood Moon' : undefined,
    });
    eclipse = NextLunarEclipse(eclipse.peak);
  }

  return events;
};

const getSolarEclipseEvents = (now: Date): MoonEvent[] => {
  const events: MoonEvent[] = [];
  let eclipse = SearchGlobalSolarEclipse(now);

  for (let index = 0; index < 8; index += 1) {
    events.push({
      id: `solar-eclipse-${eclipse.peak.date.getTime()}`,
      name: `${titleCase(eclipse.kind)} Solar Eclipse`,
      date: eclipse.peak.date,
      kind: 'solar-eclipse',
    });
    eclipse = NextGlobalSolarEclipse(eclipse.peak);
  }

  return events;
};

export const getUpcomingMoonEvents = (now: Date, limit = 6): MoonEvent[] => {
  return [
    ...getNamedFullMoonEvents(now),
    ...getLunarEclipseEvents(now),
    ...getSolarEclipseEvents(now),
  ]
    .filter((event) => event.date.getTime() > now.getTime())
    .sort((a, b) => a.date.getTime() - b.date.getTime())
    .slice(0, limit);
};

// Event dates throughout the app use UTC. Keep the indicator on after the peak
// until that event's calendar day ends, rather than relying on future-only events.
export const getActiveMoonEvents = (now: Date): MoonEvent[] => {
  const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const dayEnd = dayStart.getTime() + DAY_MS;
  return getUpcomingMoonEvents(new Date(dayStart.getTime() - 1), 20)
    .filter((event) => event.date.getTime() < dayEnd);
};

export const formatMoonEventDate = (date: Date): string => {
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
};

export const getMoonEventCountdown = (event: MoonEvent, now: Date): string => {
  if (event.date.toISOString().slice(0, 10) === now.toISOString().slice(0, 10)) {
    return 'Today';
  }

  const days = Math.max(1, Math.ceil((event.date.getTime() - now.getTime()) / DAY_MS));
  return `in ${days} ${days === 1 ? 'day' : 'days'}`;
};
