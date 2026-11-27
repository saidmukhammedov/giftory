import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { usePrefs } from '../i18n';
import { Page, Header } from '../components/Layout';
import { Swatch, Wrapped, tilt } from '../components/Craft';
import { Tag, ItemTile } from '../components/Tag';
import { som } from '../utils';

const DEMO = [['demoHeadphones', 3900000, 'prioHigh'], ['filmCamera', 1450000, 'prioMedium'], ['demoTea', 450000]];

function GroupCard() {
  const { t } = usePrefs();
  const price = 4800000, funded = 2900000;
  return (
    <figure aria-label={t('groupAria')} className="w-full max-w-[380px] justify-self-center">
      <Tag index={1}>
        <div aria-hidden="true" className="contents">
          <ItemTile item={{}} index={1} />
          <div className="flex flex-col gap-1">
            <span className="self-start bg-amber px-3 py-1 text-[13px] font-bold text-on-bright">{t('groupGift')}</span>
            <p className="mt-1 text-xl font-bold leading-tight">{t('demoEspresso')}</p>
            <p className="hand text-2xl text-signal-deep">{som(funded)} / {som(price)}</p>
          </div>
          <div className="bar"><span style={{ '--p': funded / price }} /></div>
          <p className="hand text-lg">{t('chipped', { n: 3 })}</p>
          <span className="btn btn-primary">{t('chipIn', { x: som(250000) })}</span>
        </div>
      </Tag>
    </figure>
  );
}

export default function Landing() {
  const { user, ready } = useAuth();
  const { t } = usePrefs();
  if (ready && user) return <Navigate to="/dashboard" replace />;
  const lead = 'mt-6 max-w-[44ch] text-lg leading-relaxed sm:text-xl';

  return (
    <Page>
      <Header />
      <main id="main" tabIndex={-1} className="outline-none">
        <section className="mx-auto grid max-w-[1376px] items-center gap-12 px-4 pb-24 pt-10 sm:px-8 lg:grid-cols-[1.1fr_.9fr] lg:pt-16">
          <div>
            <h1 className="display text-[clamp(52px,8vw,112px)]">{t('heroTitle')}</h1>
            <p className={lead}>{t('heroSub')}</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link to="/signup" className="btn btn-primary min-h-[58px] px-8 text-lg">{t('create')}</Link>
              <Link to="/login" className="btn btn-outline min-h-[58px] px-7 text-lg">{t('login')}</Link>
            </div>
          </div>
          <div aria-hidden="true" className="relative mx-auto h-[400px] w-full max-w-[520px] sm:h-[540px]">
            <div className="glass-card taped absolute left-0 top-6 w-[58%] p-3 pb-0 sm:p-3.5 sm:pb-0" style={tilt(0)}>
              <Swatch index={0} size={110} className="aspect-square" />
              <p className="hand py-2.5 text-base sm:py-3 sm:text-2xl">{t('noteWish')}</p>
            </div>
            <div className="note absolute right-0 top-0 w-[46%] p-4 sm:p-5" style={{ rotate: '5deg' }}>
              <p className="hand text-[clamp(30px,3.6vw,48px)] leading-none text-signal-deep">{t('demoDays', { n: 15 })}</p>
              <p className="hand mt-2 text-sm leading-snug sm:text-lg">{t('demoUntil')}</p>
            </div>
            <div className="absolute bottom-10 right-[6%] w-[34%]" style={{ rotate: '-10deg' }}>
              <Wrapped className="aspect-square shadow-[0_18px_30px_-12px_var(--color-drop)]" />
              <p className="hand mt-4 -ml-12 text-sm sm:text-lg">{t('noteWrapped')}</p>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-[1376px] px-4 pb-28 sm:px-8">
          <h2 className="display max-w-[16ch] text-[clamp(36px,5vw,64px)]">{t('ch2Title')}</h2>
          <p className={lead}>{t('ch2Text')}</p>
          <div aria-hidden="true" className="mt-14 grid gap-x-10 gap-y-14 md:grid-cols-3">
            {DEMO.map(([key, price, prio], i) => (
              <Tag key={key} index={i}>
                <ItemTile item={{}} index={i} wrapped={!prio} />
                <div>
                  <p className="text-xl font-bold leading-tight">{t(key)}</p>
                  <p className="hand text-2xl text-signal-deep">{som(price)} {t('som')}</p>
                  {prio && <p className="mt-1 text-sm font-semibold text-mute">{t(prio)}</p>}
                </div>
                {prio ? <span className="btn btn-primary">{t('reserve')}</span> : <p className="hand flex min-h-[52px] items-center justify-center text-center text-lg shadow-[inset_0_0_0_2px_var(--color-edge)]">{t('noteWrapped')}</p>}
              </Tag>
            ))}
          </div>
          <div className="mt-16 grid gap-10 md:grid-cols-2">
            <div>
              <h3 className="display text-[clamp(26px,3vw,36px)]">{t('ch1Title')}</h3>
              <p className="mt-3 max-w-[44ch] text-lg leading-relaxed text-mute">{t('ch1Text')}</p>
            </div>
            <div>
              <h3 className="display text-[clamp(26px,3vw,36px)]">{t('ch3Title')}</h3>
              <p className="mt-3 max-w-[44ch] text-lg leading-relaxed text-mute">{t('ch3Text')}</p>
            </div>
          </div>
        </section>

        <section className="note">
          <div className="mx-auto grid max-w-[1376px] items-center gap-16 px-4 py-24 sm:px-8 sm:py-28 md:grid-cols-[1.1fr_1fr]">
            <div>
              <h2 className="display max-w-[12ch] text-[clamp(40px,5.4vw,80px)]">{t('groupTitle')}</h2>
              <p className={lead}>{t('groupText')}</p>
            </div>
            <GroupCard />
          </div>
        </section>

        <section className="mx-auto flex max-w-[1376px] flex-col items-start px-4 py-28 sm:px-8 sm:py-32">
          <h2 className="display max-w-[14ch] text-[clamp(40px,6vw,88px)]">{t('ctaTitle')}</h2>
          <p className={lead}>{t('ctaText')}</p>
          <Link to="/signup" className="btn btn-primary mt-9 min-h-[58px] px-9 text-lg">{t('create')}</Link>
        </section>
      </main>
    </Page>
  );
}
