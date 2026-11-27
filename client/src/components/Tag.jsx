import { Swatch, Wrapped, tilt } from './Craft';

export function Tag({ index = 0, className = '', children }) {
  return (
    <div className={`glass-card taped flex flex-col gap-3.5 p-3.5 pb-5 ${className}`} style={tilt(index)}>
      {children}
    </div>
  );
}

export function Photo({ src, className = 'relative' }) {
  return (
    <div className={`isolate overflow-hidden bg-sheet ${className}`}>
      <img src={src} alt="" aria-hidden="true" loading="lazy" decoding="async" className="absolute inset-0 size-full scale-125 object-cover opacity-70 blur-xl" />
      <img src={src} alt="" className="relative size-full object-contain" loading="lazy" decoding="async" />
    </div>
  );
}

export function ItemTile({ item, index = 0, wrapped, hideImage, className = 'aspect-[4/3]' }) {
  const showPhoto = item.image && !hideImage && !wrapped;
  return (
    <div className={`relative overflow-hidden ${className}`}>
      {showPhoto ? <Photo src={item.image} className="absolute inset-0" /> : wrapped ? <Wrapped className="absolute inset-0" /> : <Swatch index={index} className="absolute inset-0" />}
    </div>
  );
}
