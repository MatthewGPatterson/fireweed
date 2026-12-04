/**
 * GitHub Pages can't send unknown paths to the app, so after the build this writes a copy of index.html for every
 * route, each with its own title and preview tags, and 404.html for anything else. Shared links then open the right
 * page and show the right preview.
 *
 *   npm run build && node scripts/pages-routes.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { MeadowsFile, SpeciesFile, TrailsFile } from '../src/lib/types.ts';
import { DRAWN_AT, srcSetFor } from '../src/lib/photos.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const read = <T>(name: string): T => JSON.parse(readFileSync(join(root, 'public', 'data', name), 'utf8')) as T;
const shell = readFileSync(join(dist, 'index.html'), 'utf8');

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
// The site's base, as the build wrote it into the page: "/fireweed/" on GitHub Pages.
const base = /src="([^"]*)assets\//.exec(shell)?.[1] ?? '/';
const photo = (path: string) => `${base}photos/${path}`;

/**
 * A page for one route. With `header`, the page also asks for its header photo straight away, in the copy the header
 * will pick: the photo is what's drawn largest, and otherwise its request waits for the app's code and data.
 */
function page(path: string, title: string, description?: string, header?: string) {
  const full = title === 'Fireweed' ? title : `${title} · Fireweed`;
  let html = shell.replace(/<title>[^<]*<\/title>/, `<title>${esc(full)}</title>`);
  const tags = [`<meta property="og:title" content="${esc(full)}" />`, `<meta property="og:type" content="website" />`];
  if (description) {
    html = html.replace(/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${esc(description)}" />`);
    tags.push(`<meta property="og:description" content="${esc(description)}" />`);
  }
  if (header) {
    const set = srcSetFor(header, photo);
    tags.push(`<link rel="preload" as="image" href="${esc(photo(header))}"${set ? ` imagesrcset="${esc(set)}" imagesizes="${DRAWN_AT.hero}"` : ''} fetchpriority="high" />`);
  }
  html = html.replace('</head>', `    ${tags.join('\n    ')}\n  </head>`);
  const dir = join(dist, path);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), html);
}

const meadows = read<MeadowsFile>('meadows.json').meadows;
const species = read<SpeciesFile>('species.json').species;
const trails = read<TrailsFile>('trails.json').trails;

const fixed: [string, string][] = [
  ['map', 'Map'],
  ['search', 'Search'],
  ['saved', 'Saved'],
  ['plan', 'Plan a trip'],
  ['peak-now', 'Peak now'],
  ['coming', 'Coming into bloom'],
  ['settings', 'Settings'],
  ['settings/home-area', 'Home area'],
  ['settings/drive-time', 'Drive time'],
  ['settings/units', 'Units'],
  ['settings/appearance', 'Appearance'],
  ['settings/accessibility', 'Accessibility'],
  ['about/how-bloom-works', 'How bloom status works'],
  ['about/privacy', 'Privacy and data'],
  ['about/accessibility', 'Accessibility statement'],
  ['about/privacy-policy', 'Privacy policy'],
  ['about/terms', 'Terms of use'],
  ['about/licences', 'Open-source licences'],
  ['about/photos', 'Photo credits'],
  ['feedback', 'Send feedback'],
  ['welcome', 'Welcome'],
];
for (const [path, title] of fixed) page(path, title);
for (const m of meadows) {
  const about = `When ${m.name} in ${m.park} is in bloom, and how to plan a visit.`;
  page(`meadows/${m.id}`, m.name, about, m.photo?.file);
  page(`meadows/${m.id}/plan`, `Plan a visit to ${m.name}`, about, m.photo?.file);
  page(`meadows/${m.id}/why`, `Why this date · ${m.name}`, about);
  page(`meadows/${m.id}/sightings`, `This week’s sightings · ${m.name}`, about);
  page(`meadows/${m.id}/flowers`, `What’s flowering · ${m.name}`, about);
  page(`meadows/${m.id}/directions`, `Directions · ${m.name}`, about);
  page(`meadows/${m.id}/trails`, `Trails · ${m.name}`, about);
}
for (const s of species) page(`flowers/${s.id}`, s.common, `${s.common} (${s.latin}): how to spot it and where it's flowering now.`, s.photo.file);
for (const t of trails) page(`trails/${t.id}`, t.name, undefined, meadows.find((m) => m.id === t.meadowId)?.photo?.file);
writeFileSync(join(dist, '404.html'), shell);
console.log(`Wrote ${fixed.length + meadows.length * 7 + species.length + trails.length} pages and 404.html`);
