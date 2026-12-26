import { useEffect, useState } from 'react';
import { inLanguage, Product } from '../shared/shop';
import { priceText } from './Card';
import { usePage } from './page';
import { Rings } from './Rings';

const calm = () => Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

// The opening: the trunk ring lamp is off, then it lights up the whole page
export function Hero({ products }: { products: Product[] }) {
  const { language, info, t, to } = usePage();
  const [lit, setLit] = useState(calm);
  useEffect(() => {
    if (calm()) return;
    const timer = setTimeout(() => setLit(true), 1100);
    return () => clearTimeout(timer);
  }, []);

  const headline = inLanguage(info.headline, language);
  const lamp = products.find((p) => p.id === 'ring-lamp' && p.state === 'available');
  const price = lamp && priceText(lamp);
  return (
    <section className={`hero ${lit ? 'lit' : ''}`}>
      <div className="hero-back" aria-hidden="true">
        <div className="glow" />
        <Rings />
      </div>
      <div className="wrap">
        <div className="hero-text">
          {/* The shop writes the headline. A long one needs smaller letters */}
          <h1 className={headline.length > 32 ? 'text-4xl lg:text-6xl' : 'text-5xl md:text-6xl lg:text-8xl'}>
            {headline}
          </h1>
          <p className="mt-4 max-w-md text-lg md:text-xl">{inLanguage(info.lead, language)}</p>
          <a className="button mt-6" href={to('/pieces')}>
            {t.seePieces}
          </a>
        </div>
      </div>
      <div className="hero-lamp">
        <img src="/cut/ring-off.webp" width="685" height="762" alt={t.heroLabel} fetchPriority="high" />
        <img src="/cut/ring-on.webp" width="685" height="762" alt="" className="on" fetchPriority="high" />
      </div>
      <div className="hero-foot">
        <button type="button" className="switch" onClick={() => setLit(!lit)}>
          <span className="switch-knob" aria-hidden="true" />
          {lit ? t.lightOff : t.lightOn}
        </button>
        {lamp && (
          <a className="link" href={to(`/pieces/${lamp.id}`)}>
            {inLanguage(lamp.name, language)}
            {price && (
              <bdi dir="ltr" className="ms-2">
                {price}
              </bdi>
            )}
          </a>
        )}
      </div>
    </section>
  );
}
