import type { D1Database } from '@cloudflare/workers-types';
import { Both, Catalog, Category, kinds, Product, states } from '../shared/shop';
import { starter, starterCategories } from '../shared/starter';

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
    db.prepare(`CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY, name_ar TEXT NOT NULL, name_en TEXT NOT NULL,
      text_ar TEXT NOT NULL, text_en TEXT NOT NULL, under TEXT, place INTEGER NOT NULL)`),
    db.prepare('CREATE TABLE IF NOT EXISTS done (what TEXT PRIMARY KEY)'),
  ]);
  const { results } = await db.prepare('SELECT what FROM done').all<{ what: string }>();
  const finished = results.map((row) => row.what);
  // Once only: a piece that the admin deleted must not come back
  if (!finished.includes('starter')) await fill(db);
  if (!finished.includes('categories'))
    await db.batch([
      ...starterCategories.map((c) => insertCategory(db, c)),
      db.prepare("INSERT OR IGNORE INTO done (what) VALUES ('categories')"),
    ]);
  // The first versions had other Arabic names. What the admin wrote stays
  if (!finished.includes('board names')) await rename(db, 'board', 'لوح', 'board names');
  if (!finished.includes('lamp names')) await rename(db, 'lamp', 'أباجورة', 'lamp names');
}

// It becomes the last one
const insertCategory = (db: D1Database, c: Category) =>
  db
    .prepare(
      `INSERT OR IGNORE INTO categories (id, name_ar, name_en, text_ar, text_en, under, place)
       VALUES (?, ?, ?, ?, ?, ?, (SELECT COALESCE(MAX(place), 0) + 1 FROM categories))`,
    )
    .bind(c.id, c.name.ar, c.name.en, c.text.ar, c.text.en, c.under);

async function rename(db: D1Database, type: Product['type'], old: string, what: string) {
  await db.batch([
    ...starter
      .filter((p) => p.type === type)
      .map((p) =>
        db
          .prepare('UPDATE products SET name_ar = ?, text_ar = ? WHERE id = ? AND name_ar LIKE ?')
          .bind(p.name.ar, p.text.ar, p.id, `${old}%`),
      ),
    db.prepare('INSERT OR IGNORE INTO done (what) VALUES (?)').bind(what),
  ]);
}

async function fill(db: D1Database) {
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

export async function catalog(db: D1Database): Promise<Catalog> {
  await ready(db);
  const [pieces, parts] = await db.batch([
    db.prepare(`SELECT ${columns} FROM products ORDER BY place DESC`),
    db.prepare('SELECT * FROM categories ORDER BY place'),
  ]);
  const categories = (parts.results as (Row & { under: string | null })[]).map((r) => ({
    id: r.id,
    name: { ar: r.name_ar, en: r.name_en },
    text: { ar: r.text_ar, en: r.text_en },
    under: r.under,
  }));
  const products = (pieces.results as Row[]).map((r) => ({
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
  return { products, categories };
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
  const state = checkState(input.state);
  const kind = input.kind === null ? null : one(kinds, input.kind);
  const { type, twoSizes, price, priceLarge, focus, photo } = input;
  if (!name || !(name.ar || name.en)) return { error: 'name' };
  if (typeof type !== 'string' || !type) return { error: 'category' };
  if (!text || !state || kind === undefined || typeof twoSizes !== 'boolean') return { error: 'input' };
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
  if (!(await db.prepare('SELECT 1 FROM categories WHERE id = ?').bind(input.type).first())) return 'category';
  if (id && !(await db.prepare('SELECT 1 FROM products WHERE id = ?').bind(id).first())) return 'missing';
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

export function checkCategory(body: unknown): { error: string } | { category: Omit<Category, 'id'> } {
  const input = (body ?? {}) as Record<string, unknown>;
  const name = checkBoth(input.name, 60);
  const text = checkBoth(input.text, 200);
  const { under } = input;
  if (!name || !(name.ar || name.en)) return { error: 'name' };
  if (!text || !(under === null || typeof under === 'string')) return { error: 'input' };
  return { category: { name, text, under } };
}

export async function saveCategory(db: D1Database, input: Omit<Category, 'id'>, id?: string) {
  const { categories } = await catalog(db);
  if (id && !categories.some((c) => c.id === id)) return 'missing';
  if (input.under) {
    // Only one step deep
    const above = categories.find((c) => c.id === input.under);
    if (!above || above.under || above.id === id || categories.some((c) => c.under === id && id)) return 'input';
  }
  const category: Category = { ...input, id: id ?? crypto.randomUUID().slice(0, 8) };
  const { name, text, under } = category;
  await (
    id
      ? db
          .prepare('UPDATE categories SET name_ar = ?, name_en = ?, text_ar = ?, text_en = ?, under = ? WHERE id = ?')
          .bind(name.ar, name.en, text.ar, text.en, under, id)
      : insertCategory(db, category)
  ).run();
  return category;
}

// All ids, in their new order
export async function sortCategories(db: D1Database, ids: unknown) {
  const { categories } = await catalog(db);
  const right =
    Array.isArray(ids) &&
    ids.length === categories.length &&
    categories.every((c) => (ids as unknown[]).includes(c.id));
  if (!right) return 'input';
  if (ids.length)
    await db.batch(ids.map((id, i) => db.prepare('UPDATE categories SET place = ? WHERE id = ?').bind(i + 1, id)));
  return null;
}

// Only an empty one, so no piece disappears with it
export async function removeCategory(db: D1Database, id: string) {
  await ready(db);
  const gone = await db
    .prepare(
      `DELETE FROM categories WHERE id = ?1 AND NOT EXISTS (SELECT 1 FROM products WHERE type = ?1)
       AND NOT EXISTS (SELECT 1 FROM categories WHERE under = ?1)`,
    )
    .bind(id)
    .run();
  if (gone.meta.changes) return null;
  return (await db.prepare('SELECT 1 FROM categories WHERE id = ?').bind(id).first()) ? 'full' : 'missing';
}
