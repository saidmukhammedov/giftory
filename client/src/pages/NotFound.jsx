import { Link } from 'react-router-dom';
import { useT } from '../i18n';
import { Page, Header } from '../components/Layout';
import { Wrapped } from '../components/Craft';

export default function NotFound() {
  const t = useT();
  return (
    <Page>
      <Header />
      <main id="main" tabIndex={-1} className="outline-none mx-auto flex max-w-[1376px] flex-col items-start gap-6 px-4 py-28 sm:px-8">
        <Wrapped className="size-28 rotate-[-8deg] shadow-[0_18px_30px_-12px_var(--color-drop)]" />
        <h1 className="display text-[clamp(56px,9vw,140px)]">{t('notFoundTitle')}</h1>
        <p className="text-lg text-mute">{t('notFoundText')}</p>
        <Link to="/" className="btn btn-primary">{t('goHome')}</Link>
      </main>
    </Page>
  );
}
