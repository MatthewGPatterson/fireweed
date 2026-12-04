/**
 * Preferences kept on the device. v1 has no accounts: home area, drive time, appearance and saved meadows live in
 * localStorage, and nothing here leaves the browser.
 */
import { useSyncExternalStore } from 'react';

export type Appearance = 'device' | 'light' | 'dark';

export interface Settings {
  homeArea: string;
  /** Longest drive Discover lists, in minutes. */
  maxDrive: number;
  appearance: Appearance;
  saved: string[];
  hidden: string[];
}

const DEFAULTS: Settings = { homeArea: 'vancouver', maxDrive: 480, appearance: 'device', saved: [], hidden: [] };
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
  return {
    homeArea: read('homeArea'),
    maxDrive: read('maxDrive'),
    appearance: read('appearance'),
    saved: read('saved'),
    hidden: read('hidden'),
  };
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
  listeners.forEach((l) => l());
}

export function toggleSaved(meadowId: string): boolean {
  const saved = snapshot.saved.includes(meadowId);
  setSetting('saved', saved ? snapshot.saved.filter((id) => id !== meadowId) : [...snapshot.saved, meadowId]);
  return !saved;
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
