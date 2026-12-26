import type { D1Database } from '@cloudflare/workers-types';
import { Both, kinds, Product, states, types } from '../shared/shop';
import { starter } from '../shared/starter';

const columns =
  'id, type, name_ar, name_en, text_ar, text_en, photo, focus, state, kind, two_sizes, price, price_large';
type Row = {
  id: string;
  type: Product['type'];
  name_ar: string;
  name_en: string;
  text_ar: string;
  text_en: string;
  photo: string;
  focus: number;
  state: Product['state'];
  kind: Product['kind'];
  two_sizes: number;
  price: number | null;
  price_large: number | null;
};

const values = (p: Product) => [
  p.id,
  p.type,
  p.name.ar,
  p.name.en,
  p.text.ar,
  p.text.en,
  p.photo,
  p.focus,
  p.state,
  p.kind,
  Number(p.twoSizes),
  p.price,
  p.priceLarge,
];
const marks = columns.replace(/\w+/g, '?');

// The tables are made at the first visit, so nobody has to run a command for it.
// "place" keeps the order: the highest is shown first
const done = new WeakMap<D1Database, Promise<unknown>>();
async function make(db: D1Database) {
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY, type TEXT NOT NULL, name_ar TEXT NOT NULL, name_en TEXT NOT NULL,
      text_ar TEXT NOT NULL, text_en TEXT NOT NULL, photo TEXT NOT NULL, focus INTEGER NOT NULL,
      state TEXT NOT NULL, kind TEXT, two_sizes INTEGER NOT NULL, price INTEGER, price_large INTEGER,
      place INTEGER NOT NULL)`),
    db.prepare('CREATE TABLE IF NOT EXISTS pictures (id TEXT PRIMARY KEY, type TEXT NOT NULL, data BLOB NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS tries (who TEXT PRIMARY KEY, count INTEGER NOT NULL, at INTEGER NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS done (what TEXT PRIMARY KEY)'),
  ]);
  // Once only: a piece that the admin deleted must not come back
  if (await db.prepare("SELECT 1 FROM done WHERE what = 'starter'").first()) return;
  await db.batch([
    ...starter.map((p, i) =>
      db
        .prepare(`INSERT OR IGNORE INTO products (${columns}, place) VALUES (${marks}, ?)`)
        .bind(...values(p), starter.length - i),
    ),
    db.prepare("INSERT OR IGNORE INTO done (what) VALUES ('starter')"),
  ]);
}
export function ready(db: D1Database) {
  let work = done.get(db);
  if (!work) {
    work = make(db).catch((error) => {
      done.delete(db);
      throw error;
    });
    done.set(db, work);
  }
  return work;
}

export async function products(db: D1Database): Promise<Product[]> {
  await ready(db);
  const { results } = await db.prepare(`SELECT ${columns} FROM products ORDER BY place DESC`).all<Row>();
  return results.map((r) => ({
    id: r.id,
    type: r.type,
    name: { ar: r.name_ar, en: r.name_en },
    text: { ar: r.text_ar, en: r.text_en },
    photo: r.photo,
    focus: r.focus,
    state: r.state,
    kind: r.kind,
    twoSizes: Boolean(r.two_sizes),
    price: r.price,
    priceLarge: r.price_large,
  }));
}

export async function picture(db: D1Database, id: string) {
  await ready(db);
  const row = await db
    .prepare('SELECT type, data FROM pictures WHERE id = ?')
    .bind(id)
    .first<{ type: string; data: number[] }>();
  return row && { type: row.type, data: new Uint8Array(row.data) };
}

type Picture = { type: string; data: Uint8Array };
const biggest = 1_500_000;

// The type comes from the file itself, not from what the browser says
function readPicture(address: string): Picture | null {
  const code = /^data:image\/[a-z]+;base64,([A-Za-z0-9+/]+=*)$/.exec(address)?.[1];
  if (!code || code.length > biggest * 1.4) return null;
  let letters: string;
  try {
    letters = atob(code);
  } catch {
    return null;
  }
  const type = letters.startsWith('\x89PNG\r\n\x1a\n')
    ? 'image/png'
    : letters.startsWith('\xff\xd8\xff')
      ? 'image/jpeg'
      : letters.startsWith('RIFF') && letters.slice(8, 12) === 'WEBP'
        ? 'image/webp'
        : null;
  if (!type || letters.length > biggest) return null;
  return { type, data: Uint8Array.from(letters, (letter) => letter.charCodeAt(0)) };
}

const one = <T extends string>(list: readonly T[], value: unknown) => list.find((item) => item === value);
export const checkState = (value: unknown) => one(states, value);

function checkBoth(value: unknown, longest: number): Both | null {
  const { ar, en } = (value ?? {}) as Record<string, unknown>;
  if (typeof ar !== 'string' || typeof en !== 'string') return null;
  const both = { ar: ar.trim(), en: en.trim() };
  return both.ar.length <= longest && both.en.length <= longest ? both : null;
}
const isPrice = (value: unknown): value is number | null =>
  value === null || (Number.isInteger(value) && (value as number) > 0 && (value as number) <= 10_000_000);

type Checked = { error: string } | { product: Omit<Product, 'id'>; picture: Picture | null };

export function checkProduct(body: unknown): Checked {
  const input = (body ?? {}) as Record<string, unknown>;
  const name = checkBoth(input.name, 100);
  const text = checkBoth(input.text, 600);
  const type = one(types, input.type);
  const state = checkState(input.state);
  const kind = input.kind === null ? null : one(kinds, input.kind);
  const { twoSizes, price, priceLarge, focus, photo } = input;
  if (!name || !(name.ar || name.en)) return { error: 'name' };
  if (!text || !type || !state || kind === undefined || typeof twoSizes !== 'boolean') return { error: 'input' };
  if (!isPrice(price) || !isPrice(priceLarge)) return { error: 'price' };
  if (!Number.isInteger(focus) || (focus as number) < 0 || (focus as number) > 100) return { error: 'input' };
  if (typeof photo !== 'string') return { error: 'photo' };
  const picture = readPicture(photo);
  if (!picture && !/^\/(photos|picture)\/[\w-]+(\.webp)?$/.test(photo)) return { error: 'photo' };
  return {
    product: { name, text, type, state, kind, twoSizes, price, priceLarge, focus: focus as number, photo },
    picture,
  };
}

// Pictures that the admin uploaded and that no piece uses any more
const clean = (db: D1Database) =>
  db.prepare("DELETE FROM pictures WHERE '/picture/' || id NOT IN (SELECT photo FROM products)");

export async function save(db: D1Database, input: Omit<Product, 'id'>, picture: Picture | null, id?: string) {
  await ready(db);
  if (id && !(await db.prepare('SELECT 1 FROM products WHERE id = ?').bind(id).first())) return null;
  const product: Product = { ...input, id: id ?? crypto.randomUUID().slice(0, 8) };
  const work = [];
  if (picture) {
    const key = crypto.randomUUID();
    product.photo = `/picture/${key}`;
    work.push(
      db.prepare('INSERT INTO pictures (id, type, data) VALUES (?, ?, ?)').bind(key, picture.type, picture.data),
    );
  }
  const [, ...rest] = values(product);
  const names = columns.split(', ').slice(1);
  work.push(
    id
      ? db.prepare(`UPDATE products SET ${names.map((n) => `${n} = ?`).join(', ')} WHERE id = ?`).bind(...rest, id)
      : db
          .prepare(
            `INSERT INTO products (${columns}, place) VALUES (${marks}, (SELECT COALESCE(MAX(place), 0) + 1 FROM products))`,
          )
          .bind(...values(product)),
    clean(db),
  );
  await db.batch(work);
  return product;
}

export async function setState(db: D1Database, id: string, state: Product['state']) {
  await ready(db);
  return (await db.prepare('UPDATE products SET state = ? WHERE id = ?').bind(state, id).run()).meta.changes > 0;
}

export async function remove(db: D1Database, id: string) {
  await ready(db);
  const [gone] = await db.batch([db.prepare('DELETE FROM products WHERE id = ?').bind(id), clean(db)]);
  return gone.meta.changes > 0;
}
