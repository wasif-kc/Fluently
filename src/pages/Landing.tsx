import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../state/auth';
import { useUser } from '../state/user';
import { useContent } from '../state/content';
import { nextMixedDrill, unitPath } from '../lib/paths';
import { hasUnitProgress, suggestedTopics, unitStats } from '../lib/progress';
import { IconArrowRight } from '../components/Icons';
import { useT } from '../lib/text';
import { Layout } from '../components/Layout';
import { Logo } from '../components/Logo';
import { FIREBASE_READY } from '../config';

function GoogleG() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

/** Shown when nobody is signed in (CLAUDE.md 3.4 step 1). */
export function Landing() {
  const t = useT();
  const { signIn, error } = useAuth();
  const navigate = useNavigate();
  const { data } = useUser();
  const { index } = useContent();
  const units = index?.units ?? [];
  const mixed = index?.mixedDrills ?? [];
  const next = nextMixedDrill(mixed, data?.grammar);
  const started = mixed.some((l) => hasUnitProgress(data?.grammar?.[l.tag]));
  const finished = mixed.length > 0 && !next;
  const scores = mixed.map((m) => unitStats(m, data?.grammar?.[m.tag]));
  const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0);
  const topics = suggestedTopics(units, mixed, data?.grammar).slice(0, 3);
  return (
    <Layout howto={finished ? undefined : t('land.howto') /* the page already asks for sign-in */} className="app--landing">
      <section className="landing">
        <div className="landing__card">
          <Logo big />
          {finished && (
            <>
              <h1 className="landing__done">
                {t('land.done_title', { fixed: sum(scores.map((s) => s.bestFixed)), total: sum(scores.map((s) => s.errorsTotal)) })}
              </h1>
              {topics.length > 0 ? (
                <div className="landing__topics">
                  <p>{t('land.done_topics')}</p>
                  <ul>
                    {topics.map((u) => (
                      <li key={u.tag} className="chip">{u.name}</li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="landing__desc">{t('land.done_perfect')}</p>
              )}
            </>
          )}
          <p className="landing__desc">
            {finished ? t('land.done_text', { topics: units.length, drills: sum(units.map((u) => u.drills.length)) }) : t('land.description')}
          </p>
          {finished && <p className="landing__free">{t('land.done_free')}</p>}
          {next && (
            <div className="landing__try">
              <button type="button" className="btn btn--primary btn--xl landing__start" onClick={() => navigate(unitPath(next.slug, 'drill'))}>
                {t(started ? 'land.continue' : 'land.try')} <IconArrowRight size={20} />
              </button>
              <p>{t('land.try_note')}</p>
            </div>
          )}
          {next && FIREBASE_READY && <p className="landing__or">{t('land.or')}</p>}
          {FIREBASE_READY ? (
            <button type="button" className="btn btn--google" onClick={() => void signIn()}>
              <GoogleG />
              <span>{t('land.signin')}</span>
            </button>
          ) : (
            <p className="landing__error" role="alert">{t('err.setup')}</p>
          )}
          {finished && <p className="landing__note">{t('land.done_note')}</p>}
          {error && (
            <p className="landing__error" role="alert">
              {t('land.signin_failed')}
            </p>
          )}
          <Link to="/privacy" className="landing__privacy">
            {t('land.privacy')}
          </Link>
        </div>
      </section>
    </Layout>
  );
}
