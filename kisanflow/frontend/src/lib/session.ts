// -----------------------------------------------------------------------------
// Farmer session — a tiny persistent store for "who is signed in".
//
// KisanFlow's prototype has no passwords: a farmer registers (or we load a demo
// farmer) and their id is kept in localStorage so the portal remembers them
// across refreshes. This is deliberately simple and honest for a demo; a real
// deployment would swap this for OTP/mobile auth without touching callers.
//
// The store is exposed through `useSyncExternalStore` so any component re-renders
// the moment the signed-in farmer changes — including across browser tabs.
// -----------------------------------------------------------------------------

import { useSyncExternalStore } from 'react';
import type { FarmerView } from './types';

const KEY = 'kisanflow.farmer';

interface StoredSession {
  id: string;
  farmer: FarmerView;
}

let current: StoredSession | null = readInitial();
const listeners = new Set<() => void>();

function readInitial(): StoredSession | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSession;
    return parsed?.id && parsed?.farmer ? parsed : null;
  } catch {
    return null;
  }
}

function emit(): void {
  for (const fn of listeners) fn();
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  // Reflect changes made in other tabs.
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      current = readInitial();
      fn();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(fn);
    window.removeEventListener('storage', onStorage);
  };
}

const getSnapshot = (): StoredSession | null => current;

/** Sign a farmer in (after register or when picking a demo identity). */
export function setFarmerSession(farmer: FarmerView): void {
  current = { id: farmer.id, farmer };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* storage may be unavailable (private mode) — session stays in memory */
  }
  emit();
}

/** Refresh the cached farmer record without changing who is signed in. */
export function updateFarmerSession(farmer: FarmerView): void {
  if (current?.id === farmer.id) setFarmerSession(farmer);
}

/** Sign out. */
export function clearFarmerSession(): void {
  current = null;
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  emit();
}

export function getFarmerId(): string | null {
  return current?.id ?? null;
}

/**
 * React hook: the currently signed-in farmer (or null), plus helpers. Re-renders
 * whenever the session changes anywhere in the app.
 */
export function useFarmerSession() {
  const session = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  return {
    farmerId: session?.id ?? null,
    farmer: session?.farmer ?? null,
    isSignedIn: Boolean(session),
    setFarmer: setFarmerSession,
    updateFarmer: updateFarmerSession,
    signOut: clearFarmerSession,
  };
}
