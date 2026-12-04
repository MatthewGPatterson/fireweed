/**
 * Park advisories and campfire bans from the BC Parks API (https://bcparks.api.gov.bc.ca/api, Open Government
 * Licence – BC), for the meadows inside a provincial park. Parks Canada, resorts and Crown land have no such feed,
 * so their meadows get no notices from here.
 *
 * An advisory reaches a meadow when it names the meadow's trails or the road to its trailhead, shuts the whole park,
 * or is an urgent one about the whole area (a wildfire, flood or evacuation). BC Parks also marks one-spot hazards
 * High, such as a mine road or a cave in a park of thousands of square kilometres, so urgency alone isn't enough.
 * A few small parks are the meadow, so all their advisories above Low count. Reservations, campground and facility
 * notices never do. Out of season, a closure that reaches a meadow marks it "Closed for winter" (build spec: States).
 */
import type { ConditionsNotice, MeadowConditions, NoticeKind } from '../../src/lib/types.ts';

export interface ParkLink {
  /** The park's ORCS number in the BC Parks API. */
  orcs: number;
  park: string;
  /** Its page: https://bcparks.ca/<slug>/ */
  slug: string;
  /** Words in an advisory that tie it to this meadow: its trails, lakes and the road to its trailhead. */
  words: string[];
  /** The meadow is most of a small park, so every advisory for the park counts. */
  wholePark?: boolean;
}

/** ORCS numbers and slugs checked against the BC Parks API, December 2026. */
export const BC_PARKS: Record<string, ParkLink> = {
  paradise: { orcs: 1, park: 'Strathcona Park', slug: 'strathcona-park', words: ['Paradise Meadows', 'Forbidden Plateau', 'Battleship Lake', 'Helen Mackenzie', 'Mount Washington'] },
  heather: { orcs: 33, park: 'E.C. Manning Park', slug: 'ec-manning-park', words: ['Heather', 'Blackwall', 'Three Brothers'] },
  frosty: { orcs: 33, park: 'E.C. Manning Park', slug: 'ec-manning-park', words: ['Frosty', 'Lightning Lake', 'Windy Joe'] },
  whistler: { orcs: 7, park: 'Garibaldi Park', slug: 'garibaldi-park', words: ['Singing Pass', 'Musical Bumps', 'Russet', 'Cheakamus Lake'] },
  taylor: { orcs: 7, park: 'Garibaldi Park', slug: 'garibaldi-park', words: ['Taylor Meadows', 'Garibaldi Lake', 'Rubble Creek', 'Black Tusk', 'Panorama Ridge'] },
  elfin: { orcs: 7, park: 'Garibaldi Park', slug: 'garibaldi-park', words: ['Elfin', 'Diamond Head', 'Red Heather', 'Mamquam'] },
  trophy: { orcs: 24, park: 'Wells Gray Park', slug: 'wells-gray-park', words: ['Trophy'] },
  silverstar: { orcs: 27, park: 'Silver Star Park', slug: 'silver-star-park', words: [], wholePark: true },
  berg: { orcs: 2, park: 'Mount Robson Park', slug: 'mount-robson-park', words: ['Berg Lake', 'Kinney Lake', 'Robson River'] },
  zoa: { orcs: 351, park: 'Coquihalla Summit Recreation Area', slug: 'coquihalla-summit-recreation-area', words: [], wholePark: true },
  kokanee: { orcs: 4, park: 'Kokanee Glacier Park', slug: 'kokanee-glacier-park', words: ['Kokanee Lake', 'Gibson', 'Kokanee Creek Road', 'Joker'] },
  assiniboine: { orcs: 5, park: 'Mount Assiniboine Park', slug: 'mount-assiniboine-park', words: ['Magog', 'Assiniboine', 'Sunshine', 'Wonder Pass'] },
  gimli: { orcs: 327, park: 'Valhalla Park', slug: 'valhalla-park', words: ['Gimli', 'Bannock', 'Mulvey'] },
  babine: { orcs: 329, park: 'Babine Mountains Park', slug: 'babine-mountains-park', words: [], wholePark: true },
  cathedral: { orcs: 199, park: 'Cathedral Park', slug: 'cathedral-park', words: ['Cathedral Lakes', 'Quiniscoe', 'core area', 'Lakeview', 'Ashnola'] },
};

/** An advisory as /public-advisories/items returns it (flat Strapi entries, populated relations). */
export interface BcpAdvisory {
  title?: string | null;
  description?: string | null;
  advisoryDate?: string | null;
  effectiveDate?: string | null;
  endDate?: string | null;
  urgency?: { urgency?: string | null; code?: string | null; sequence?: number | null } | null;
  accessStatus?: { accessStatus?: string | null; groupLabel?: string | null } | null;
  eventType?: { eventType?: string | null } | null;
  advisoryStatus?: { code?: string | null } | null;
}

