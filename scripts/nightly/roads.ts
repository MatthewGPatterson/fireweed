/**
 * Road closures near each trailhead, from DriveBC's Open511 API (https://api.open511.gov.bc.ca, Open Government
 * Licence – BC). The job runs once a night, so only closures likely to last the day count: a road fully closed now,
 * through at least the next 12 hours, and for an incident, closed for 12 hours already. Each notice links to DriveBC
 * for the road as it is when someone reads it.
 */
import type { ConditionsNotice } from '../../src/lib/types.ts';

/** An event as /events returns it. */
export interface RoadEvent {
  id: string;
  event_type?: string;
  severity?: string;
  description?: string;
  created?: string;
  roads?: { name?: string; from?: string; to?: string; state?: string }[];
  geography?: { type: 'Point'; coordinates: [number, number] } | { type: 'LineString'; coordinates: [number, number][] } | null;
  schedule?: { intervals?: string[] } | null;
}

/** How near a closure must be to a trailhead to matter, along the highway or the road up to it. */
export const ROAD_KM = 30;
const HOUR = 3600 * 1000;

/** Kilometres from a point to a line or point, flat-earth near the trailhead (plenty for 30 km). */
export function kmTo(at: { lat: number; lon: number }, g: NonNullable<RoadEvent['geography']>): number {
  const kx = 111.32 * Math.cos((at.lat * Math.PI) / 180);
  const ky = 110.57;
  const xy = ([lon, lat]: [number, number]) => [(lon - at.lon) * kx, (lat - at.lat) * ky] as const;
  const pts = g.type === 'Point' ? [xy(g.coordinates)] : g.coordinates.map(xy);
  let best = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[i]!;
    const [bx, by] = pts[Math.min(i + 1, pts.length - 1)]!;
    const dx = bx - ax;
    const dy = by - ay;
    const len = dx * dx + dy * dy;
    const t = len ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len)) : 0;
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return best;
}

/** Whether a closure holds from `now` for at least the next 12 hours, by its schedule ("start/end", end optional). */
function lastsTheDay(e: RoadEvent, now: number): boolean {
  const intervals = e.schedule?.intervals ?? [];
  if (!intervals.length) return true;
  return intervals.some((iv) => {
    const [from, to] = iv.split('/');
    const start = from ? Date.parse(from) : -Infinity;
    const end = to ? Date.parse(to) : Infinity;
    return start <= now && end >= now + 12 * HOUR;
  });
}

/** The sentence that says what happened: not the road-and-direction opener, the next update or the event number. */
export function closureReason(description: string | undefined): string {
  // A sentence ends at a full stop before a capital or a bracket, so "23.6 km" stays whole.
  const sentences = (description ?? '').replace(/\s+/g, ' ').split(/(?<=\.)\s+(?=[A-Z(])/);
  const reason = sentences
    .map((s) => s.trim())
    .find((s) => s && !/direction|^next update|^last updated|^\(/i.test(s) && /closed|closure/i.test(s));
  return reason ?? 'The road is closed.';
}

/** The closures that reach a trailhead, nearest first, as notices (two at most). */
export function roadNotices(events: RoadEvent[], trailhead: { lat: number; lon: number }, now: number): ConditionsNotice[] {
  return events
    .filter((e) => e.geography && (e.roads ?? []).some((r) => r.state === 'CLOSED'))
    .filter((e) => lastsTheDay(e, now))
    .filter((e) => e.event_type !== 'INCIDENT' || (e.created != null && Date.parse(e.created) <= now - 12 * HOUR))
    .map((e) => ({ e, km: kmTo(trailhead, e.geography!) }))
    .filter((x) => x.km <= ROAD_KM)
    .sort((a, b) => a.km - b.km)
    .slice(0, 2)
    .map(({ e }) => {
      const road = e.roads!.find((r) => r.state === 'CLOSED')!;
      const name = road.name && road.name !== 'Other Roads' ? road.name : (road.from ?? 'A road nearby');
      return { kind: 'road', title: `${name} closed`, text: closureReason(e.description), source: 'DriveBC', url: 'https://www.drivebc.ca/', urgent: true };
    });
}
