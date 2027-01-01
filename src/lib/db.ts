// Firestore (the student database). This file is loaded only after sign-in,
// so visitors who are not signed in never download the database code.
import {
  collection,
  deleteField,
  doc,
  documentId,
  getDocs,
  increment,
  initializeFirestore,
  memoryLocalCache,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  query,
  setDoc,
  updateDoc,
  where,
  type Firestore,
} from 'firebase/firestore';
import { app } from '../firebase';
import { USE_EMULATORS } from '../config';
import { FUNNEL_STEPS, funnelDay, type FunnelDay } from './funnel';

let db: Firestore | null = null;

function getDb(): Firestore {
  if (db) return db;
  if (!app) throw new Error('Firebase is not set up');
  db = USE_EMULATORS
    ? // The emulators are reached through the dev server (see vite.config.ts), so a preview link works too.
      initializeFirestore(app, {
        host: window.location.host,
        ssl: window.location.protocol === 'https:',
        localCache: memoryLocalCache(),
        experimentalForceLongPolling: true,
      })
    : // Keeps a copy on the device, so progress made offline is saved once back online.
      initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  return db;
}

/** Listen to one student's document. Returns a function that stops listening. */
export function watchUser(
  uid: string,
  onData: (exists: boolean, data: unknown) => void,
  onError: () => void,
): () => void {
  return onSnapshot(
    doc(getDb(), 'users', uid),
    (snap) => onData(snap.exists(), snap.exists() ? snap.data() : null),
    onError,
  );
}

/** Merge a change into a student's document. */
export function writeUser(uid: string, patch: Record<string, unknown>): Promise<void> {
  return setDoc(doc(getDb(), 'users', uid), patch, { merge: true });
}

/** Create a student's document on first sign-in. */
export function createUser(uid: string, data: Record<string, unknown>): Promise<void> {
  return setDoc(doc(getDb(), 'users', uid), data);
}

/**
 * Reset one topic: its rules read, warm-up cards and drill scores are removed, and the reset is counted.
 * Other topics and the streak are not touched.
 */
export function resetUnit(uid: string, tag: string, pointLastHere: boolean): Promise<void> {
  const patch: Record<string, unknown> = {
    [`grammar.${tag}`]: deleteField(),
    [`resets.${tag}.count`]: increment(1),
    [`resets.${tag}.lastAt`]: Date.now(),
  };
  if (pointLastHere) patch.last = { tool: 'grammar', unit: tag, page: 'rules' };
  return updateDoc(doc(getDb(), 'users', uid), patch);
}

/** All students (admin page only; the security rules allow this only for admins). */
export async function listUsers(): Promise<unknown[]> {
  const snap = await getDocs(collection(getDb(), 'users'));
  return snap.docs.map((d) => d.data());
}

/** mixed-drills totals for the last `days` days (admin page only). */
export async function funnelTotals(days: number): Promise<FunnelDay> {
  const from = String(funnelDay() - days + 1);
  const snap = await getDocs(query(collection(getDb(), 'funnel'), where(documentId(), '>=', from)));
  const sum: FunnelDay = {};
  for (const d of snap.docs) for (const s of FUNNEL_STEPS) sum[s] = (sum[s] ?? 0) + ((d.data() as FunnelDay)[s] ?? 0);
  return sum;
}
