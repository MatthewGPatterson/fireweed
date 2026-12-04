/** Shapes of the static JSON files the app reads from /data/. See the build spec's Data section. */

export type Stage = 'not-yet' | 'starting' | 'peak' | 'fading' | 'over';
/** The four stages a badge, pin or meter can show. `over` shows as Fading on badges and as next season elsewhere. */
export type BadgeStage = 'not-yet' | 'starting' | 'peak' | 'fading';
export type Coverage = 'live-most-weeks' | 'live-near-peak' | 'usual-timing';
export type StatusSource = 'live' | 'usual';

export interface LatLon {
  lat: number;
  lon: number;
}

export interface Photo {
  file: string;
  alt: string;
  credit?: string;
  source?: string;
  licence?: string;
  /** Set when a meadow's photo is not of that meadow: where it was taken ("near Revelstoke"), or "" when its source lists no place. */
  standIn?: string;
}

export interface Meadow {
  id: string;
  name: string;
  park: string;
  managedBy: string;
  point: LatLon;
  radiusKm: number;
  trailhead: { name: string; lat: number; lon: number };
  coverage: Coverage;
  people2026: number;
  sightings2026: number;
  photo: Photo;
}

export interface MeadowsFile {
  about: string;
  pulled: string;
  meadows: Meadow[];
}

export interface HomeArea {
  id: string;
  name: string;
  routedFrom: string;
  lat: number;
  lon: number;
}

export interface HomeAreasFile {
  about: string;
  areas: HomeArea[];
}

export interface DriveTimesFile {
  about: string;
  /** minutes[homeAreaId][meadowId] */
  minutes: Record<string, Record<string, number>>;
  km: Record<string, Record<string, number>>;
}

/** Month-day ("07-13") each stage usually begins, from 2016 to 2025. */
export interface UsualTiming {
  starting: string;
  peak: string;
  fading: string;
  over: string;
  busiestWeek: string;
  busiestPeople: number;
}

export interface UsualTimingFile {
  about: string;
  meadows: Record<string, UsualTiming>;
}

export interface WeeklyMeadow {
  /** Mondays, BC time. */
  weekStarts: string[];
  /** People who posted plant sightings each week of the file's year. */
  people: number[];
  sightings: number[];
  /** People the same weeks last year. */
  peopleLastYear: number[];
  /** The smoothed 2016–2025 people-per-week curve, weekly from firstWeek. */
  usualCurve: { firstWeek: string; people: number[] };
}

export interface WeeklyFile {
  about?: string;
  year: number;
  meadows: Record<string, WeeklyMeadow>;
}

export interface MeadowStatus {
  stage: Stage;
  source: StatusSource;
  /** ISO date the current stage began. */
  since: string;
  /** ISO date: the last day of the current stage, from the usual timing. */
  likelyUntil: string | null;
  /** ISO dates: the week the current stage is most likely to end in. */
  window: [string, string] | null;
  /** Live meadows only: people who posted plant sightings this week, last week, and sightings this week. */
  people?: number;
  peopleLastWeek?: number;
  sightings?: number;
  /** People who tagged flowering in the last 14 days, when the nightly job knows it. */
  floweringTags?: number;
}

export interface StatusFile {
  about?: string;
  updated: string;
  /** The day the stages are worked out for, ISO date. */
  asOf: string;
  meadows: Record<string, MeadowStatus>;
}

export interface Species {
  id: string;
  common: string;
  latin: string;
  family: string;
  flowers: string;
  /** The flower's main colour, for What's flowering's colour chips: purple, pink, red, orange, yellow, white, blue, green. */
  colour?: string;
  spotting: string[];
  note?: { title: string; text: string };
  photo: Photo;
}

export interface SpeciesFile {
  about: string;
  species: Species[];
}

export interface Trail {
  id: string;
  meadowId: string;
  name: string;
  difficulty: string;
  kind: string;
  km: number;
  climbM?: number;
  time?: string;
  days?: string;
  camps?: string;
  profile: { km: number; m: number }[];
  flowersAlong: { speciesId: string; where: string }[];
  trailhead?: { title: string; text: string };
  notice?: { title: string; text: string };
}

export interface TrailsFile {
  about: string;
  trails: Trail[];
}

export interface MeadowFlower {
  id: string;
  stage: BadgeStage;
  sightingsThisWeek: number;
  lastSeen: string;
  /** Before the season: when it usually flowers ("Early Aug") and last season's sightings. */
  usually?: string;
  lastYear?: number;
}

export interface MeadowFlowersFile {
  about?: string;
  updated: string;
  meadows: Record<string, { speciesThisSeason: number; sightingsThisWeek: number; species: MeadowFlower[] }>;
}

export interface SightingRecord {
  species: string;
  observer: string;
  observedAt: string;
  grade: string;
  url: string;
  photo?: { url: string; licence: string; credit: string; alt?: string };
}

export interface SightingsFile {
  about?: string;
  meadowId: string;
  weekOf: string;
  records: SightingRecord[];
}

export type NoticeKind = 'fire-ban' | 'closure' | 'advisory' | 'road' | 'avalanche';

export interface ConditionsNotice {
  kind: NoticeKind;
  title: string;
  text: string;
  /** Who posted it, such as "BC Parks"; the designs' samples have none. */
  source?: string;
  /** Where to read the whole notice. */
  url?: string;
  /** Immediate danger or a closure: shown as an alert. */
  urgent?: boolean;
}

export interface ForecastDay {
  date: string;
  high: number | null;
  summary: string;
  bestLight?: string;
}

export interface MeadowConditions {
  notices: ConditionsNotice[];
  access: 'open' | 'closed-for-winter';
  forecast: ForecastDay[];
}

export interface ConditionsFile {
  about?: string;
  updated: string;
  meadows: Record<string, MeadowConditions>;
}

/** Facts the meadow page shows under "Getting there", from the designs. Not part of the nightly data. */
export interface MeadowFacts {
  rows: { label: string; value: string; icon: string; /** "trails" links the row to the meadow's trails. */ to?: string }[];
  /** Standing advice for the meadow, shown as notices: bear country, passes, road conditions. */
  tips: { title: string; text: string }[];
  /** Where Plan a visit's temperature applies: "up top", "on the ridge". */
  weatherWhere?: string;
  /** Plan a visit's advice line when there is no best-light time: "Lift ticket needed for the trails". */
  planTip?: string;
  /** The end of the drive: "Parkway to the summit", "26 km". */
  lastStretch?: { label: string; value: string };
  reminder?: string;
}

export interface MeadowFactsFile {
  about: string;
  meadows: Record<string, MeadowFacts>;
}

/** When peak fell at each meadow in each of the last five seasons (scripts/backfill/peak-years.ts). */
export interface PeakYear {
  year: number;
  /** Monday peak began, or null when too few people posted that season. */
  from: string | null;
  /** Sunday peak ended. */
  to: string | null;
  /** The most people who posted in one week of peak (of the season, when there's no peak). */
  people: number;
}

export interface PeakYearsFile {
  about?: string;
  years: number[];
  meadows: Record<string, PeakYear[]>;
}

/** One month of flowering sightings across BC, with the same month a year before. */
export interface BcMonth {
  /** YYYY-MM */
  month: string;
  count: number;
  lastYear: number;
}

/** Flowering sightings across BC for the last 12 months, for the off-season chart (DiscoverOffSeason board). */
export interface BcMonthsFile {
  about?: string;
  updated: string;
  months: BcMonth[];
}
