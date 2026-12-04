/**
 * Which copy of a photo to load (public/photos/sized/, from scripts/photos/variants.py). Plain TypeScript with no
 * Vite globals, so scripts/pages-routes.ts can preload the same copy a page's header will ask for.
 */
import { PHOTO_SIZES } from './photo-sizes.ts';

/**
 * How wide each kind of photo is drawn, in CSS pixels, for the browser to pick a copy for the screen's density. Photos
 * fill their box (object-fit: cover), so a box taller than 3:2 needs a photo wider than the box: a phone header is
 * 420 px tall, which takes a 630 px wide photo.
 */
export const DRAWN_AT = {
  /** Rows, pins and the side list: 44 to 64 px squares. */
  thumb: '64px',
  /** Flower tiles: about 170 px wide by 170 to 190 px tall. */
  tile: '290px',
  /** Meadow cards: up to 350 px on a phone, up to about 520 by 340 px on wider screens. */
  card: '(max-width: 599px) 330px, 560px',
  /** The map's peek panel. */
  panel: '360px',
  /** Page headers and heroes: the full phone width and 420 px tall, or a tall panel beside the page. */
  hero: '(max-width: 599px) 640px, 1440px',
} as const;

export type PhotoSize = keyof typeof DRAWN_AT;

const stem = (file: string) => file.replace(/\.jpg$/, '');

/**
 * A photo's copies for srcset, smallest first: its WebP copies, then the original JPEG unless a WebP copy is already
 * full size. `url` turns a path under photos/ into an address.
 */
export function srcSetFor(file: string, url: (path: string) => string): string | undefined {
  const s = PHOTO_SIZES[file];
  if (!s) return undefined;
  const copies = s.widths.map((w) => `${url(`sized/${stem(file)}-${w}.webp`)} ${w}w`);
  return (s.widths.at(-1) === s.w ? copies : [...copies, `${url(file)} ${s.w}w`]).join(', ');
}

/** The smallest copy at least `min` pixels wide, for a photo that can't take srcset (a map pin drawn as HTML). */
export function copyAt(file: string, min: number, url: (path: string) => string): string {
  const w = PHOTO_SIZES[file]?.widths.find((x) => x >= min);
  return url(w ? `sized/${stem(file)}-${w}.webp` : file);
}
