/**
 * After `vite build` for a Claude artifact: packs the map's label glyphs (map/fonts/<fontstack>/<range>.pbf) into
 * map/glyphs.json, base64 by "fontstack/range", and removes the .pbf files, which an artifact can't serve.
 *
 *   node scripts/artifact/pack-glyphs.ts dist-artifact
 */
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const out = process.argv[2] ?? 'dist-artifact';
const fonts = join(out, 'map', 'fonts');
const packed: Record<string, string> = {};
for (const stack of readdirSync(fonts)) {
  for (const file of readdirSync(join(fonts, stack))) {
    if (file.endsWith('.pbf')) packed[`${stack}/${file.replace(/\.pbf$/, '')}`] = readFileSync(join(fonts, stack, file)).toString('base64');
  }
}
writeFileSync(join(out, 'map', 'glyphs.json'), JSON.stringify(packed));
rmSync(fonts, { recursive: true });
console.log(`Packed ${Object.keys(packed).length} glyph ranges into ${join(out, 'map', 'glyphs.json')}`);
