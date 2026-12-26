import { inLanguage, money, Product } from '../shared/shop';
import { usePage } from './page';

export function Tags({ product }: { product: Product }) {
  const { t } = usePage();
  if (product.state !== 'available')
    return (
      <span className="rounded-xs bg-ink px-2.5 py-0.5 text-sm font-semibold text-white">
        {t.states[product.state]}
      </span>
    );
  return null;
}

export const priceText = (product: Product) => {
  const prices = [product.price, product.twoSizes ? product.priceLarge : null].filter((p) => p !== null);
  return prices.map(money).join(' / ');
};

export function Card({ product, big = false }: { product: Product; big?: boolean }) {
  const { language, to } = usePage();
  const price = priceText(product);
  return (
    <a href={to(`/pieces/${product.id}`)} className="group block">
      <span className={`photo aspect-3/4 ${product.state === 'available' ? '' : 'gone'}`}>
        <img
          src={product.photo}
          alt=""
          loading="lazy"
          style={{ objectPosition: `${product.focus}% 50%`, viewTransitionName: `piece-${product.id}` }}
        />
        <span className="absolute start-2.5 top-2.5 z-1 flex">
          <Tags product={product} />
        </span>
      </span>
      <h3 className={`mt-3 group-hover:underline ${big ? 'text-2xl' : 'text-lg'}`}>
        {inLanguage(product.name, language)}
      </h3>
      {price && (
        <p dir="ltr" className="text-start font-medium rtl:text-end">
          {price}
        </p>
      )}
    </a>
  );
}

export function Grid({ products, row = false }: { products: Product[]; row?: boolean }) {
  return (
    <ul
      className={`grid grid-cols-2 gap-x-4 gap-y-8 md:gap-x-6 ${row ? 'md:grid-cols-4' : 'md:grid-cols-3 lg:grid-cols-4'}`}
    >
      {products.map((product) => (
        <li key={product.id}>
          <Card product={product} />
        </li>
      ))}
    </ul>
  );
}
