import { describe, expect, it } from 'vitest';
import {
  getActiveMoonEvents,
  getMoonEventCountdown,
  getNamedFullMoonLabels,
  getUpcomingMoonEvents,
} from './moonEvents';

describe('named Full Moon rules', () => {
  it('classifies a Full Moon closer than 360,000 km as a Supermoon', () => {
    expect(getNamedFullMoonLabels(359999, 1, false)).toContain('Supermoon');
    expect(getNamedFullMoonLabels(360000, 1, false)).not.toContain('Supermoon');
  });

  it('classifies a Full Moon farther than 405,000 km as a Micromoon', () => {
    expect(getNamedFullMoonLabels(405001, 1, false)).toContain('Micromoon');
    expect(getNamedFullMoonLabels(405000, 1, false)).not.toContain('Micromoon');
  });

  it('classifies the second Full Moon in a calendar month as a Blue Moon', () => {
    expect(getNamedFullMoonLabels(384400, 2, false)).toContain('Blue Moon');
    expect(getNamedFullMoonLabels(384400, 1, false)).not.toContain('Blue Moon');
  });

  it('labels the Full Moon nearest the September equinox as a Harvest Moon', () => {
    expect(getNamedFullMoonLabels(384400, 1, true)).toContain('Harvest Moon');
    expect(getNamedFullMoonLabels(384400, 1, false)).not.toContain('Harvest Moon');
  });
});

describe('upcoming Moon events', () => {
  it('keeps the indicator active throughout the UTC event day, including after its peak', () => {
    for (const time of ['2025-03-14T00:00:00Z', '2025-03-14T23:59:59Z']) {
      expect(getActiveMoonEvents(new Date(time)).some((event) =>
        event.name === 'Total Lunar Eclipse' && event.badge === 'Blood Moon'
      )).toBe(true);
    }
  });

  it('does not mark an upcoming or finished event as active on an ordinary day', () => {
    expect(getActiveMoonEvents(new Date('2025-03-13T23:59:59Z'))).toEqual([]);
    expect(getActiveMoonEvents(new Date('2025-03-15T00:00:00Z'))).toEqual([]);
  });

  it('labels a total lunar eclipse as a Blood Moon', () => {
    const events = getUpcomingMoonEvents(new Date('2025-01-01T00:00:00Z'), 20);
    const totalLunarEclipse = events.find((event) => event.name === 'Total Lunar Eclipse');

    expect(totalLunarEclipse?.date.toISOString().slice(0, 10)).toBe('2025-03-14');
    expect(totalLunarEclipse?.badge).toBe('Blood Moon');
  });

  it('finds the calendar Blue Moon and Harvest Moon in chronological event data', () => {
    const events = getUpcomingMoonEvents(new Date('2025-01-01T00:00:00Z'), 30);

    expect(events.some((event) =>
      event.name.includes('Harvest Moon') && event.date.toISOString().startsWith('2025-10-07')
    )).toBe(true);
    expect(events.some((event) =>
      event.name.includes('Blue Moon') && event.date.toISOString().startsWith('2026-05-31')
    )).toBe(true);
  });

  it('returns events in chronological order and limits the list length', () => {
    const now = new Date('2026-12-17T10:37:00Z');
    const events = getUpcomingMoonEvents(now);

    expect(events).toHaveLength(6);
    expect(events.every((event) => event.date > now)).toBe(true);
    expect(events).toEqual([...events].sort((a, b) => a.date.getTime() - b.date.getTime()));
  });

  it('uses a simple today or day countdown for the nearest event', () => {
    const now = new Date('2027-02-06T10:00:00Z');
    const events = getUpcomingMoonEvents(new Date('2026-12-17T10:37:00Z'), 20);
    const solarEclipse = events.find((event) => event.name === 'Annular Solar Eclipse');

    expect(solarEclipse).toBeDefined();
    expect(getMoonEventCountdown(solarEclipse!, now)).toBe('Today');
  });
});
