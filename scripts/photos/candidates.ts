/**
 * Photo candidates for the meadows without a photo, from two open sources, for a person to choose from:
 *   - iNaturalist: research-grade plant sightings inside the meadow's circle, tagged as flowering where possible,
 *     with photos under CC0, CC BY or CC BY-SA, most-faved first. Taken at the meadow itself.
 *   - Wikimedia Commons: photos found by the place's name under CC0, CC BY, CC BY-SA or public domain, at least
 *     1,600 px wide. Landscapes of the place, where Commons has them.
 * Writes out/<meadow>-<n>.jpg previews (500 to 640 px) and out/candidates.json with each one's source, licence,
 * credit and full-size address. Non-commercial licences are left out so the photos can go anywhere the app does.
 *
 *   node scripts/photos/candidates.ts [meadow ids...]
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

interface Candidate {
  file: string;
  source: 'inaturalist' | 'commons';
  title: string;
  licence: string;
  credit: string;
  link: string;
  full: string;
  width?: number;
  height?: number;
}

const AGENT = 'Fireweed photo search (https://github.com/MatthewGPatterson/fireweed)';
const OUT = 'out';
mkdirSync(OUT, { recursive: true });
const meadows = (JSON.parse(readFileSync('public/data/meadows.json', 'utf8')) as { meadows: { id: string; name: string; park: string; point: { lat: number; lon: number }; radiusKm: number; photo?: unknown }[] }).meadows;
const only = process.argv.slice(2);
const todo = meadows.filter((m) => (only.length ? only.includes(m.id) : !m.photo));

/** What to ask Commons for each meadow: the place by the names its photos carry. */
const COMMONS: Record<string, string[]> = {
  whistler: ['Whistler Mountain alpine', 'Musical Bumps Whistler'],
  blackcomb: ['Blackcomb Mountain alpine', 'Blackcomb wildflowers'],
  frosty: ['Frosty Mountain Manning Park', 'Manning Park alpine meadow'],
  brandywine: ['Brandywine Meadows', 'Callaghan Valley alpine'],
  elk: ['Elk Mountain Chilliwack', 'Mount Thurston Chilliwack'],
  silverstar: ['Silver Star Mountain Vernon', 'Silver Star Provincial Park'],
  arrowsmith: ['Mount Arrowsmith', 'Mount Arrowsmith Regional Park'],
  ohara: ["Lake O'Hara", "Lake O'Hara meadows"],
  berg: ['Berg Lake', 'Mount Robson Berg Lake'],
  zoa: ['Zoa Peak', 'Coquihalla Summit Recreation Area'],
  kokanee: ['Kokanee Glacier Provincial Park', 'Kokanee Lake'],
  assiniboine: ['Lake Magog', 'Mount Assiniboine Provincial Park'],
  hudson: ['Hudson Bay Mountain', 'Smithers Hudson Bay Mountain'],
  elfin: ['Elfin Lakes', 'Garibaldi Provincial Park Diamond Head'],
  floe: ['Floe Lake', 'Floe Lake Kootenay National Park'],
  oldglory: ['Old Glory Mountain', 'Rossland Range'],
  rogers: ['Balu Pass', 'Rogers Pass Glacier National Park'],
  gimli: ['Gimli Peak', 'Valhalla Provincial Park'],
  babine: ['Babine Mountains Provincial Park', 'Silver King Basin'],
};

let last = 0;
async function get(url: string, as: 'json' | 'bytes'): Promise<unknown> {
  const wait = last + 400 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  last = Date.now();
  const res = await fetch(url, { headers: { 'User-Agent': AGENT } });
  if (!res.ok) throw new Error(`${res.status} for ${url}`);
  return as === 'json' ? res.json() : Buffer.from(await res.arrayBuffer());
}

const strip = (html: string) => html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();

