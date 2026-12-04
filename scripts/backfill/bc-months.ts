/**
 * Checks the off-season chart's source live: iNaturalist's place 7085 should be British Columbia, and the monthly
 * histogram of flowering plant sightings there should come back keyed by month. Prints bc-months.json as the
 * nightly job would write it today.
 *
 *   node scripts/backfill/bc-months.ts
 */
import { isoInZone } from '../../src/lib/dates.ts';
import { monthsBack, shiftMonth } from '../nightly/aggregate.ts';
import { BC_PLACE, bcFloweringByMonth } from '../nightly/sources.ts';

const day = isoInZone(new Date());
const place = (await (await fetch(`https://api.inaturalist.org/v1/places/${BC_PLACE}`)).json()) as { results?: { display_name?: string; name?: string }[] };
console.log(`Place ${BC_PLACE}: ${place.results?.[0]?.display_name ?? place.results?.[0]?.name ?? 'not found'}`);
const hist = await bcFloweringByMonth(`${shiftMonth(day.slice(0, 7), -24)}-01`, day);
console.log(`Histogram keys: ${Object.keys(hist).slice(0, 3).join(', ')}… (${Object.keys(hist).length} in all)`);
const file = { about: 'Plant sightings tagged as flowering on iNaturalist across BC, by month.', updated: new Date().toISOString(), months: monthsBack(hist, day) };
console.log(`--- bc-months.json ---\n${JSON.stringify(file, null, 2)}\n--- end ---`);
