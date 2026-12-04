/**
 * Preferences kept on the device. v1 has no accounts: home area, drive time, appearance and saved meadows live in
 * localStorage, and nothing here leaves the browser.
 */
import { useSyncExternalStore } from 'react';

export type Appearance = 'device' | 'light' | 'dark';
export type Units = 'metric' | 'imperial';
/** Match my device, Reduce motion (no map fly-overs or moving charts) or Full motion whatever the device says. */
export type Motion = 'device' | 'reduce' | 'full';

/** Something searched for or opened from search, for Search's Recent list. */
export type RecentItem = { kind: 'search'; q: string } | { kind: 'meadow' | 'flower' | 'trail'; id: string };

/** Drive time's "Any distance", stored as a limit no drive reaches. */
export const ANY_DRIVE = 100000;

/** A trip someone planned: a meadow and a day. */
export interface Plan {
  meadowId: string;
  /** YYYY-MM-DD */
  date: string;
}

export interface Settings {
  homeArea: string;
  /** Longest drive Discover lists, in minutes. */
  maxDrive: number;
  appearance: Appearance;
  saved: string[];
  hidden: string[];
  plans: Plan[];
  units: Units;
  motion: Motion;
  /** null follows the device (more contrast); true or false once someone sets it. */
  boldLabels: boolean | null;
  strongOutlines: boolean | null;
  /** Whether the home area came from the device's location or was picked from the list. */
  homeAreaFrom: 'pick' | 'location';
  /** First run is done: Welcome, then home area and drive time, then the location prompt. */
  welcomed: boolean;
  recent: RecentItem[];
  /** The install prompt shows once, after the first save. */
  installAsked: boolean;
}

export const DEFAULTS: Settings = {
  homeArea: 'vancouver',
  maxDrive: 480,
  appearance: 'device',
  saved: [],
  hidden: [],
  plans: [],
  units: 'metric',
  motion: 'device',
  boldLabels: null,
  strongOutlines: null,
  homeAreaFrom: 'pick',
  welcomed: false,
  recent: [],
  installAsked: false,
};
const PREFIX = 'fireweed.';
const listeners = new Set<() => void>();

function read<K extends keyof Settings>(key: K): Settings[K] {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (raw != null) return JSON.parse(raw) as Settings[K];
  } catch {
    /* storage blocked or corrupt: use the default */
  }
  return DEFAULTS[key];
}

let snapshot: Settings = load();

function load(): Settings {
  const out = {} as Record<keyof Settings, unknown>;
  for (const key of Object.keys(DEFAULTS) as (keyof Settings)[]) out[key] = read(key);
  return out as unknown as Settings;
}

export function getSettings(): Settings {
  return snapshot;
}

export function setSetting<K extends keyof Settings>(key: K, value: Settings[K]): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* private mode: keep it for this visit only */
  }
  snapshot = { ...snapshot, [key]: value };
  if (key === 'appearance') applyAppearance(value as Appearance);
  if (key === 'motion' || key === 'strongOutlines') applyAccessibility(snapshot);
  listeners.forEach((l) => l());
}

export function toggleSaved(meadowId: string): boolean {
  const saved = snapshot.saved.includes(meadowId);
  const first = !saved && snapshot.saved.length === 0;
  setSetting('saved', saved ? snapshot.saved.filter((id) => id !== meadowId) : [...snapshot.saved, meadowId]);
  if (first && typeof window !== 'undefined') window.dispatchEvent(new Event('fireweed:first-save'));
  return !saved;
}

export function hasPlan(meadowId: string, date: string): boolean {
  return snapshot.plans.some((p) => p.meadowId === meadowId && p.date === date);
}

/** Adds or removes a plan; returns whether it is now planned. Plans stay in date order. */
export function togglePlan(meadowId: string, date: string): boolean {
  const planned = hasPlan(meadowId, date);
  const plans = planned
    ? snapshot.plans.filter((p) => !(p.meadowId === meadowId && p.date === date))
    : [...snapshot.plans, { meadowId, date }].sort((a, b) => a.date.localeCompare(b.date) || a.meadowId.localeCompare(b.meadowId));
  setSetting('plans', plans);
  return !planned;
}

const sameRecent = (a: RecentItem, b: RecentItem) => a.kind === b.kind && (a.kind === 'search' ? a.q.toLowerCase() === (b as { q: string }).q.toLowerCase() : a.id === (b as { id: string }).id);

/** Puts an item at the top of Recent, keeping the five latest. */
export function addRecent(item: RecentItem): void {
  setSetting('recent', [item, ...snapshot.recent.filter((r) => !sameRecent(r, item))].slice(0, 5));
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key?.startsWith(PREFIX)) {
      snapshot = load();
      listener();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function useSettings(): Settings {
  return useSyncExternalStore(subscribe, getSettings, getSettings);
}

/** Match my device removes the attribute so tokens.css follows prefers-color-scheme. Switches without a reload. */
export function applyAppearance(a: Appearance): void {
  const root = document.documentElement;
  if (a === 'device') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', a);
}

const media = (q: string): boolean => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(q).matches : false);

export function deviceReducesMotion(): boolean {
  return media('(prefers-reduced-motion: reduce)');
}

export function deviceWantsContrast(): boolean {
  return media('(prefers-contrast: more)');
}

/** The motion setting with the device's own choice filled in. */
export function reduceMotion(s: Settings = snapshot): boolean {
  return s.motion === 'reduce' || (s.motion === 'device' && deviceReducesMotion());
}

export function boldMapLabels(s: Settings = snapshot): boolean {
  return s.boldLabels ?? deviceWantsContrast();
}

export function strongOutlines(s: Settings = snapshot): boolean {
  return s.strongOutlines ?? deviceWantsContrast();
}

/** data-motion and data-outlines on <html>, so CSS can follow the Accessibility settings. */
export function applyAccessibility(s: Settings = snapshot): void {
  const root = document.documentElement;
  if (reduceMotion(s)) root.setAttribute('data-motion', 'reduce');
  else if (s.motion === 'full') root.setAttribute('data-motion', 'full');
  else root.removeAttribute('data-motion');
  if (strongOutlines(s)) root.setAttribute('data-outlines', 'strong');
  else root.removeAttribute('data-outlines');
}

