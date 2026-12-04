/**
 * Where the nightly job's data comes from: iNaturalist's public API (sightings, flowering tags), Open-Meteo (the
 * 5-day forecast), the BC Parks API (advisories, campfire bans) and DriveBC's Open511 API (road closures). Requests
 * go one at a time, about one a second, well within iNaturalist's guidance.
 */
import type { Obs } from './aggregate.ts';
import type { BcpAdvisory, BcpArea } from './parks.ts';
import type { RoadEvent } from './roads.ts';

const INAT = 'https://api.inaturalist.org/v1';
const AGENT = 'Fireweed nightly job (https://github.com/MatthewGPatterson/fireweed)';
// NIGHTLY_GAP_MS only shortens the gap for a test run against a stand-in network.
const GAP_MS = Number(process.env.NIGHTLY_GAP_MS ?? 1100);

let last = 0;
async function politeFetch(url: string): Promise<unknown> {
  const wait = last + GAP_MS - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  for (let attempt = 1; ; attempt++) {
    last = Date.now();
    const res = await fetch(url, { headers: { 'User-Agent': AGENT, Accept: 'application/json' } });
    if (res.ok) return res.json();
    // Too many requests or a server hiccup: back off and try again, three times at most.
    if ((res.status === 429 || res.status >= 500) && attempt < 3) {
      await new Promise((r) => setTimeout(r, 5000 * attempt));
      continue;
    }
    throw new Error(`${res.status} ${res.statusText} for ${url}`);
  }
}

interface InatObservation {
  id: number;
  user?: { login?: string };
  observed_on?: string | null;
  time_observed_at?: string | null;
  quality_grade?: string;
  uri?: string;
  taxon?: { name?: string; preferred_common_name?: string } | null;
  photos?: { url?: string; license_code?: string | null; attribution?: string }[];
}

function toObs(o: InatObservation): Obs | null {
  if (!o.observed_on || !o.user?.login) return null;
  const p = o.photos?.[0];
  return {
    id: o.id,
    user: o.user.login,
    observedOn: o.observed_on,
    observedAt: o.time_observed_at ?? null,
    grade: o.quality_grade ?? 'needs_id',
    url: o.uri ?? `https://www.inaturalist.org/observations/${o.id}`,
    taxonName: o.taxon?.name ?? null,
    commonName: o.taxon?.preferred_common_name ?? null,
    photo: p?.url ? { url: p.url, licence: p.license_code ?? null, attribution: p.attribution ?? '' } : null,
  };
}

export interface Circle {
  lat: number;
  lon: number;
  radiusKm: number;
}

/**
 * Plant observations in a circle between two days, research grade and needs ID (casual records left out).
 * `extra` adds filters, such as the Flowers annotation (term_id=12, term_value_id=13) or taxon ids.
 */
export async function observations(c: Circle, d1: string, d2: string, extra: Record<string, string> = {}, max = 2000): Promise<Obs[]> {
  const out: Obs[] = [];
  let idAbove = 0;
  for (;;) {
    const q = new URLSearchParams({
      lat: String(c.lat),
      lng: String(c.lon),
      radius: String(c.radiusKm),
      iconic_taxa: 'Plantae',
      quality_grade: 'research,needs_id',
      d1,
      d2,
      per_page: '200',
      order: 'asc',
      order_by: 'id',
      id_above: String(idAbove),
      ...extra,
    });
    const page = (await politeFetch(`${INAT}/observations?${q}`)) as { results: InatObservation[] };
    for (const r of page.results) {
      const o = toObs(r);
      if (o) out.push(o);
    }
    if (page.results.length < 200 || out.length >= max) return out;
    idAbove = page.results[page.results.length - 1]!.id;
  }
}

/** How many plant species were seen in the circle between two days. */
export async function speciesCount(c: Circle, d1: string, d2: string): Promise<number> {
  const q = new URLSearchParams({ lat: String(c.lat), lng: String(c.lon), radius: String(c.radiusKm), iconic_taxa: 'Plantae', quality_grade: 'research,needs_id', d1, d2, per_page: '1' });
  const res = (await politeFetch(`${INAT}/observations/species_counts?${q}`)) as { total_results?: number };
  return res.total_results ?? 0;
}

