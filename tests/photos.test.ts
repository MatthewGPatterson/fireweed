import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { creditNote, licenceUrl } from '../src/lib/format.ts';
import type { MeadowsFile, Photo, SpeciesFile } from '../src/lib/types.ts';

const read = <T>(name: string): T => JSON.parse(readFileSync(join(process.cwd(), 'public', 'data', name), 'utf8')) as T;
const meadows = read<MeadowsFile>('meadows.json').meadows;
const species = read<SpeciesFile>('species.json').species;

describe('licence links', () => {
  it('links each Creative Commons licence to its deed', () => {
    expect(licenceUrl('CC BY 2.0')).toBe('https://creativecommons.org/licenses/by/2.0/');
    expect(licenceUrl('CC BY-SA 4.0')).toBe('https://creativecommons.org/licenses/by-sa/4.0/');
    expect(licenceUrl('CC BY-NC-SA 3.0')).toBe('https://creativecommons.org/licenses/by-nc-sa/3.0/');
    expect(licenceUrl('CC0 1.0')).toBe('https://creativecommons.org/publicdomain/zero/1.0/');
  });

  it('links the Pexels License to its terms, and nothing for a licence it does not know', () => {
    expect(licenceUrl('Pexels License')).toBe('https://www.pexels.com/license/');
    expect(licenceUrl('All rights reserved')).toBeNull();
    expect(licenceUrl(undefined)).toBeNull();
  });
});

describe('credit notes on the Photo credits page', () => {
  it('names the photographer and the licence', () => {
    expect(creditNote({ credit: 'Ruth Hartnup', licence: 'CC BY 2.0' })).toBe('Ruth Hartnup · CC BY 2.0');
  });

  it('says when a photo is a stand-in, and where it was taken when that is known', () => {
    expect(creditNote({ credit: 'Ali Kazal', licence: 'Pexels License', standIn: 'near Revelstoke' })).toBe('Ali Kazal · Pexels License · Stand-in taken near Revelstoke');
    expect(creditNote({ credit: 'Taylen Lundequam', licence: 'Pexels License', standIn: '' })).toBe('Taylen Lundequam · Pexels License · Stand-in');
  });
});

describe('meadow and flower photos', () => {
  type Entry = [string, Photo | undefined];
  const photos = [...meadows.map((m): Entry => [m.id, m.photo]), ...species.map((s): Entry => [s.id, s.photo])];

  it('gives every meadow a photo', () => {
    expect(meadows.filter((m) => !m.photo).map((m) => m.id)).toEqual([]);
  });

  it('ships every photo file the data names', () => {
    const missing = photos.filter(([, p]) => p && !existsSync(join(process.cwd(), 'public', 'photos', p.file)));
    expect(missing.map(([id]) => id)).toEqual([]);
  });

  it('credits every photo with a licence the credit line can link, and a source page', () => {
    for (const [id, p] of photos) {
      expect(p?.credit, id).toBeTruthy();
      expect(licenceUrl(p?.licence), id).not.toBeNull();
      expect(p?.source, id).toMatch(/^https:\/\//);
    }
  });

  it('describes each photo in its alt text, without the file name', () => {
    for (const [id, p] of photos) {
      expect(p!.alt.length, id).toBeGreaterThan(10);
      expect(p!.alt, id).not.toMatch(/\.jpg|fireweed-/i);
    }
  });
});
