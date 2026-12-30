import type { MetadataRoute } from 'next';
import { ATELIER_CATALOG } from '@/config/catalog';

export const dynamic = 'force-static';

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? 'https://copperwoodpantry.pages.dev';

export default function sitemap(): MetadataRoute.Sitemap {
  const products: MetadataRoute.Sitemap = ATELIER_CATALOG.map((sku) => ({
    url: `${SITE_URL}/product/${sku.slug}`,
    changeFrequency: 'monthly',
    priority: 0.9,
  }));

  return [
    {
      url: SITE_URL,
      changeFrequency: 'weekly',
      priority: 1,
    },
    ...products,
  ];
}