async function fromInat(m: (typeof todo)[number]): Promise<Omit<Candidate, 'file'>[]> {
  const out: Omit<Candidate, 'file'>[] = [];
  for (const flowering of [true, false]) {
    const q = new URLSearchParams({
      lat: String(m.point.lat),
      lng: String(m.point.lon),
      radius: String(m.radiusKm),
      quality_grade: 'research',
      iconic_taxa: 'Plantae',
      photos: 'true',
      photo_license: 'cc0,cc-by,cc-by-sa',
      order_by: 'votes',
      order: 'desc',
      per_page: '30',
      ...(flowering ? { term_id: '12', term_value_id: '13' } : {}),
    });
    const res = (await get(`https://api.inaturalist.org/v1/observations?${q}`, 'json')) as {
      results: { id: number; uri: string; taxon?: { preferred_common_name?: string; name?: string }; photos: { url: string; license_code: string | null; attribution: string; original_dimensions?: { width: number; height: number } }[] }[];
    };
    for (const o of res.results) {
      const p = o.photos.find((x) => x.license_code && /^(cc0|cc-by|cc-by-sa)$/.test(x.license_code));
      if (!p || out.some((c) => c.link === o.uri)) continue;
      const w = p.original_dimensions?.width ?? 0;
      const h = p.original_dimensions?.height ?? 0;
      if (Math.max(w, h) < 1000) continue;
      out.push({
        source: 'inaturalist',
        title: o.taxon?.preferred_common_name ?? o.taxon?.name ?? 'plant',
        licence: p.license_code!.toUpperCase().replace('CC-', 'CC ').replace('CC0', 'CC0'),
        credit: p.attribution,
        link: o.uri,
        full: p.url.replace('/square.', '/original.'),
        width: w,
        height: h,
      });
      if (out.length >= 8) return out;
    }
  }
  return out;
}

async function fromCommons(m: (typeof todo)[number]): Promise<Omit<Candidate, 'file'>[]> {
  const out: Omit<Candidate, 'file'>[] = [];
  for (const search of COMMONS[m.id] ?? [m.name]) {
    const q = new URLSearchParams({
      action: 'query',
      format: 'json',
      generator: 'search',
      gsrsearch: `${search} filetype:bitmap`,
      gsrnamespace: '6',
      gsrlimit: '12',
      prop: 'imageinfo',
      iiprop: 'url|size|extmetadata',
      iiurlwidth: '640',
    });
    const res = (await get(`https://commons.wikimedia.org/w/api.php?${q}`, 'json')) as {
      query?: { pages?: Record<string, { title: string; imageinfo?: { url: string; thumburl?: string; width: number; height: number; descriptionurl: string; extmetadata?: Record<string, { value: string }> }[] }> };
    };
    for (const page of Object.values(res.query?.pages ?? {})) {
      const info = page.imageinfo?.[0];
      const meta = info?.extmetadata ?? {};
      const licence = strip(meta.LicenseShortName?.value ?? '');
      if (!info || !/^(CC0|CC BY(-SA)? \d|Public domain)/i.test(licence) || info.width < 1600 || out.some((c) => c.link === info.descriptionurl)) continue;
      out.push({
        source: 'commons',
        title: strip(meta.ObjectName?.value ?? page.title.replace(/^File:/, '').replace(/\.\w+$/, '')),
        licence,
        credit: strip(meta.Artist?.value ?? 'Unknown'),
        link: info.descriptionurl,
        full: info.url,
        width: info.width,
        height: info.height,
        ...(info.thumburl ? { thumb: info.thumburl } : {}),
      } as Omit<Candidate, 'file'>);
      if (out.length >= 6) return out;
    }
  }
  return out;
}

const all: Record<string, Candidate[]> = {};
for (const m of todo) {
  const found = [...(await fromCommons(m).catch((e) => (console.warn(`${m.id} commons: ${e.message}`), []))), ...(await fromInat(m).catch((e) => (console.warn(`${m.id} inat: ${e.message}`), [])))];
  all[m.id] = [];
  for (const [i, c] of found.entries()) {
    const file = `${m.id}-${String(i + 1).padStart(2, '0')}.jpg`;
    const preview = (c as { thumb?: string }).thumb ?? c.full.replace('/original.', '/medium.');
    try {
      writeFileSync(join(OUT, file), (await get(preview, 'bytes')) as Buffer);
      all[m.id]!.push({ ...c, file });
    } catch (e) {
      console.warn(`${file}: ${(e as Error).message}`);
    }
  }
  console.log(`${m.id}: ${all[m.id]!.filter((c) => c.source === 'commons').length} from Commons, ${all[m.id]!.filter((c) => c.source === 'inaturalist').length} from iNaturalist`);
}
writeFileSync(join(OUT, 'candidates.json'), JSON.stringify(all, null, 2));
