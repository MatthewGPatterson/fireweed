/** One toast at a time, shown by the shell, so a screen can confirm something and then move on. */
import { useSyncExternalStore } from 'react';

export interface ToastMessage {
  text: string;
  undo?: () => void;
  /** Changes on every call, so the same text shown twice restarts its timer. */
  id: number;
}

let current: ToastMessage | null = null;
let next = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function showToast(text: string, undo?: () => void): void {
  current = undo ? { text, undo, id: next++ } : { text, id: next++ };
  emit();
}

export function clearToast(): void {
  current = null;
  emit();
}

export function useToast(): ToastMessage | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => current,
  );
}
