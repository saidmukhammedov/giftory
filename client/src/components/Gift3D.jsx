export const GIFT_COLORS = [
  ['var(--color-cobalt)', 'var(--color-sun)'],
  ['var(--color-signal)', 'var(--color-cream)'],
  ['var(--color-mint)', 'var(--color-on-bright)'],
  ['var(--color-pink)', 'var(--color-sun)'],
  ['var(--color-sun)', 'var(--color-cobalt)'],
  ['var(--color-lime)', 'var(--color-on-bright)'],
];

export const TAKEN = ['var(--color-on-bright)', 'var(--color-signal)'];

export default function Gift3D({ size = 120, colors = GIFT_COLORS[0], open, lift, className = '' }) {
  const [c, r] = colors;
  return (
    <div aria-hidden="true" className={`g3 ${open ? 'g3-open' : ''} ${lift ? 'g3-lift' : ''} ${className}`} style={{ '--s': `${size}px`, '--c': c, '--r': r }}>
      <span className="g3-shadow" />
      <div className="g3-obj">
        <div className="g3-part g3-box"><i className="f" /><i className="s" /></div>
        <div className="g3-part g3-lid">
          <i className="f" /><i className="s" /><i className="t" />
        </div>
      </div>
      <div className="g3-bow"><b /><b /></div>
    </div>
  );
}
