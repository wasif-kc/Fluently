// Anonymous daily totals for the mixed drills: how many visitors came, started and finished.
// One small web request per step, so visitors still never download the database code (Firestore).
// Only a number goes up. Nothing about the visitor is sent or stored.
import { firebaseConfig, FIREBASE_READY, USE_EMULATORS } from '../config';
import { readLocal, writeLocal } from './storage';

export const FUNNEL_STEPS = ['visit', 'start1', 'finish1', 'start2', 'finish2'] as const;
export type FunnelStep = (typeof FUNNEL_STEPS)[number];
export type FunnelDay = Partial<Record<FunnelStep, number>>;

const KEY = 'fluently:counted';

/** Each day's totals are one document, named by days since 1 Jan 1970 (UTC). */
export const funnelDay = (ms = Date.now()) => Math.floor(ms / 86400000);

/** Count a step, once per device. */
export function countStep(step: FunnelStep): void {
  const counted = readLocal<FunnelStep[]>(KEY, []);
  if (!FIREBASE_READY || counted.includes(step)) return;
  writeLocal(KEY, [...counted, step]);
  const host = USE_EMULATORS ? '' : 'https://firestore.googleapis.com';
  const docs = `projects/${firebaseConfig.projectId}/databases/(default)/documents`;
  void fetch(`${host}/v1/${docs}:commit?key=${firebaseConfig.apiKey}`, {
    method: 'POST',
    keepalive: true,
    body: JSON.stringify({
      writes: [
        {
          update: { name: `${docs}/funnel/${funnelDay()}`, fields: {} },
          updateMask: { fieldPaths: [] },
          updateTransforms: [{ fieldPath: step, increment: { integerValue: '1' } }],
        },
      ],
    }),
  }).catch(() => {}); // a missed count must never disturb the lesson
}
