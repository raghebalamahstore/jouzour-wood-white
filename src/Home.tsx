import { Catalog, inLanguage, Product, Section, sections, shop, whatsapp } from '../shared/shop';
import { Card, Grid } from './Card';
import { roots } from './drawings';
import { Lamp } from './Lamp';
import { usePage } from './page';

const widths = [5, 2.6, 1.3];

// What people can still buy comes first
const sorted = (list: Product[]) => [
  ...list.filter((p) => p.state === 'available'),
  ...list.filter((p) => p.state !== 'available'),
];

export function Home({ products, categories }: Catalog) {
  const { language, t, to } = usePage();
  const filled = sections(categories)
    .map((section) => ({
      ...section,
      pieces: section.ids.flatMap((id) => sorted(products.filter((p) => p.type === id))),
    }))
    .filter((section) => section.pieces.length > 0);
  // The first one is big, the second one has rows, and the others stand side by side
  const [first, second, ...others] = filled;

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

      {first && (
        <section className="wrap pt-16 md:pt-24" aria-labelledby={first.category.id}>
          <SectionHead section={first} count={first.pieces.length} />
          <div className="grid gap-x-6 gap-y-8 md:grid-cols-2">
            <Card product={first.pieces[0]} big />
            <ul className="grid grid-cols-2 content-between gap-x-4 gap-y-8 md:gap-x-6">
              {first.pieces.slice(1, 5).map((product) => (
                <li key={product.id}>
                  <Card product={product} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {second && (
        <section className="mt-16 bg-tint py-16 md:mt-24 md:py-24" aria-labelledby={second.category.id}>
          <div className="wrap">
            <SectionHead section={second} count={second.pieces.length} />
            {[second.category, ...second.below].map((part) => {
              const some = second.pieces.filter((p) => p.type === part.id);
              return (
                some.length > 0 && (
                  <div key={part.id} className="not-last:mb-12">
                    {part !== second.category && <h3 className="mb-5 text-2xl">{inLanguage(part.name, language)}</h3>}
                    <Grid products={some.slice(0, 4)} row />
                  </div>
                )
              );
            })}
          </div>
        </section>
      )}

      {others.length > 0 && (
        <div className="wrap grid gap-x-6 gap-y-16 pt-16 md:grid-cols-3 md:pt-24">
          {others.map(({ category, pieces }) => (
            <section key={category.id} aria-labelledby={category.id} className="grid content-start">
              <h2 id={category.id} className="text-3xl wrap-break-word">
                {inLanguage(category.name, language)}
              </h2>
              <p className="mt-2 mb-5 text-quiet">{inLanguage(category.text, language)}</p>
              <Card product={pieces[0]} />
              {pieces.length > 1 && (
                <p className="mt-1">
                  <a className="link" href={`${to('/pieces')}?show=${category.id}`}>
                    {t.seeAll(pieces.length)}
                  </a>
                </p>
              )}
            </section>
          ))}
        </div>
      )}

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

function SectionHead({ section: { category }, count }: { section: Section; count: number }) {
  const { language, t, to } = usePage();
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
      <div className="min-w-0">
        <h2 id={category.id} className="text-3xl wrap-break-word md:text-5xl">
          {inLanguage(category.name, language)}
        </h2>
        <p className="mt-2 max-w-md text-quiet">{inLanguage(category.text, language)}</p>
      </div>
      <a className="link" href={`${to('/pieces')}?show=${category.id}`}>
        {t.seeAll(count)}
      </a>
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
