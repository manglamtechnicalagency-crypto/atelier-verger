export interface ProductFormat {
  label: '250g' | '380g';
  weightGrams: 250 | 380;
  priceEur: number;
  scaleY: 1.0 | 1.24;
}

export interface LabelConfig {
  batchCode: string;
  harvestYear: string;
  bandColor: string;
  inkColor: string;
  accentColor: string;
  subtitleStamp: string;
  nutritionPer100g: {
    energyKcal: number;
    fatGrams: number;
    carbsGrams: number;
    sugarsGrams: number;
    proteinGrams: number;
    saltGrams: number;
  };
}

export interface ProductSKU {
  id: string;
  slug: string;
  category: string;
  name: string;
  titleLines: [string, string];
  subtitle: string;
  origin: string;
  description: string;
  ingredients: string[];
  allergens: string;
  tips: string;
  shelfLife: string;
  formats: [ProductFormat, ProductFormat];
  contentColor: string;
  accentTint: string;
  surfaceTint: string;
  labelConfig: LabelConfig;
}

export const ATELIER_CATALOG: readonly ProductSKU[] = [
  {
    id: 'mirabelle-de-lorraine',
    slug: 'mirabelle-de-lorraine',
    category: 'Fruit Preserves',
    name: 'Lorraine Mirabelle Plum',
    titleLines: ['Lorraine', 'Mirabelle Plum'],
    subtitle: 'Golden orchard plums cooked in copper basins',
    origin: 'Meuse Hillsides, Lorraine',
    description:
      'Picked by hand in late August along limestone hillsides in Meuse. Halved, pitted, and macerated overnight before a brief reduction in open copper pans to hold the floral honeyed flesh.',
    ingredients: [
      'Lorraine Mirabelle plums (65%)',
      'Unrefined cane sugar',
      'Fresh lemon juice',
    ],
    allergens: 'None. Prepared in a kitchen handling tree nuts.',
    tips: 'Warm sourdough toast, buckwheat pancakes, or aged Comté.',
    shelfLife: '24 months unopened; refrigerate and finish within 21 days.',
    formats: [
      { label: '250g', weightGrams: 250, priceEur: 9.5, scaleY: 1.0 },
      { label: '380g', weightGrams: 380, priceEur: 13.5, scaleY: 1.24 },
    ],
    contentColor: '#D89B2B',
    accentTint: 'rgba(216, 155, 43, 0.16)',
    surfaceTint: '#EFE6D2',
    labelConfig: {
      batchCode: 'LOT 24-ML08',
      harvestYear: '2024',
      bandColor: '#D89B2B',
      inkColor: '#1C1B18',
      accentColor: '#C64B32',
      subtitleStamp: 'COPPER-BASIN COOKED',
      nutritionPer100g: {
        energyKcal: 214,
        fatGrams: 0.2,
        carbsGrams: 51.8,
        sugarsGrams: 49.4,
        proteinGrams: 0.5,
        saltGrams: 0.01,
      },
    },
  },
  {
    id: 'tomates-confites-basilic',
    slug: 'tomates-confites-basilic',
    category: 'Savory Condiments',
    name: 'Slow-Roasted Tomato & Basil',
    titleLines: ['Slow-Roasted', 'Tomato & Basil'],
    subtitle: 'Slow-oven plum tomatoes in olive oil and sweet basil',
    origin: 'Luberon Valley, Provence',
    description:
      'Dry-farmed San Marzano and Roma tomatoes halved and dried under low heat for six hours, then packed hot in first-press Haute-Provence olive oil with whole basil leaves and sea salt.',
    ingredients: [
      'Field tomatoes (72%)',
      'Extra-virgin olive oil (24%)',
      'Sweet green basil',
      'Camargue sea salt',
      'Crushed garlic',
    ],
    allergens: 'None.',
    tips: 'Fold into warm pasta, spoon onto burrata, or dress grilled fish.',
    shelfLife: '18 months unopened; keep submerged in oil after opening.',
    formats: [
      { label: '250g', weightGrams: 250, priceEur: 10.5, scaleY: 1.0 },
      { label: '380g', weightGrams: 380, priceEur: 14.8, scaleY: 1.24 },
    ],
    contentColor: '#A83B29',
    accentTint: 'rgba(168, 59, 41, 0.14)',
    surfaceTint: '#EEDFD9',
    labelConfig: {
      batchCode: 'LOT 24-TB11',
      harvestYear: '2024',
      bandColor: '#A83B29',
      inkColor: '#1C1B18',
      accentColor: '#2954B8',
      subtitleStamp: 'PRESERVED IN OLIVE OIL',
      nutritionPer100g: {
        energyKcal: 248,
        fatGrams: 21.6,
        carbsGrams: 10.4,
        sugarsGrams: 8.1,
        proteinGrams: 2.3,
        saltGrams: 1.15,
      },
    },
  },
  {
    id: 'poires-williams-safran',
    slug: 'poires-williams-safran',
    category: 'Poached Fruit',
    name: 'Saffron Williams Pear',
    titleLines: ['Saffron', 'Williams Pear'],
    subtitle: 'Poached Rhône pears steeped in saffron light syrup',
    origin: 'Rhône Valley, France',
    description:
      'Firm Williams pears peeled by hand just before full ripeness and poached gently in a pale cane syrup infused with whole Quercy saffron stigmas and a strip of untreated citron zest.',
    ingredients: [
      'Williams pears (62%)',
      'Spring water',
      'Beet sugar',
      'Quercy saffron threads',
      'Citron zest',
    ],
    allergens: 'None.',
    tips: 'Serve chilled with bitter dark chocolate tart or toasted brioche.',
    shelfLife: '24 months unopened; refrigerate and enjoy within 7 days.',
    formats: [
      { label: '250g', weightGrams: 250, priceEur: 11.0, scaleY: 1.0 },
      { label: '380g', weightGrams: 380, priceEur: 15.5, scaleY: 1.24 },
    ],
    contentColor: '#E2B44D',
    accentTint: 'rgba(226, 180, 77, 0.16)',
    surfaceTint: '#F0EAD8',
    labelConfig: {
      batchCode: 'LOT 24-PS04',
      harvestYear: '2024',
      bandColor: '#E2B44D',
      inkColor: '#1C1B18',
      accentColor: '#C64B32',
      subtitleStamp: 'LIGHT SAFFRON SYRUP',
      nutritionPer100g: {
        energyKcal: 96,
        fatGrams: 0.1,
        carbsGrams: 23.2,
        sugarsGrams: 21.5,
        proteinGrams: 0.3,
        saltGrams: 0.01,
      },
    },
  },
  {
    id: 'figues-violettes-sollies',
    slug: 'figues-violettes-sollies',
    category: 'Fruit Preserves',
    name: 'Solliès Violet Fig',
    titleLines: ['Solliès', 'Violet Fig'],
    subtitle: 'Violet figs simmered whole with cracked black pepper',
    origin: 'Solliès-Pont, Var',
    description:
      'Late-summer black-violet figs quartered coarsely with seeds intact and reduced with raw beet sugar until glossy, balanced with fresh lemon juice and toasted Tellicherry pepper.',
    ingredients: [
      'Solliès violet figs (68%)',
      'Unrefined sugar',
      'Lemon juice',
      'Tellicherry black pepper',
    ],
    allergens: 'None.',
    tips: 'Pair with sheep’s milk tomme, roasted duck, or country pâté.',
    shelfLife: '24 months unopened; refrigerate and finish within 21 days.',
    formats: [
      { label: '250g', weightGrams: 250, priceEur: 10.0, scaleY: 1.0 },
      { label: '380g', weightGrams: 380, priceEur: 14.2, scaleY: 1.24 },
    ],
    contentColor: '#5B2E48',
    accentTint: 'rgba(91, 46, 72, 0.14)',
    surfaceTint: '#E9DFE5',
    labelConfig: {
      batchCode: 'LOT 24-FS09',
      harvestYear: '2024',
      bandColor: '#5B2E48',
      inkColor: '#1C1B18',
      accentColor: '#E5AB2E',
      subtitleStamp: 'AUGUST HARVEST',
      nutritionPer100g: {
        energyKcal: 219,
        fatGrams: 0.3,
        carbsGrams: 52.6,
        sugarsGrams: 50.1,
        proteinGrams: 0.9,
        saltGrams: 0.02,
      },
    },
  },
  {
    id: 'artichauts-huile-thym',
    slug: 'artichauts-huile-thym',
    category: 'Oil-Cured Vegetables',
    name: 'Artichoke & Wild Thyme',
    titleLines: ['Artichoke', '& Wild Thyme'],
    subtitle: 'Tender violet baby artichokes trimmed and braised in oil',
    origin: 'Roussillon Plain, France',
    description:
      'Young violet artichokes turned by knife within hours of cutting, blanched in white wine vinegar, and conserved with wild garrigue thyme, coriander seed, and cold-pressed olive oil.',
    ingredients: [
      'Violet baby artichokes (64%)',
      'Extra-virgin olive oil (28%)',
      'White wine vinegar',
      'Wild thyme',
      'Coriander seed & sea salt',
    ],
    allergens: 'Contains naturally occurring sulfites from white wine vinegar.',
    tips: 'Serve at cellar temperature with charcuterie or shaved Pecorino.',
    shelfLife: '18 months unopened; refrigerate and finish within 14 days.',
    formats: [
      { label: '250g', weightGrams: 250, priceEur: 12.0, scaleY: 1.0 },
      { label: '380g', weightGrams: 380, priceEur: 16.8, scaleY: 1.24 },
    ],
    contentColor: '#6E7B42',
    accentTint: 'rgba(110, 123, 66, 0.15)',
    surfaceTint: '#E5E7DC',
    labelConfig: {
      batchCode: 'LOT 24-AT05',
      harvestYear: '2024',
      bandColor: '#6E7B42',
      inkColor: '#1C1B18',
      accentColor: '#2954B8',
      subtitleStamp: 'HAND-TRIMMED',
      nutritionPer100g: {
        energyKcal: 206,
        fatGrams: 18.4,
        carbsGrams: 6.8,
        sugarsGrams: 1.9,
        proteinGrams: 2.6,
        saltGrams: 1.2,
      },
    },
  },
  {
    id: 'cerises-noires-itxassou',
    slug: 'cerises-noires-itxassou',
    category: 'Fruit Preserves',
    name: 'Basque Black Cherry',
    titleLines: ['Basque', 'Black Cherry'],
    subtitle: 'Basque black cherries cooked crisp with orchard pit aroma',
    origin: 'Itxassou, Basque Country',
    description:
      'Small deep-crimson Xapata cherries from hillside orchards in Labourd. Gently macerated with cane sugar and cooked briefly so berries remain intact in a ruby-dark syrup.',
    ingredients: [
      'Itxassou black cherries (67%)',
      'Cane sugar',
      'Fresh lemon juice',
    ],
    allergens: 'None. May contain an occasional cherry pit fragment.',
    tips: 'Essential alongside aged Ossau-Iraty ewe’s cheese or Basque cake.',
    shelfLife: '24 months unopened; refrigerate and finish within 21 days.',
    formats: [
      { label: '250g', weightGrams: 250, priceEur: 10.8, scaleY: 1.0 },
      { label: '380g', weightGrams: 380, priceEur: 15.0, scaleY: 1.24 },
    ],
    contentColor: '#6A1E28',
    accentTint: 'rgba(106, 30, 40, 0.15)',
    surfaceTint: '#EBDDDD',
    labelConfig: {
      batchCode: 'LOT 24-CI06',
      harvestYear: '2024',
      bandColor: '#6A1E28',
      inkColor: '#1C1B18',
      accentColor: '#E5AB2E',
      subtitleStamp: 'BASQUE ORCHARDS',
      nutritionPer100g: {
        energyKcal: 222,
        fatGrams: 0.2,
        carbsGrams: 53.4,
        sugarsGrams: 51.0,
        proteinGrams: 0.7,
        saltGrams: 0.01,
      },
    },
  },
];

export function getSkuBySlug(slug: string): ProductSKU | undefined {
  return ATELIER_CATALOG.find((sku) => sku.slug === slug);
}

export function getSkuById(id: string): ProductSKU | undefined {
  return ATELIER_CATALOG.find((sku) => sku.id === id);
}

export function getAdjacentSkus(id: string, count = 4): ProductSKU[] {
  const index = ATELIER_CATALOG.findIndex((sku) => sku.id === id);
  const start = index >= 0 ? index : 0;
  const total = ATELIER_CATALOG.length;
  const result: ProductSKU[] = [];
  const limit = Math.min(count, Math.max(0, total - 1));

  for (let offset = 1; result.length < limit && offset < total; offset += 1) {
    result.push(ATELIER_CATALOG[(start + offset) % total]);
  }
  return result;
}