/** A protected area as /protected-areas returns it with these fields. */
export interface BcpArea {
  orcs: number;
  hasCampfireBan?: boolean | null;
}

/** Advisories that are never about the meadows: bookings, campgrounds, buildings and taps. */
const NOT_FOR_MEADOWS = /reservation|facility|campground|campsite|water|sani|visitor cent|parking lot|day-use|boat/i;

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…' };

/** An advisory's HTML description as plain text. */
export function plainText(html: string | null | undefined): string {
  return (html ?? '')
    .replace(/<(br|\/p|\/div|\/li)\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&([a-z]+);/gi, (m, name: string) => ENTITIES[name.toLowerCase()] ?? m)
    .replace(/\s+/g, ' ')
    .trim();
}

/** The first sentence, or as much as fits in `max` characters, cut at a word. */
export function firstSentence(text: string, max = 180): string {
  const end = text.search(/[.!?](\s|$)/);
  const one = end >= 0 ? text.slice(0, end + 1) : text;
  if (one.length <= max) return one;
  const cut = one.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), 1)).replace(/[\s,;:–—-]+$/, '')}…`;
}

const urgencyRank = (a: BcpAdvisory) => ({ HI: 0, MD: 1, LO: 2 })[a.urgency?.code ?? ''] ?? 3;
/** The whole park closed: "Closed", not "Partially closed". */
const shutsPark = (a: BcpAdvisory) => [a.accessStatus?.accessStatus, a.accessStatus?.groupLabel].some((x) => x?.trim().toLowerCase() === 'closed');
/** Urgent advisories about the whole area rather than one spot. */
const AREA_WIDE = /wildfire|fire danger|flood|evacuat|emergency|park closure/i;

function kindOf(a: BcpAdvisory): NoticeKind {
  const event = a.eventType?.eventType ?? '';
  if (/fire ban|campfire|prohibition/i.test(event)) return 'fire-ban';
  if (/avalanche/i.test(event)) return 'avalanche';
  if (/road/i.test(event)) return 'road';
  if (shutsPark(a) || /closure|closed/i.test(event)) return 'closure';
  return 'advisory';
}

/** Whether an advisory is in force on `day`: started (or no start given) and not ended. */
function inForce(a: BcpAdvisory, day: string): boolean {
  const from = a.effectiveDate?.slice(0, 10);
  const to = a.endDate?.slice(0, 10);
  return (!from || from <= day) && (!to || to >= day);
}

/** The advisories that reach a meadow, most urgent and then newest first. */
export function advisoriesFor(link: ParkLink, advisories: BcpAdvisory[], day: string): BcpAdvisory[] {
  const named = (a: BcpAdvisory) => {
    const text = `${a.title ?? ''} ${plainText(a.description)}`.toLowerCase();
    return link.words.some((w) => text.includes(w.toLowerCase()));
  };
  return advisories
    .filter((a) => a.title && (a.advisoryStatus?.code ?? 'PUB') === 'PUB' && inForce(a, day))
    .filter((a) => !NOT_FOR_MEADOWS.test(`${a.eventType?.eventType ?? ''} ${a.title}`))
    .filter(
      (a) =>
        named(a) ||
        shutsPark(a) ||
        (urgencyRank(a) === 0 && AREA_WIDE.test(a.eventType?.eventType ?? '')) ||
        (link.wholePark && (urgencyRank(a) <= 1 || ['closure', 'road'].includes(kindOf(a)))),
    )
    .sort((a, b) => urgencyRank(a) - urgencyRank(b) || (b.advisoryDate ?? '').localeCompare(a.advisoryDate ?? ''));
}

/** A meadow's notices and access from its park: the advisories that reach it (three at most) and any campfire ban. */
export function parkConditions(
  link: ParkLink,
  advisories: BcpAdvisory[],
  area: BcpArea | undefined,
  day: string,
  outOfSeason: boolean,
): Pick<MeadowConditions, 'notices' | 'access'> {
  const url = `https://bcparks.ca/${link.slug}/`;
  const reaching = advisoriesFor(link, advisories, day);
  const notices: ConditionsNotice[] = reaching.slice(0, 3).map((a) => {
    const text = firstSentence(plainText(a.description));
    const kind = kindOf(a);
    const notice: ConditionsNotice = { kind, title: a.title!.replace(/\s+/g, ' ').trim(), text: text || `${link.park} has posted an advisory.`, source: 'BC Parks', url };
    if (urgencyRank(a) === 0 || shutsPark(a) || kind === 'closure') notice.urgent = true;
    return notice;
  });
  if (area?.hasCampfireBan && !notices.some((n) => n.kind === 'fire-ban'))
    notices.unshift({ kind: 'fire-ban', title: 'Campfire ban in effect', text: `No campfires in ${link.park} for now.`, source: 'BC Parks', url });
  const shut = reaching.some((a) => ['closure', 'road'].includes(kindOf(a)));
  return { notices, access: outOfSeason && shut ? 'closed-for-winter' : 'open' };
}
