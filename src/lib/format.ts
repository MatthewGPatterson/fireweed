/** A drive time to the nearest 5 minutes, as Fireweed shows it. */
export function shownDrive(minutes: number): number {
  return Math.max(5, Math.round(minutes / 5) * 5);
}

/** Whether a drive fits a drive-time limit, going by the time shown: a meadow shown as "2 h" is within "Up to 2 h". */
export function withinDrive(minutes: number, limit: number): boolean {
  return shownDrive(minutes) <= limit;
}

/** Drive times round to the nearest 5 minutes: 454 → "7 h 35 min", 242 → "4 h", 43 → "45 min". */
export function driveTime(minutes: number): string {
  const rounded = shownDrive(minutes);
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${m} min`;
}

const numberFormat = new Intl.NumberFormat('en-CA');

/** "2,575" */
export function count(n: number): string {
  return numberFormat.format(n);
}

/** "11 people", "1 person" */
export function people(n: number): string {
  return `${count(n)} ${n === 1 ? 'person' : 'people'}`;
}

/** "146 sightings", "1 sighting" */
export function sightings(n: number): string {
  return `${count(n)} ${n === 1 ? 'sighting' : 'sightings'}`;
}

/** "Five", "Eleven" … for headline counts; digits from 13 on. */
export function countWord(n: number): string {
  const words = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
  return words[n] ?? count(n);
}

/** "1,938 m" */
export function metres(m: number): string {
  return `${count(Math.round(m))} m`;
}

/** "26 km", "2.5 km" */
export function km(value: number): string {
  return `${Number.isInteger(value) ? value : value.toFixed(1)} km`;
}

/** The page a photo's licence lives on: "CC BY-SA 4.0" → the Creative Commons deed, "Pexels License" → Pexels' terms. */
export function licenceUrl(licence: string | undefined): string | null {
  if (!licence) return null;
  if (/^CC0\b/i.test(licence)) return 'https://creativecommons.org/publicdomain/zero/1.0/';
  const cc = /^CC (BY(?:-NC)?(?:-SA|-ND)?) (\d\.\d)$/i.exec(licence.trim());
  if (cc) return `https://creativecommons.org/licenses/${cc[1]!.toLowerCase()}/${cc[2]}/`;
  if (/^Pexels License$/i.test(licence)) return 'https://www.pexels.com/license/';
  return null;
}

/** A photo's credit for the Photo credits page: "Ruth Hartnup · CC BY 2.0", plus "· Stand-in taken near Revelstoke" for a photo not of its meadow. */
export function creditNote(p: { credit?: string; licence?: string; standIn?: string }): string {
  const standIn = p.standIn == null ? '' : p.standIn ? ` · Stand-in taken ${p.standIn}` : ' · Stand-in';
  return `${p.credit ?? ''}${p.licence ? ` · ${p.licence}` : ''}${standIn}`;
}

export function cx(...names: (string | false | null | undefined)[]): string {
  return names.filter(Boolean).join(' ');
}
