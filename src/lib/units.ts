/**
 * Distances, heights and temperatures in the units chosen in Settings. Data is metric; Imperial converts on display.
 * Strings that arrive already written ("1 to 12 km return", "About 1,900 m") go through convertText.
 */
import { getSettings, type Units } from './settings.ts';

const current = (): Units => getSettings().units;
const one = new Intl.NumberFormat('en-CA', { maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat('en-CA', { maximumFractionDigits: 0 });

/** "22°" or "72°": the designs write temperatures without C or F. */
export function temp(celsius: number, u: Units = current()): string {
  return `${Math.round(u === 'imperial' ? (celsius * 9) / 5 + 32 : celsius)}°`;
}

function miles(km: number): number {
  return km * 0.621371;
}

function feet(m: number): number {
  return m * 3.28084;
}

/** "12 km" or "7.5 mi": one decimal under 10, whole numbers above. */
export function dist(km: number, u: Units = current()): string {
  const v = u === 'imperial' ? miles(km) : km;
  return `${v < 10 ? one.format(Math.round(v * 10) / 10) : whole.format(Math.round(v))} ${u === 'imperial' ? 'mi' : 'km'}`;
}

/** "1,938 m" or "6,360 ft": feet round to the nearest 5. */
export function height(m: number, u: Units = current()): string {
  if (u === 'metric') return `${whole.format(Math.round(m))} m`;
  return `${whole.format(Math.round(feet(m) / 5) * 5)} ft`;
}

const NUM = String.raw`(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)`;
const parse = (s: string) => Number(s.replace(/,/g, ''));

function convertOne(n: number, unit: string): string {
  if (unit === 'km') return dist(n, 'imperial').replace(/ mi$/, '');
  return height(n, 'imperial').replace(/ ft$/, '');
}

/** Rewrites "1 to 12 km" and "1,938 m" in a sentence for Imperial; leaves it alone for Metric. */
export function convertText(text: string, u: Units = current()): string {
  if (u === 'metric') return text;
  const unitOut = (unit: string) => (unit === 'km' ? 'mi' : 'ft');
  return text
    .replace(new RegExp(`${NUM}(\\s+to\\s+)${NUM}\\s?(km|m)\\b`, 'g'), (_, a: string, mid: string, b: string, unit: string) => `${convertOne(parse(a), unit)}${mid}${convertOne(parse(b), unit)} ${unitOut(unit)}`)
    .replace(new RegExp(`${NUM}\\s?(km|m)\\b`, 'g'), (_, a: string, unit: string) => `${convertOne(parse(a), unit)} ${unitOut(unit)}`);
}
