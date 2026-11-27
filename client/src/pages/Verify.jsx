import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import api from '../api';
import { useAuth } from '../auth';
import { useT } from '../i18n';
import { Page, PrefsControls } from '../components/Layout';
import { Logo } from '../components/Icons';

export default function Verify() {
  const t = useT();
  const { user, setUser } = useAuth();
  const verify = useMutation({
    mutationFn: () => api.post('/auth/verify', { token: new URLSearchParams(location.hash.slice(1)).get('token') }).then((r) => r.data),
    onSuccess: () => user && api.get('/auth/me').then((r) => setUser(r.data.user)),
  });
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    verify.mutate();
  }, []);

  return (
    <Page>
      <div className="mx-auto flex min-h-screen max-w-[1240px] flex-col gap-8 px-4 pb-14 pt-7 sm:px-8">
        <header className="flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 no-underline" aria-label={t('home')}>
            <Logo /> <span className="display text-2xl">giftory</span>
          </Link>
          <PrefsControls />
        </header>
        <main id="main" className="grid flex-1 items-center">
          <div className="glass-card flex w-full max-w-[480px] flex-col gap-5 p-7 sm:p-12" aria-live="polite">
            <h1 className="display text-5xl">{t('verifyTitle')}</h1>
            {verify.isPending && <p className="text-lg text-mute">{t('verifying')}</p>}
            {verify.isError && <p role="alert" className="rounded-2xl bg-ink p-3 font-semibold text-paper">{t.error(verify.error)}</p>}
            {verify.isSuccess && <p className="text-lg">{t('verifyOk', { email: verify.data.email })}</p>}
            {!verify.isPending && (
              <Link to={user ? '/profile' : '/login'} className="btn btn-primary self-start">{t(user ? 'profileTitle' : 'login')}</Link>
            )}
          </div>
        </main>
      </div>
    </Page>
  );
}
