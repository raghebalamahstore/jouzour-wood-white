// @vitest-environment node
import { existsSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
import { getPlatformProxy } from 'wrangler';
import { orderMessage, Product, sections, whatsapp } from '../shared/shop';
import { starter } from '../shared/starter';
import worker, { Env } from '../worker/index';

const site = 'https://shop.test';
const password = 'a long test password';
const page = '<html lang="ar" dir="rtl"><head><!--head--></head><body><!--data--></body></html>';
const png = `data:image/png;base64,${Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]).toString('base64')}`;
const lamp = { ...starter[0], id: undefined, name: { ar: 'جديدة', en: 'New' }, photo: png };

let proxy: Awaited<ReturnType<typeof getPlatformProxy<{ DB: Env['DB'] }>>>;
let env: Env;
// The same database, seen by a server that has just started
const freshServer = () => {
  const { DB } = proxy.env;
  return {
    prepare: (text: string) => DB.prepare(text),
    batch: (all: never[]) => DB.batch(all),
  } as unknown as Env['DB'];
};

beforeAll(async () => {
  proxy = await getPlatformProxy({ configPath: 'test/wrangler.jsonc', persist: false });
});
afterAll(() => proxy.dispose());
beforeEach(async () => {
  for (const table of ['products', 'pictures', 'tries', 'done'])
    await proxy.env.DB.prepare(`DROP TABLE IF EXISTS ${table}`).run();
  env = {
    DB: freshServer(),
    ASSETS: { fetch: async () => new Response(page) } as unknown as Env['ASSETS'],
    ADMIN_PASSWORD: password,
  };
});

type Options = { method?: string; body?: unknown; cookie?: string; headers?: Record<string, string> };
const ask = (path: string, { method, body, cookie, headers }: Options = {}) =>
  worker.fetch(
    new Request(site + path, {
      method: method ?? (body === undefined ? 'GET' : 'POST'),
      body: body === undefined ? undefined : JSON.stringify(body),
      headers: {
        ...(method || body !== undefined ? { Origin: site, 'Content-Type': 'application/json' } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
        ...headers,
      },
    }),
    env,
  );
const products = async () => (await (await ask('/api/products')).json()) as Product[];
async function signIn() {
  const answer = await ask('/api/admin/login', { body: { password } });
  expect(answer.status).toBe(200);
  return answer.headers.get('Set-Cookie')!.split(';')[0];
}

test('starts with all the pieces, each with a picture and both languages', async () => {
  const list = await products();
  expect(list).toHaveLength(36);
  expect(new Set(list.map((p) => p.id)).size).toBe(36);
  for (const p of starter) {
    expect(existsSync(`public${p.photo}`), p.photo).toBe(true);
    expect(p.name.ar && p.name.en && p.text.ar && p.text.en).toBeTruthy();
  }
});

test('every lamp is one of a kind, and the sections are the ones the shop asked for', () => {
  expect(starter.filter((p) => p.type === 'lamp').every((p) => p.kind === 'one')).toBe(true);
  expect(sections.map((s) => s.types)).toEqual([['lamp'], ['board', 'knives'], ['clock'], ['decor'], ['racket']]);
  expect(starter.every((p) => sections.some((s) => (s.types as readonly string[]).includes(p.type)))).toBe(true);
});

test('a deleted piece does not come back', async () => {
  const cookie = await signIn();
  expect((await ask('/api/admin/products/axe-lamp', { method: 'DELETE', cookie })).status).toBe(200);
  // A new visitor, on a server that has just started
  env.DB = freshServer();
  expect((await products()).some((p) => p.id === 'axe-lamp')).toBe(false);
  expect((await ask('/api/admin/products/axe-lamp', { method: 'DELETE', cookie })).status).toBe(404);
});

test('visitors cannot change anything', async () => {
  await products();
  for (const [path, method, body] of [
    ['/api/admin/products', 'POST', lamp],
    ['/api/admin/products/axe-lamp', 'PUT', lamp],
    ['/api/admin/products/axe-lamp/state', 'PUT', { state: 'sold' }],
    ['/api/admin/products/axe-lamp', 'DELETE', {}],
    ['/api/admin/me', 'GET', undefined],
  ] as const) {
    expect((await ask(path, { method, body })).status, path).toBe(401);
    expect((await ask(path, { method, body, cookie: '__Host-admin=9999999999999.AAAA' })).status, path).toBe(401);
  }
  expect((await products()).find((p) => p.id === 'axe-lamp')?.state).toBe('available');
});

test('the admin adds, changes, sells and deletes a piece', async () => {
  const cookie = await signIn();
  const made = await ask('/api/admin/products', { body: lamp, cookie });
  expect(made.status).toBe(200);
  const { id, photo } = (await made.json()) as Product;
  // The newest is first
  expect((await products())[0]).toMatchObject({ id, name: { en: 'New' }, state: 'available' });

  const picture = await ask(photo);
  expect(picture.headers.get('Content-Type')).toBe('image/png');
  expect((await picture.arrayBuffer()).byteLength).toBe(11);

  expect(
    (await ask(`/api/admin/products/${id}/state`, { method: 'PUT', body: { state: 'sold' }, cookie })).status,
  ).toBe(200);
  const change = { ...lamp, photo, state: 'sold', name: { ar: 'اسم آخر', en: '' }, price: 4500 };
  expect((await ask(`/api/admin/products/${id}`, { method: 'PUT', body: change, cookie })).status).toBe(200);
  expect((await products())[0]).toMatchObject({
    id,
    photo,
    name: { ar: 'اسم آخر', en: '' },
    state: 'sold',
    price: 4500,
  });

  // A new picture: the old one is thrown away
  await ask(`/api/admin/products/${id}`, { method: 'PUT', body: { ...change, photo: png }, cookie });
  expect((await ask(photo)).status).toBe(404);
  const second = (await products())[0].photo;
  await ask(`/api/admin/products/${id}`, { method: 'DELETE', cookie });
  expect((await ask(second)).status).toBe(404);
});

test('refuses what is not a real piece', async () => {
  const cookie = await signIn();
  const svg = `data:image/png;base64,${btoa('<svg onload="alert(1)">')}`;
  for (const wrong of [
    { name: { ar: ' ', en: '' } },
    { name: { ar: 'x'.repeat(101), en: '' } },
    { name: 'x' },
    { type: 'car' },
    { state: 'gone' },
    { kind: 'two' },
    { price: -1 },
    { price: 1.5 },
    { twoSizes: 'yes' },
    { photo: svg },
    { photo: 'https://other.test/x.png' },
    { photo: '/photos/../secret' },
    { photo: '' },
    { focus: 101 },
  ])
    expect(
      (await ask('/api/admin/products', { body: { ...lamp, ...wrong }, cookie })).status,
      JSON.stringify(wrong),
    ).toBe(400);
  expect((await ask('/api/admin/products', { body: null, cookie })).status).toBe(400);
  expect(await products()).toHaveLength(36);
});

test('refuses changes sent from another website', async () => {
  const cookie = await signIn();
  const options = { method: 'DELETE', cookie };
  expect(
    (await ask('/api/admin/products/axe-lamp', { ...options, headers: { Origin: 'https://bad.test' } })).status,
  ).toBe(403);
  expect(
    (await ask('/api/admin/login', { body: { password }, headers: { 'Content-Type': 'text/plain' } })).status,
  ).toBe(403);
});

test('sign-in: wrong password, too many tries, sign out, new password', async () => {
  const cookie = await signIn();
  expect((await ask('/api/admin/me', { cookie })).status).toBe(200);
  const answer = await ask('/api/admin/login', { body: { password } });
  expect(answer.headers.get('Set-Cookie')).toMatch(/HttpOnly.*Secure.*SameSite=Strict/);
  expect((await ask('/api/admin/logout', { body: {}, cookie })).headers.get('Set-Cookie')).toMatch(/Max-Age=0/);

  const from = (ip: string) => ({ headers: { 'CF-Connecting-IP': ip } });
  for (let i = 0; i < 5; i++)
    expect((await ask('/api/admin/login', { body: { password: 'wrong' }, ...from('1.1.1.1') })).status).toBe(401);
  expect((await ask('/api/admin/login', { body: { password }, ...from('1.1.1.1') })).status).toBe(429);
  // Someone else can still sign in
  expect((await ask('/api/admin/login', { body: { password }, ...from('2.2.2.2') })).status).toBe(200);

  // A new password signs everyone out
  env.ADMIN_PASSWORD = 'another long password';
  expect((await ask('/api/admin/me', { cookie })).status).toBe(401);
});

test('nobody can sign in before a good password is set', async () => {
  for (const missing of [undefined, '', 'short']) {
    env.ADMIN_PASSWORD = missing;
    expect((await ask('/api/admin/login', { body: { password: missing ?? '' } })).status).toBe(503);
  }
});

test('each page has its own title, language and picture, and unknown pages say 404', async () => {
  const open = async (path: string) => {
    const answer = await ask(path);
    return { status: answer.status, html: await answer.text(), answer };
  };
  const start = await open('/');
  expect(start.status).toBe(200);
  expect(start.html).toContain('<html lang="ar" dir="rtl">');
  expect(start.html).toContain('hreflang="en" href="https://shop.test/en"');
  expect(start.answer.headers.get('Content-Security-Policy')).toContain("default-src 'self'");

  const piece = await open('/en/pieces/whale-board');
  expect(piece.html).toContain('<html lang="en" dir="ltr">');
  expect(piece.html).toContain('<title>Whale tail board | Jouzour Wood</title>');
  expect(piece.html).toContain('property="og:image" content="https://shop.test/photos/whale-board.webp"');

  for (const path of ['/pieces/nothing', '/nothing', '/en/admin/x', '/pieces/toString'])
    expect((await open(path)).status, path).toBe(404);
  expect((await open('/admin')).html).toContain('noindex');
  expect((await open('/sitemap.xml')).html).toContain('https://shop.test/en/pieces/whale-board');
  expect((await open('/robots.txt')).status).toBe(200);
});

test('a name with code in it stays text', async () => {
  const cookie = await signIn();
  const bad = '</script><script>alert("1")</script>';
  const made = await ask('/api/admin/products', {
    body: { ...lamp, name: { ar: bad, en: bad }, text: { ar: bad, en: bad } },
    cookie,
  });
  const { id } = (await made.json()) as Product;
  const html = await (await ask(`/pieces/${id}`)).text();
  expect(html).not.toContain('<script>alert');
  expect(html).not.toContain('</script><script>');
});

test('the page still opens when the database does not answer', async () => {
  env.DB = {
    prepare: () => {
      throw new Error('down');
    },
    batch: async () => {
      throw new Error('down');
    },
  } as unknown as Env['DB'];
  expect((await ask('/')).status).toBe(200);
  expect((await ask('/api/products')).status).toBe(503);
});

test('the WhatsApp message names the piece, its size and its page', () => {
  const board = starter.find((p) => p.id === 'whale-board')!;
  expect(orderMessage(board, 'en', site, 'large')).toBe(
    'Hello, I would like this piece:\nWhale tail board\nSize: Large, 45 × 26 cm\nhttps://shop.test/en/pieces/whale-board',
  );
  expect(orderMessage(board, 'ar', site)).toContain('https://shop.test/pieces/whale-board');
  expect(whatsapp('a b')).toBe('https://wa.me/96171109205?text=a%20b');
});
