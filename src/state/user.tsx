import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { app, loadDb, setSignedInHint } from '../firebase';
import { useAuth } from './auth';
import { DEFAULT_SETTINGS, deepMerge, type Settings, type UserDoc } from '../lib/progress';
import { readLocal, writeLocal } from '../lib/storage';

/** mixed-drills progress of a visitor who has not signed in. It stays on the device until they do. */
type Guest = Partial<Pick<UserDoc, 'grammar' | 'streak'>>;
const GUEST_KEY = 'fluently:guest';

type Status = 'loading' | 'signed-out' | 'needs-setup' | 'ready' | 'error';
export type Patch = Record<string, unknown>;

interface UserState {
  status: Status;
  uid: string | null;
  email: string;
  googleName: string;
  /** The student's document. For a visitor who has not signed in: their mixed-drill progress. */
  data: UserDoc | null;
  /** Save a change. With delayMs, several quick changes are saved together. */
  update: (patch: Patch, opts?: { delayMs?: number }) => void;
  /** Save anything still waiting (used before sign-out). */
  flush: () => Promise<void>;
  createProfile: (name: string, optIn: boolean) => Promise<void>;
  /** Clear one topic's progress so the student starts it again from the rules. */
  resetUnit: (tag: string) => Promise<void>;
  settings: Settings;
  setSettings: (s: Partial<Settings>) => void;
}

const NO_ONE: UserDoc = {
  name: '',
  email: '',
  createdAt: 0,
  lastSeenAt: 0,
  emailOptIn: false,
  emailOptInAt: null,
  tourDone: false,
  settings: DEFAULT_SETTINGS,
  streak: { count: 0, lastDay: '' },
  last: null,
  grammar: {},
};

const UserCtx = createContext<UserState | null>(null);

const SETTINGS_KEY = 'fluently:settings';

/** Apply the font, text size and dark mode to the page, and keep a copy on this device. */
function applySettings(s: Settings) {
  const root = document.documentElement;
  if (s.dark) root.setAttribute('data-theme', 'dark');
  else root.removeAttribute('data-theme');
  root.setAttribute('data-font', s.font);
  root.style.setProperty('--text-scale', String(s.textSize / 100));
  writeLocal(SETTINGS_KEY, s);
}

