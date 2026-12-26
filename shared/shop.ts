// Facts about the shop. Change them here, and the whole website follows

export type Language = 'ar' | 'en';
export type Both = Record<Language, string>;

export const shop = {
  name: { ar: 'جذور للأخشاب', en: 'Jouzour Wood' } as Both,
  // Used for calls and for WhatsApp
  phone: '+961 71 109 205',
  instagram: 'jouzorwood',
  place: { ar: 'عدلون، لبنان', en: 'Aadloun, Lebanon' } as Both,
  map: 'https://www.google.com/maps/search/?api=1&query=Aadloun%2C+Lebanon',
};

// Every board comes in these two sizes, in centimetres
export const sizes = {
  small: { long: 39, wide: 22 },
  large: { long: 45, wide: 26 },
};
export const thickness = 2.5;
export type Size = keyof typeof sizes;

// The admin makes these. "under" puts one below another, like the knife blocks below the boards
export type Category = { id: string; name: Both; text: Both; under: string | null };
// These two stay special when the admin gives them another name
export const isLamp = (category: string) => category === 'lamp';
export const hasSizes = (category: string) => category === 'board';

// The parts of the shop, in the order of the admin, each with the categories below it
export const sections = (categories: Category[]) =>
  categories
    .filter((c) => !c.under)
    .map((category) => {
      const below = categories.filter((c) => c.under === category.id);
      return { category, below, ids: [category.id, ...below.map((c) => c.id)] };
    });
export type Section = ReturnType<typeof sections>[number];

export const states = ['available', 'sold', 'unavailable'] as const;
export const kinds = ['one', 'again'] as const;

export type Product = {
  id: string;
  // The id of its category
  type: string;
  name: Both;
  text: Both;
  // Address of the picture on this website
  photo: string;
  // Which part of a wide picture the lists show: 0 is its left edge, 100 its right edge
  focus: number;
  state: (typeof states)[number];
  // Only one was made, or it can be made again. null: the shop has not said
  kind: (typeof kinds)[number] | null;
  twoSizes: boolean;
  // In US cents. null: people ask on WhatsApp. With two sizes this is the small one
  price: number | null;
  priceLarge: number | null;
};

export type Catalog = { products: Product[]; categories: Category[] };

export const inLanguage = (text: Both, language: Language) => text[language] || text.ar || text.en;

export const home = (language: Language) => (language === 'ar' ? '/' : '/en');
export const address = (language: Language, path: string) =>
  path === '/' ? home(language) : (language === 'ar' ? '' : '/en') + path;

export const whatsapp = (message: string) =>
  `https://wa.me/${shop.phone.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`;

export const sizeText = (size: Size, language: Language) => {
  const { long, wide } = sizes[size];
  return language === 'ar'
    ? `${size === 'small' ? 'صغير' : 'كبير'}، ${long} × ${wide} سم`
    : `${size === 'small' ? 'Small' : 'Large'}, ${long} × ${wide} cm`;
};

export const priceOf = (product: Product, size?: Size) =>
  product.twoSizes && size === 'large' ? product.priceLarge : product.price;

// The link at the end shows the shop which piece it is, with its picture
export function orderMessage(product: Product, language: Language, origin: string, size?: Size) {
  const ar = language === 'ar';
  const price = priceOf(product, size);
  return [
    ar ? 'مرحباً، أريد هذه القطعة:' : 'Hello, I would like this piece:',
    inLanguage(product.name, language),
    size && (ar ? 'المقاس: ' : 'Size: ') + sizeText(size, language),
    price ? (ar ? 'السعر: ' : 'Price: ') + money(price) : ar ? 'كم سعرها؟' : 'What is its price?',
    origin + address(language, `/pieces/${product.id}`),
  ]
    .filter(Boolean)
    .join('\n');
}

export function money(cents: number) {
  return `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`;
}
