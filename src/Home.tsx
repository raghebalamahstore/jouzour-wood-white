import { Product, SectionId, sections, shop, whatsapp } from '../shared/shop';
import { Card, Grid } from './Card';
import { roots } from './drawings';
import { Lamp } from './Lamp';
import { usePage } from './page';

const widths = [5, 2.6, 1.3];

export function Home({ products }: { products: Product[] }) {
  const { t, to } = usePage();
  const of = (type: Product['type']) => {
    const list = products.filter((p) => p.type === type);
    // What people can still buy comes first
    return [...list.filter((p) => p.state === 'available'), ...list.filter((p) => p.state !== 'available')];
  };
  const lamps = of('lamp');
  const boards = of('board');
  const knives = of('knives');
  const all = (id: SectionId, count: number) => (
    <a className="link" href={to('/pieces') + `?show=${id}`}>
      {t.seeAll(count)}
    </a>
  );

  return (
    <>
      <section className="wrap grid items-center gap-4 pt-6 md:grid-cols-2 md:pt-10">
        <div className="z-1">
          <h1 className="text-4xl lg:text-6xl">{t.headline}</h1>
          <p className="mt-4 max-w-md text-lg text-quiet">{t.lead}</p>
          <a className="button mt-6" href={to('/pieces')}>
            {t.seePieces}
          </a>
        </div>
        <Lamp t={t} />
      </section>

      {lamps.length > 0 && (
        <section className="wrap pt-16 md:pt-24" aria-labelledby="lamps">
          <SectionHead id="lamps">{all('lamps', lamps.length)}</SectionHead>
          <div className="grid gap-x-6 gap-y-8 md:grid-cols-2">
            <Card product={lamps[0]} big />
            <ul className="grid grid-cols-2 content-between gap-x-4 gap-y-8 md:gap-x-6">
              {lamps.slice(1, 5).map((product) => (
                <li key={product.id}>
                  <Card product={product} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {boards.length + knives.length > 0 && (
        <section className="mt-16 bg-tint py-16 md:mt-24 md:py-24" aria-labelledby="kitchen">
          <div className="wrap">
            <SectionHead id="kitchen">{all('kitchen', boards.length + knives.length)}</SectionHead>
            {boards.length > 0 && <h3 className="mb-5 text-2xl">{t.types.board}</h3>}
            <Grid products={boards.slice(0, 4)} row />
            {knives.length > 0 && <h3 className="mt-12 mb-5 text-2xl">{t.types.knives}</h3>}
            <Grid products={knives.slice(0, 4)} row />
          </div>
        </section>
      )}

      <div className="wrap grid gap-x-6 gap-y-16 pt-16 md:grid-cols-3 md:pt-24">
        {(['clocks', 'decor', 'rackets'] as const).map((id) => {
          const list = sections.find((s) => s.id === id)!.types.flatMap(of);
          return (
            list.length > 0 && (
              <section key={id} aria-labelledby={id} className="grid content-start">
                <h2 id={id} className="text-3xl">
                  {t.sections[id].name}
                </h2>
                <p className="mt-2 mb-5 text-quiet">{t.sections[id].text}</p>
                <Card product={list[0]} />
                {list.length > 1 && <p className="mt-1">{all(id, list.length)}</p>}
              </section>
            )
          );
        })}
      </div>

      <section className="wrap pt-16 md:pt-24" aria-labelledby="how">
        <h2 id="how" className="text-3xl md:text-5xl">
          {t.howTitle}
        </h2>
        <ol className="mt-8 grid gap-6 md:grid-cols-3">
          {t.how.map((step, i) => (
            <li key={step.name} className="grid grid-cols-[auto_1fr] gap-x-4 border-t-2 border-ink pt-4">
              <span className="font-display text-4xl leading-none font-bold text-leaf" aria-hidden="true">
                {i + 1}
              </span>
              <div>
                <h3 className="text-xl">{step.name}</h3>
                <p className="mt-1 text-quiet">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section id="about" className="pt-16 text-center md:pt-24" aria-labelledby="roots">
        <div className="wrap">
          <h2 id="roots" className="mx-auto max-w-2xl text-3xl md:text-5xl">
            {t.rootsTitle}
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-lg text-quiet">{t.roots}</p>
        </div>
        <div className="roots mt-10 overflow-hidden border-t-4 border-ink">
          <svg
            viewBox="-105 0 1210 479"
            className="mx-auto w-full max-w-6xl max-md:w-[150%] max-md:max-w-none max-md:-ms-[25%]"
            aria-hidden="true"
          >
            {roots.map((d, i) => (
              <path key={i} d={d} pathLength={1} strokeWidth={widths[i]} className="root" />
            ))}
          </svg>
        </div>
      </section>
    </>
  );
}

function SectionHead({ id, children }: { id: SectionId; children?: React.ReactNode }) {
  const { t } = usePage();
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
      <div>
        <h2 id={id} className="text-3xl md:text-5xl">
          {t.sections[id].name}
        </h2>
        <p className="mt-2 max-w-md text-quiet">{t.sections[id].text}</p>
      </div>
      {children}
    </div>
  );
}

export function Contact() {
  const { language, t } = usePage();
  const link = 'underline decoration-1 underline-offset-4 hover:decoration-2';
  return (
    <section id="contact" className="wrap grid gap-8 py-16 md:grid-cols-2 md:py-20" aria-labelledby="ask">
      <div>
        <h2 id="ask" className="text-3xl md:text-5xl">
          {t.contactTitle}
        </h2>
        <a className="button mt-6" href={whatsapp(t.hello)} target="_blank" rel="noopener">
          {t.chat}
        </a>
      </div>
      <ul className="grid content-start gap-4 text-lg">
        <li>
          <a className={link} href={`tel:${shop.phone.replace(/ /g, '')}`} aria-label={`${t.call}: ${shop.phone}`}>
            <bdi dir="ltr">{shop.phone}</bdi>
          </a>
        </li>
        <li>
          <a className={link} href={`https://www.instagram.com/${shop.instagram}/`} target="_blank" rel="noopener">
            <bdi dir="ltr">@{shop.instagram}</bdi>
          </a>
        </li>
        <li>
          {shop.place[language]}
          <br />
          <a className={`${link} text-base`} href={shop.map} target="_blank" rel="noopener">
            {t.mapLink}
          </a>
        </li>
      </ul>
    </section>
  );
}
