// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { readRoute } from '../shared/route';
import type { Product } from '../shared/shop';
import { starter } from '../shared/starter';
import { App } from '../src/App';

const open = (path: string, products: Product[] | null = starter) => {
  history.replaceState(null, '', path);
  return render(<App route={readRoute(location.pathname)} first={products} />);
};
const whatsapp = () => {
  const link = screen.getByRole('link', { name: /Order on WhatsApp|اطلب عبر واتساب/ }) as HTMLAnchorElement;
  return new URL(link.href).searchParams.get('text');
};
const change = (id: string, more: Partial<Product>) => starter.map((p) => (p.id === id ? { ...p, ...more } : p));

let calls: { method: string; path: string; body: Record<string, unknown> }[];
let signedIn: boolean;
beforeEach(() => {
  calls = [];
  signedIn = true;
  vi.stubGlobal('scrollTo', () => {});
  vi.stubGlobal('fetch', async (path: string, options?: RequestInit) => {
    calls.push({ method: options?.method ?? 'GET', path, body: JSON.parse((options?.body as string) ?? '{}') });
    if (path === '/api/products') return Response.json(starter);
    if (path === '/api/admin/login') signedIn = calls.at(-1)?.body.password === 'right';
    return signedIn
      ? Response.json({})
      : Response.json({ error: path.endsWith('login') ? 'password' : 'signin' }, { status: 401 });
  });
});
afterEach(cleanup);

test('home: lamps alone, knife blocks under the boards, three separate sections', () => {
  open('/en');
  const titles = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
  expect(titles.slice(0, 5)).toEqual(['Lamps', 'Kitchen', 'Clocks', 'Decor', 'Rackets']);
  const parts = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
  expect(parts.indexOf('Cutting boards')).toBeLessThan(parts.indexOf('Knife blocks'));
  expect(screen.getByText(/There is no delivery/)).toBeTruthy();
});

test('a board is ordered in the size that people choose, with its own price', () => {
  open('/en/pieces/whale-board', change('whale-board', { price: 3000, priceLarge: 4050 }));
  expect(whatsapp()).toContain('Size: Small, 39 × 22 cm');
  expect(screen.getByText('$30')).toBeTruthy();
  fireEvent.click(screen.getByRole('radio', { name: /Large/ }));
  expect(whatsapp()).toContain('Size: Large, 45 × 26 cm');
  expect(screen.getByText('$40.50')).toBeTruthy();
});

test('a lamp is one of a kind and has no size', () => {
  open('/pieces/axe-lamp');
  expect(screen.getByText('قطعة وحيدة')).toBeTruthy();
  expect(screen.queryByRole('radio')).toBeNull();
  expect(whatsapp()).toContain('أباجورة الفأس');
  expect(whatsapp()).not.toContain('المقاس');
});

test('a sold or unavailable piece cannot be ordered', () => {
  for (const state of ['sold', 'unavailable'] as const) {
    open('/en/pieces/axe-lamp', change('axe-lamp', { state }));
    expect(screen.queryByRole('link', { name: 'Order on WhatsApp' })).toBeNull();
    expect(screen.getByText(state === 'sold' ? 'This piece is sold.' : /not available/)).toBeTruthy();
    cleanup();
  }
});

test('the list shows one section, or says that it is empty', () => {
  open('/en/pieces?show=kitchen');
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Kitchen');
  expect(screen.queryByText('Axe lamp')).toBeNull();
  cleanup();
  open('/en/pieces?show=rackets', []);
  expect(screen.getByText(/no pieces here/)).toBeTruthy();
});

test('unknown pages, and a list that comes later', async () => {
  open('/en/pieces/nothing');
  expect(screen.getByText('This page does not exist')).toBeTruthy();
  cleanup();
  open('/en/pieces', null);
  await waitFor(() => expect(screen.getByText('Axe lamp')).toBeTruthy());
});

test('admin: sign in, mark as sold, ask before deleting', async () => {
  signedIn = false;
  open('/en/admin');
  const type = async (password: string) => {
    fireEvent.change(await screen.findByLabelText('Password'), { target: { value: password } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  };
  await type('wrong');
  expect(await screen.findByText('This password is not correct.')).toBeTruthy();
  await type('right');

  const row = (await screen.findByText('Axe lamp')).closest('li')!;
  const button = (name: string) => [...row.querySelectorAll('button')].find((b) => b.textContent === name)!;
  fireEvent.click(button('Sold'));
  await screen.findByText('Saved');
  expect(calls).toContainEqual({ method: 'PUT', path: '/api/admin/products/axe-lamp/state', body: { state: 'sold' } });

  fireEvent.click(button('Delete'));
  expect(calls.some((c) => c.method === 'DELETE')).toBe(false);
  fireEvent.click(button('Yes, delete it'));
  await waitFor(() => expect(calls.some((c) => c.method === 'DELETE' && c.path.endsWith('axe-lamp'))).toBe(true));
});

test('admin: a new piece needs a photo, and prices can have Arabic digits', async () => {
  open('/en/admin');
  fireEvent.click(await screen.findByRole('button', { name: 'Add a piece' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save piece' }));
  expect(screen.getByRole('alert').textContent).toMatch(/Choose a photo/);
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

  const row = (await screen.findByText('Whale tail board')).closest('li')!;
  fireEvent.click([...row.querySelectorAll('button')].find((b) => b.textContent === 'Edit')!);
  const small = screen.getByLabelText(/Price of the small one/);
  fireEvent.change(small, { target: { value: 'ten' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save piece' }));
  expect(screen.getByRole('alert').textContent).toMatch(/price in numbers/);
  fireEvent.change(small, { target: { value: '٤٥٫٥' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save piece' }));
  await waitFor(() =>
    expect(calls.find((c) => c.method === 'PUT')?.body).toMatchObject({
      price: 4550,
      priceLarge: null,
      twoSizes: true,
    }),
  );
});
