import { Gift } from './Icons';

export const TINTS = ['var(--color-amber)', 'var(--color-sky)', 'var(--color-leaf)', 'var(--color-blush)'];

export const Swatch = ({ index = 0, size = 84, className = '' }) => (
  <div aria-hidden="true" className={`grid place-items-center text-on-bright ${className}`} style={{ background: TINTS[index % TINTS.length] }}>
    <Gift size={size} />
  </div>
);

export const Wrapped = ({ className = '' }) => <div aria-hidden="true" className={`wrap-paper ${className}`} />;

const TILT = ['-1.2deg', '.9deg', '-.5deg', '1.3deg'];
export const tilt = (i = 0) => ({ rotate: TILT[i % TILT.length], '--tape': TILT[(i + 1) % TILT.length] });
