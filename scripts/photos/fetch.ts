/**
 * Downloads the chosen photos (scripts/photos/picks.json) at full size into picked/, and fills in each iNaturalist
 * photo's observer, since a CC0 photo's attribution doesn't name them. Writes picked/picks.json with the credits.
 *
 *   node scripts/photos/fetch.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const AGENT = 'Fireweed photo fetch (https://github.com/MatthewGPatterson/fireweed)';
const picks = JSON.parse(readFileSync('scripts/photos/picks.json', 'utf8')) as Record<string, { source: string; link: string; full: string; credit: string; observer?: string }>;
mkdirSync('picked', { recursive: true });
for (const [meadow, p] of Object.entries(picks)) {
  const res = await fetch(p.full, { headers: { 'User-Agent': AGENT } });
  if (!res.ok) throw new Error(`${res.status} for ${meadow}: ${p.full}`);
  writeFileSync(join('picked', `${meadow}-original.${p.full.split('.').pop()!.toLowerCase()}`), Buffer.from(await res.arrayBuffer()));
  if (p.source === 'inaturalist') {
    const id = p.link.split('/').pop();
    const obs = (await (await fetch(`https://api.inaturalist.org/v1/observations/${id}`, { headers: { 'User-Agent': AGENT } })).json()) as { results: { user: { login: string; name?: string | null } }[] };
    const u = obs.results[0]!.user;
    p.observer = u.name ? `${u.name} (iNaturalist: ${u.login})` : `iNaturalist: ${u.login}`;
  }
  console.log(`${meadow}: ${res.headers.get('content-length') ?? '?'} bytes${p.observer ? `, ${p.observer}` : ''}`);
  await new Promise((r) => setTimeout(r, 500));
}
writeFileSync(join('picked', 'picks.json'), JSON.stringify(picks, null, 2));