export function UserProvider({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const [server, setServer] = useState<UserDoc | null>(null);
  const [exists, setExists] = useState<boolean | null>(null);
  const [failed, setFailed] = useState(false);
  // Changes waiting for the debounce timer, and changes sent but not yet seen in a snapshot.
  const [unsent, setUnsent] = useState<Patch>({});
  const [sent, setSent] = useState<Patch>({});
  const unsentRef = useRef<Patch>({});
  const timer = useRef<number | null>(null);
  const [localSettings, setLocalSettings] = useState<Settings>(() => ({
    ...DEFAULT_SETTINGS,
    ...readLocal<Partial<Settings>>(SETTINGS_KEY, {}),
  }));

  const uid = user?.uid ?? null;

  const [guest, setGuest] = useState<Guest>(() => readLocal<Guest>(GUEST_KEY, {}));
  const guestRef = useRef(guest);
  const saveGuest = useCallback((g: Guest) => {
    guestRef.current = g;
    setGuest(g);
    writeLocal(GUEST_KEY, g);
  }, []);

  useEffect(() => {
    setServer(null);
    setExists(null);
    setFailed(false);
    setUnsent({});
    setSent({});
    unsentRef.current = {};
    if (!uid || !app) return;
    setSignedInHint(true);
    // The database code is loaded only now, after sign-in.
    let live = true;
    let stop: (() => void) | null = null;
    loadDb()
      .then((m) => {
        if (!live) return;
        stop = m.watchUser(
          uid,
          (exists, data) => {
            setExists(exists);
            setServer(exists ? (data as UserDoc) : null);
            setSent({});
          },
          () => setFailed(true),
        );
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
      stop?.();
    };
  }, [uid]);

  const write = useCallback(
    (patch: Patch) => {
      if (!uid || !app || Object.keys(patch).length === 0) return Promise.resolve();
      setSent((s) => deepMerge(s, patch));
      return loadDb()
        .then((m) => m.writeUser(uid, patch))
        .catch(() => {
          /* offline writes are queued by Firestore; other failures show up in the snapshot listener */
        });
    },
    [uid],
  );

  const flush = useCallback(async () => {
    if (timer.current) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
    const patch = unsentRef.current;
    unsentRef.current = {};
    setUnsent({});
    await write(patch);
  }, [write]);

  const update = useCallback(
    (patch: Patch, opts?: { delayMs?: number }) => {
      if (!uid) {
        saveGuest(deepMerge(guestRef.current, patch));
        return;
      }
      if (opts?.delayMs) {
        unsentRef.current = deepMerge(unsentRef.current, patch);
        setUnsent(unsentRef.current);
        if (timer.current) window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => void flush(), opts.delayMs);
        return;
      }
      // Anything waiting goes out with this change.
      const all = deepMerge(unsentRef.current, patch);
      unsentRef.current = {};
      setUnsent({});
      if (timer.current) {
        window.clearTimeout(timer.current);
        timer.current = null;
      }
      void write(all);
    },
    [flush, write, uid, saveGuest],
  );

  // Save waiting changes when the page is hidden or closed.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') void flush();
    };
    const onPageHide = () => void flush();
    window.addEventListener('pagehide', onPageHide);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [flush]);

  const data = useMemo(() => {
    if (!server) return null;
    return deepMerge(deepMerge(server, sent), unsent);
  }, [server, sent, unsent]);

  // After sign-in, mixed-drill progress made on this device moves into the account.
  // Anything the account already has for a lesson is kept.
  useEffect(() => {
    if (!server || !guest.grammar) return;
    const extra = Object.fromEntries(Object.entries(guest.grammar).filter(([tag]) => !server.grammar?.[tag]));
    if (Object.keys(extra).length) void write({ grammar: extra });
    saveGuest({});
  }, [server, guest, write, saveGuest]);

  // Record the visit once per session.
  const seen = useRef<string | null>(null);
  useEffect(() => {
    if (uid && exists && seen.current !== uid) {
      seen.current = uid;
      void write({ lastSeenAt: Date.now() });
    }
  }, [uid, exists, write]);

  const settings: Settings = useMemo(
    () => (data?.settings ? { ...DEFAULT_SETTINGS, ...data.settings } : localSettings),
    [data?.settings, localSettings],
  );

  useEffect(() => applySettings(settings), [settings]);

  const setSettings = useCallback(
    (s: Partial<Settings>) => {
      const next = { ...settings, ...s };
      setLocalSettings(next);
      if (data) update({ settings: next });
      else applySettings(next);
    },
    [settings, data, update],
  );

  const lastUnit = data?.last?.unit;
  const resetUnit = useCallback(
    async (tag: string) => {
      if (!uid || !app) return;
      // Changes for this topic that are still waiting to be saved are dropped.
      const strip = (p: Patch): Patch => {
        const g = p.grammar as Record<string, unknown> | undefined;
        if (!g || !(tag in g)) return p;
        const rest = { ...g };
        delete rest[tag];
        return { ...p, grammar: rest };
      };
      unsentRef.current = strip(unsentRef.current);
      setUnsent(unsentRef.current);
      setSent((s) => strip(s));
      // Unfinished drill answers kept on this device for this topic.
      try {
        const prefix = `fluently:drill:${uid}:${tag}:`;
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const k = localStorage.key(i);
          if (k?.startsWith(prefix)) localStorage.removeItem(k);
        }
      } catch {
        /* storage blocked: nothing to clear */
      }
      const m = await loadDb();
      // Not awaited: when offline, the reset is saved once back online (the page updates straight away).
      void m.resetUnit(uid, tag, lastUnit === tag).catch(() => {});
    },
    [uid, lastUnit],
  );

  const createProfile = useCallback(
    async (name: string, optIn: boolean) => {
      if (!uid || !app || !user) return;
      const now = Date.now();
      const fresh: UserDoc = {
        name: name.trim().slice(0, 30),
        email: user.email ?? '',
        createdAt: now,
        lastSeenAt: now,
        emailOptIn: optIn,
        emailOptInAt: optIn ? now : null,
        tourDone: false,
        settings: localSettings,
        streak: guestRef.current.streak ?? { count: 0, lastDay: '' },
        last: null,
        grammar: guestRef.current.grammar ?? {},
      };
      const m = await loadDb();
      await m.createUser(uid, fresh as unknown as Record<string, unknown>);
    },
    [uid, user, localSettings],
  );

  let status: Status;
  if (loading) status = 'loading';
  else if (!user) status = 'signed-out';
  else if (failed) status = 'error';
  else if (exists === null) status = 'loading';
  else if (!exists) status = 'needs-setup';
  else status = 'ready';

  const guestData = useMemo<UserDoc>(() => ({ ...NO_ONE, ...guest }), [guest]);

  const value: UserState = {
    status,
    uid,
    email: user?.email ?? '',
    googleName: user?.displayName ?? '',
    data: status === 'signed-out' ? guestData : data,
    update,
    flush,
    createProfile,
    resetUnit,
    settings,
    setSettings,
  };

  return <UserCtx.Provider value={value}>{children}</UserCtx.Provider>;
}

export function useUser(): UserState {
  const v = useContext(UserCtx);
  if (!v) throw new Error('useUser must be used inside UserProvider');
  return v;
}
