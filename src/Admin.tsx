import { FormEvent, ReactNode, useEffect, useRef, useState } from 'react';
import { inLanguage, Product, states, types } from '../shared/shop';
import { usePage } from './page';
import { priceText } from './Card';
import { shrink } from './shrink';

// Returns nothing when it worked, or the name of the problem
async function send(method: string, path: string, body: unknown = {}): Promise<string | null> {
  try {
    const answer = await fetch(`/api/admin/${path}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: method === 'GET' ? undefined : JSON.stringify(body),
    });
    if (answer.ok) return null;
    return ((await answer.json()) as { error?: string }).error ?? 'other';
  } catch {
    return 'other';
  }
}

type Props = { products: Product[]; reload: () => Promise<void> };

export default function Admin({ products, reload }: Props) {
  const { language, t } = usePage();
  const [inside, setInside] = useState<boolean | null>(null);
  const [open, setOpen] = useState<Product | 'new' | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');

  useEffect(() => {
    void send('GET', 'me').then((problem) => setInside(!problem));
  }, []);

  const explain = (problem: string) => t.admin.errors[problem] ?? t.admin.errors.other;
  async function act(method: string, path: string, body?: unknown) {
    setNote('');
    const problem = await send(method, path, body);
    if (problem === 'signin') setInside(false);
    setError(problem ? explain(problem) : '');
    if (!problem) {
      await reload();
      setNote(t.admin.saved);
    }
    return problem;
  }

  if (inside === null) return <p className="wrap py-24 text-quiet">{t.loading}</p>;
  if (!inside)
    return (
      <SignIn
        note={error}
        explain={explain}
        onIn={() => {
          setError('');
          setInside(true);
        }}
      />
    );
  if (open)
    return (
      <Editor
        product={open === 'new' ? null : open}
        explain={explain}
        onSave={(body) =>
          act(open === 'new' ? 'POST' : 'PUT', open === 'new' ? 'products' : `products/${open.id}`, body)
        }
        onClose={() => {
          setOpen(null);
          setError('');
        }}
      />
    );

  return (
    <div className="wrap pt-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-4xl">{t.admin.title}</h1>
        <div className="flex gap-3">
          <button type="button" className="button" onClick={() => setOpen('new')}>
            {t.admin.add}
          </button>
          <button type="button" className="link" onClick={() => send('POST', 'logout').then(() => setInside(false))}>
            {t.admin.signOut}
          </button>
        </div>
      </div>
      <p className="mt-3 min-h-7 font-semibold text-leaf" role="status">
        {note}
      </p>
      <Problem>{error}</Problem>
      {!products.length && <p className="py-10">{t.empty}</p>}
      <ul className="divide-y divide-line border-y border-line">
        {products.map((product) => {
          const name = inLanguage(product.name, language);
          return (
            <li
              key={product.id}
              className="grid grid-cols-[4.5rem_1fr] items-center gap-x-4 gap-y-3 py-4 md:grid-cols-[4.5rem_1fr_auto_auto]"
            >
              <img src={product.photo} alt="" loading="lazy" className="aspect-3/4 w-full rounded object-cover" />
              <div className="min-w-0">
                <h2 className="text-xl wrap-break-word">{name}</h2>
                <p className="text-sm text-quiet">
                  {t.admin.typeNames[product.type] ?? t.types[product.type]}{' '}
                  <bdi dir="ltr" className="ms-2">
                    {priceText(product)}
                  </bdi>
                </p>
              </div>
              <div role="group" aria-label={`${t.admin.state}: ${name}`} className="flex gap-1.5 max-md:col-span-2">
                {states.map((state) => (
                  <button
                    key={state}
                    type="button"
                    className="choice px-3! text-sm max-md:flex-1"
                    aria-pressed={product.state === state}
                    onClick={() => product.state !== state && act('PUT', `products/${product.id}/state`, { state })}
                  >
                    {t.states[state]}
                  </button>
                ))}
              </div>
              <div className="flex justify-end gap-5 max-md:col-span-2">
                <button type="button" className="link" onClick={() => setOpen(product)}>
                  {t.admin.edit}
                </button>
                <button type="button" className="link text-quiet!" onClick={() => setAsking(product.id)}>
                  {t.admin.remove}
                </button>
              </div>
              {asking === product.id && (
                <div
                  role="alertdialog"
                  aria-label={t.admin.remove}
                  className="col-span-full flex flex-wrap items-center gap-3 rounded bg-tint p-4"
                >
                  <p className="me-auto">{t.admin.removeAsk(name)}</p>
                  <button
                    type="button"
                    className="button border-danger! bg-danger!"
                    onClick={() => act('DELETE', `products/${product.id}`).then(() => setAsking(null))}
                  >
                    {t.admin.removeYes}
                  </button>
                  <button type="button" autoFocus className="button second" onClick={() => setAsking(null)}>
                    {t.admin.cancel}
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Problem({ children }: { children: ReactNode }) {
  return children ? (
    <p role="alert" className="mb-4 font-semibold text-danger">
      {children}
    </p>
  ) : null;
}

function SignIn({ note, explain, onIn }: { note: string; explain: (problem: string) => string; onIn: () => void }) {
  const { t } = usePage();
  const [error, setError] = useState(note);
  const [seen, setSeen] = useState(false);
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    const problem = await send('POST', 'login', { password: new FormData(event.currentTarget).get('password') });
    setBusy(false);
    if (problem) setError(explain(problem));
    else onIn();
  }
  return (
    <form onSubmit={submit} className="wrap grid max-w-md! gap-4 pt-12">
      <h1 className="text-4xl">{t.admin.title}</h1>
      <label className="grid gap-1.5 font-medium">
        {t.admin.password}
        <input
          className="field"
          name="password"
          type={seen ? 'text' : 'password'}
          autoComplete="current-password"
          autoCapitalize="none"
          spellCheck={false}
          dir="ltr"
          required
        />
      </label>
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" className="size-5 accent-leaf" checked={seen} onChange={() => setSeen(!seen)} />
        {t.admin.showPassword}
      </label>
      <Problem>{error}</Problem>
      <button className="button" aria-busy={busy}>
        {t.admin.signIn}
      </button>
    </form>
  );
}

const arabicDigits = (text: string) =>
  text
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[٫,]/g, '.')
    .replace(/[$\s]/g, '');
// null: empty. undefined: not a price
function cents(text: string): number | null | undefined {
  const clean = arabicDigits(text);
  if (!clean) return null;
  return /^\d{1,6}(\.\d{1,2})?$/.test(clean) && Number(clean) > 0 ? Math.round(Number(clean) * 100) : undefined;
}
const dollars = (price: number | null) => (price === null ? '' : String(price / 100));

type EditorProps = {
  product: Product | null;
  explain: (problem: string) => string;
  onSave: (body: unknown) => Promise<string | null>;
  onClose: () => void;
};
function Editor({ product, explain, onSave, onClose }: EditorProps) {
  const { t } = usePage();
  const [form, setForm] = useState({
    nameAr: product?.name.ar ?? '',
    nameEn: product?.name.en ?? '',
    textAr: product?.text.ar ?? '',
    textEn: product?.text.en ?? '',
    type: product?.type ?? types[0],
    state: product?.state ?? states[0],
    // Lamps are made once
    kind: product ? product.kind : ('one' as Product['kind']),
    twoSizes: product?.twoSizes ?? false,
    price: dollars(product?.price ?? null),
    priceLarge: dollars(product?.priceLarge ?? null),
    photo: product?.photo ?? '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    scrollTo(0, 0);
    title.current?.focus();
  }, []);

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((before) => ({ ...before, [key]: value }));
    setError('');
  };
  async function choosePhoto(file?: File) {
    if (!file) return;
    try {
      set('photo', await shrink(file));
    } catch {
      setError(explain('photo'));
    }
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const price = cents(form.price);
    const priceLarge = form.twoSizes ? cents(form.priceLarge) : null;
    if (!form.photo) return setError(explain('photo'));
    if (!form.nameAr.trim() && !form.nameEn.trim()) return setError(explain('name'));
    if (price === undefined || priceLarge === undefined) return setError(explain('price'));
    setBusy(true);
    const problem = await onSave({
      name: { ar: form.nameAr, en: form.nameEn },
      text: { ar: form.textAr, en: form.textEn },
      type: form.type,
      state: form.state,
      kind: form.kind,
      twoSizes: form.twoSizes,
      price,
      priceLarge,
      photo: form.photo,
      // A new photo is shown from its middle
      focus: product && form.photo === product.photo ? product.focus : 50,
    });
    setBusy(false);
    if (problem) setError(explain(problem));
    else onClose();
  }

  const text = (key: 'nameAr' | 'nameEn' | 'price' | 'priceLarge', label: string, more = {}) => (
    <label className="grid gap-1.5 font-medium">
      {label}
      <input className="field font-normal" value={form[key]} onChange={(e) => set(key, e.target.value)} {...more} />
    </label>
  );
  const long = (key: 'textAr' | 'textEn', label: string, dir: string) => (
    <label className="grid gap-1.5 font-medium">
      {label}
      <textarea
        className="field min-h-24 font-normal"
        maxLength={600}
        dir={dir}
        value={form[key]}
        onChange={(e) => set(key, e.target.value)}
      />
    </label>
  );
  function choices<T extends string>(label: string, options: [T, string][], value: T, onPick: (value: T) => void) {
    return (
      <fieldset>
        <legend className="mb-1.5 font-medium">{label}</legend>
        <div className="flex flex-wrap gap-2">
          {options.map(([key, name]) => (
            <label key={key} className="choice cursor-pointer">
              <input
                type="radio"
                className="sr-only"
                name={label}
                checked={value === key}
                onChange={() => onPick(key)}
              />
              {name}
            </label>
          ))}
        </div>
      </fieldset>
    );
  }

  return (
    <form onSubmit={submit} className="wrap grid max-w-xl! gap-6 pt-6">
      <h1 ref={title} tabIndex={-1} className="text-4xl outline-none">
        {product ? t.admin.edit : t.admin.newTitle}
      </h1>
      <div className="grid grid-cols-[8rem_1fr] items-center gap-4">
        <span className="photo aspect-3/4">{form.photo && <img src={form.photo} alt="" />}</span>
        <label className="button second cursor-pointer justify-self-start has-focus-visible:outline-3">
          {form.photo ? t.admin.changePhoto : t.admin.choosePhoto}
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => choosePhoto(e.target.files?.[0])} />
        </label>
      </div>
      {text('nameAr', t.admin.nameAr, { dir: 'rtl', maxLength: 100 })}
      {text('nameEn', t.admin.nameEn, { dir: 'ltr', maxLength: 100 })}
      {choices(
        t.admin.type,
        types.map((key) => [key, t.admin.typeNames[key] ?? t.types[key]]),
        form.type,
        (type) =>
          setForm((before) => ({ ...before, type, kind: type === 'lamp' ? 'one' : null, twoSizes: type === 'board' })),
      )}
      {choices(
        t.admin.state,
        states.map((key) => [key, t.states[key]]),
        form.state,
        (state) => set('state', state),
      )}
      {choices(
        t.admin.kind,
        Object.entries(t.admin.kinds) as [keyof typeof t.admin.kinds, string][],
        form.kind ?? 'unknown',
        (kind) => set('kind', kind === 'unknown' ? null : kind),
      )}
      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          className="size-5 accent-leaf"
          checked={form.twoSizes}
          onChange={() => set('twoSizes', !form.twoSizes)}
        />
        {t.admin.twoSizes}
      </label>
      <div className="grid gap-3">
        {text('price', form.twoSizes ? t.admin.priceSmall : t.admin.price, { inputMode: 'decimal', dir: 'ltr' })}
        {form.twoSizes && text('priceLarge', t.admin.priceLarge, { inputMode: 'decimal', dir: 'ltr' })}
        <p className="text-sm text-quiet">{t.admin.priceHint}</p>
      </div>
      {long('textAr', t.admin.textAr, 'rtl')}
      {long('textEn', t.admin.textEn, 'ltr')}
      <Problem>{error}</Problem>
      <div className="flex gap-3">
        <button className="button" aria-busy={busy}>
          {busy ? t.admin.saving : t.admin.save}
        </button>
        <button type="button" className="button second" onClick={onClose}>
          {t.admin.cancel}
        </button>
      </div>
    </form>
  );
}
