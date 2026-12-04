import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { creditNote, licenceUrl } from '../src/lib/format.ts';
import { copyAt, srcSetFor } from '../src/lib/photos.ts';
import { PHOTO_SIZES } from '../src/lib/photo-sizes.ts';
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

describe('smaller copies of each photo', () => {
  const url = (path: string) => `/photos/${path}`;

  it('lists the WebP copies smallest first, up to one at full size', () => {
    expect(srcSetFor('fireweed-meadow-berg-lake-robson.jpg', url)).toBe(
      '/photos/sized/fireweed-meadow-berg-lake-robson-240.webp 240w, /photos/sized/fireweed-meadow-berg-lake-robson-480.webp 480w, ' +
        '/photos/sized/fireweed-meadow-berg-lake-robson-960.webp 960w, /photos/sized/fireweed-meadow-berg-lake-robson-1440.webp 1440w, ' +
        '/photos/sized/fireweed-meadow-berg-lake-robson-1680.webp 1680w',
    );
    expect(srcSetFor('not-a-photo.jpg', url)).toBeUndefined();
  });

  it('always offers each photo at its full width, as WebP or else the original JPEG', () => {
    for (const [file, s] of Object.entries(PHOTO_SIZES)) {
      const last = srcSetFor(file, url)!.split(', ').at(-1);
      expect([`/photos/sized/${file.replace(/\.jpg$/, '')}-${s.w}.webp ${s.w}w`, `/photos/${file} ${s.w}w`]).toContain(last);
    }
  });

  it('picks the smallest copy wide enough for a map pin, or the original', () => {
    expect(copyAt('fireweed-meadow-berg-lake-robson.jpg', 120, url)).toBe('/photos/sized/fireweed-meadow-berg-lake-robson-240.webp');
    expect(copyAt('fireweed-meadow-berg-lake-robson.jpg', 1600, url)).toBe('/photos/sized/fireweed-meadow-berg-lake-robson-1680.webp');
    expect(copyAt('fireweed-meadow-berg-lake-robson.jpg', 2000, url)).toBe('/photos/fireweed-meadow-berg-lake-robson.jpg');
  });

  it('has copies for every photo the app shows, and every copy it lists is there', () => {
    const files = [...meadows.flatMap((m) => (m.photo ? [m.photo.file] : [])), ...species.map((s) => s.photo.file)];
    expect(files.filter((f) => !PHOTO_SIZES[f])).toEqual([]);
    const missing = Object.entries(PHOTO_SIZES).flatMap(([file, s]) =>
      s.widths.map((w) => `sized/${file.replace(/\.jpg$/, '')}-${w}.webp`).filter((p) => !existsSync(join(process.cwd(), 'public', 'photos', p))),
    );
    expect(missing).toEqual([]);
  });
});
