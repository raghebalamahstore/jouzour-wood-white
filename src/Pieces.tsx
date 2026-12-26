import { Product, sections } from '../shared/shop';
import { Grid } from './Card';
import { usePage } from './page';

export function Pieces({ products }: { products: Product[] }) {
  const { t, to } = usePage();
  const show = new URLSearchParams(location.search).get('show');
  const chosen = sections.find((s) => s.id === show);
  const list = (chosen ? [chosen] : sections).filter((s) => products.some((p) => s.types.includes(p.type as never)));

  return (
    <div className="wrap pt-6 md:pt-10">
      <h1 className="text-4xl md:text-6xl">{chosen ? t.sections[chosen.id].name : t.pieces}</h1>
      <nav aria-label={t.show} className="mt-6 flex flex-wrap gap-2">
        <a className="choice" href={to('/pieces')} aria-current={chosen ? undefined : 'page'}>
          {t.all}
        </a>
        {sections.map(({ id }) => (
          <a
            key={id}
            className="choice"
            href={`${to('/pieces')}?show=${id}`}
            aria-current={chosen?.id === id ? 'page' : undefined}
          >
            {t.sections[id].name}
          </a>
        ))}
      </nav>
      {!list.length && <p className="py-16 text-lg">{t.empty}</p>}
      {list.map(({ id, types }) => (
        <section key={id} className="pt-10 not-last:pb-6" aria-label={t.sections[id].name}>
          {!chosen && <h2 className="text-3xl md:text-4xl">{t.sections[id].name}</h2>}
          <p className="mt-2 mb-6 text-quiet">{t.sections[id].text}</p>
          {types.map((type) => {
            const some = products.filter((p) => p.type === type);
            return (
              some.length > 0 && (
                <div key={type} className="not-last:mb-12">
                  {types.length > 1 && <h3 className="mb-5 text-2xl">{t.types[type]}</h3>}
                  <Grid products={some} />
                </div>
              )
            );
          })}
        </section>
      ))}
    </div>
  );
}
