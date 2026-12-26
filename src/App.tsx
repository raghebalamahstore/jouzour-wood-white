import { lazy, ReactNode, Suspense, useCallback, useEffect, useState } from 'react';
import type { Route } from '../shared/route';
import { address, Product, shop } from '../shared/shop';
import { Contact, Home } from './Home';
import { Logo } from './Logo';
import { LanguageContext, usePage } from './page';
import { Piece } from './Piece';
import { Pieces } from './Pieces';

const Admin = lazy(() => import('./Admin'));

export function App({ route, first }: { route: Route; first: Product[] | null }) {
  const [products, setProducts] = useState(first);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    setFailed(false);
    try {
      const answer = await fetch('/api/products');
      if (!answer.ok) throw new Error();
      setProducts((await answer.json()) as Product[]);
    } catch {
      setFailed(true);
    }
  }, []);
  // The page normally brings the list with it
  useEffect(() => {
    if (!first) void load();
  }, [first, load]);

  return (
    <LanguageContext value={route.language}>
      <Shell route={route}>
        <Page route={route} products={products} failed={failed} load={load} />
      </Shell>
    </LanguageContext>
  );
}

type PageProps = { route: Route; products: Product[] | null; failed: boolean; load: () => Promise<void> };
function Page({ route, products, failed, load }: PageProps) {
  const { t, to } = usePage();
  if (route.page !== 'missing') {
    if (failed && !products)
      return (
        <div className="wrap py-24" role="alert">
          <p className="mb-6 text-2xl">{t.failed}</p>
          <button type="button" className="button" onClick={load}>
            {t.retry}
          </button>
        </div>
      );
    if (!products) return <p className="wrap py-24 text-quiet">{t.loading}</p>;
    if (route.page === 'home') return <Home products={products} />;
    if (route.page === 'pieces') return <Pieces products={products} />;
    if (route.page === 'admin')
      return (
        <Suspense fallback={<p className="wrap py-24 text-quiet">{t.loading}</p>}>
          <Admin products={products} reload={load} />
        </Suspense>
      );
    const product = products.find((p) => p.id === route.id);
    if (product) return <Piece product={product} products={products} />;
  }
  return (
    <div className="wrap py-24">
      <h1 className="text-4xl md:text-6xl">{t.missing}</h1>
      <p className="mt-4 mb-6 text-lg text-quiet">{t.missingText}</p>
      <a className="button" href={to('/pieces')}>
        {t.seePieces}
      </a>
    </div>
  );
}

function Shell({ route, children }: { route: Route; children: ReactNode }) {
  const { language, t, to } = usePage();
  const other = language === 'ar' ? 'en' : 'ar';
  const link =
    'flex min-h-11 items-center font-medium underline-offset-8 hover:underline aria-[current]:underline decoration-2';
  const query = route.page === 'pieces' ? location.search : '';
  return (
    <>
      <a href="#main" className="button absolute start-2 -top-24 z-10 focus:top-2">
        {t.skip}
      </a>
      <header className="wrap flex flex-wrap items-center gap-x-6 pt-3">
        <a href={to('/')} className="me-auto flex items-center gap-3" aria-label={shop.name[language]}>
          <Logo small className="size-14" />
          <span className="font-display text-2xl leading-tight font-bold">{shop.name[language]}</span>
        </a>
        <nav aria-label={t.menu} className="flex gap-x-6 max-sm:order-last max-sm:w-full">
          <a className={link} href={to('/pieces')} aria-current={route.page === 'pieces' ? 'page' : undefined}>
            {t.pieces}
          </a>
          <a className={link} href={`${to('/')}#about`}>
            {t.about}
          </a>
          <a className={link} href="#contact">
            {t.contact}
          </a>
        </nav>
        <a className={link} href={address(other, route.path) + query} lang={other} hrefLang={other}>
          {t.other}
        </a>
      </header>
      <main id="main" tabIndex={-1} className="overflow-x-clip outline-none">
        {children}
      </main>
      <footer className={`border-t border-line ${route.page === 'home' ? '' : 'mt-16'}`}>
        {route.page !== 'admin' && <Contact />}
        <div className="wrap flex items-center gap-4 pb-10 max-sm:flex-col">
          <Logo className="size-28" />
          <p className="text-sm text-quiet">
            {shop.name[language]}
            <br />
            {shop.place[language]}
          </p>
        </div>
      </footer>
    </>
  );
}