/** iNaturalist's taxon id for a scientific name, at species rank. */
export async function taxonId(latin: string): Promise<number | null> {
  const q = new URLSearchParams({ q: latin, rank: 'species', is_active: 'true', per_page: '5' });
  const res = (await politeFetch(`${INAT}/taxa?${q}`)) as { results: { id: number; name: string }[] };
  return res.results.find((t) => t.name.toLowerCase() === latin.toLowerCase())?.id ?? res.results[0]?.id ?? null;
}

export interface DailyForecast {
  time: string[];
  temperature_2m_max: (number | null)[];
  weather_code: (number | null)[];
  sunrise?: string[];
}

/** Five days of weather for many places in one request. */
export async function forecasts(points: { lat: number; lon: number }[], startDate: string, endDate: string): Promise<DailyForecast[]> {
  const q = new URLSearchParams({
    latitude: points.map((p) => p.lat.toFixed(4)).join(','),
    longitude: points.map((p) => p.lon.toFixed(4)).join(','),
    daily: 'temperature_2m_max,weather_code,sunrise',
    timezone: 'America/Vancouver',
    start_date: startDate,
    end_date: endDate,
  });
  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`, { headers: { 'User-Agent': AGENT } });
  if (!res.ok) throw new Error(`${res.status} from Open-Meteo`);
  const json = (await res.json()) as { daily: DailyForecast } | { daily: DailyForecast }[];
  return (Array.isArray(json) ? json : [json]).map((j) => j.daily);
}

/** iNaturalist's place for British Columbia. */
export const BC_PLACE = 7085;

/** Plant sightings tagged as flowering across BC, by month, keyed by the month's first day: { '2025-12-01': 10 }. */
export async function bcFloweringByMonth(d1: string, d2: string): Promise<Record<string, number>> {
  const q = new URLSearchParams({
    place_id: String(BC_PLACE),
    iconic_taxa: 'Plantae',
    quality_grade: 'research,needs_id',
    term_id: '12',
    term_value_id: '13',
    date_field: 'observed',
    interval: 'month',
    d1,
    d2,
  });
  const res = (await politeFetch(`${INAT}/observations/histogram?${q}`)) as { results?: { month?: Record<string, number> } };
  return res.results?.month ?? {};
}

const BC_PARKS_API = 'https://bcparks.api.gov.bc.ca/api';

/** One park's published advisories, the way bcparks.ca loads them for a park page. */
export async function parkAdvisories(orcs: number): Promise<BcpAdvisory[]> {
  const res = (await politeFetch(`${BC_PARKS_API}/public-advisories/items?filters[protectedAreas][orcs][$eq]=${orcs}&pagination[limit]=100`)) as { data?: BcpAdvisory[] };
  return res.data ?? [];
}

/** Whether each park has a campfire ban in force. */
export async function parkAreas(orcs: number[]): Promise<BcpArea[]> {
  const which = orcs.map((o, i) => `filters[orcs][$in][${i}]=${o}`).join('&');
  const res = (await politeFetch(`${BC_PARKS_API}/protected-areas?${which}&fields[0]=orcs&fields[1]=hasCampfireBan&pagination[pageSize]=100`)) as { data?: BcpArea[] };
  return res.data ?? [];
}

/** Every active DriveBC road event, 500 a page (a page or two). */
export async function roadEvents(): Promise<RoadEvent[]> {
  const out: RoadEvent[] = [];
  let url: string | null = 'https://api.open511.gov.bc.ca/events?status=ACTIVE&limit=500';
  for (let page = 0; url && page < 4; page++) {
    const res = (await politeFetch(url)) as { events?: RoadEvent[]; pagination?: { next_url?: string | null } };
    out.push(...(res.events ?? []));
    url = res.pagination?.next_url ?? null;
  }
  return out;
}
