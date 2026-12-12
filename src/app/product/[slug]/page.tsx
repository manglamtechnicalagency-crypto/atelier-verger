import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ATELIER_CATALOG, getSkuBySlug } from '@/config/catalog';
import { ProductHero } from '@/components/sections/ProductHero';
import { ProductDetails } from '@/components/sections/ProductDetails';
import { StudioGallery } from '@/components/sections/StudioGallery';
import { CrossSellClient } from '@/components/sections/CrossSellClient';

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return ATELIER_CATALOG.map((sku) => ({
    slug: sku.slug,
  }));
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const sku = getSkuBySlug(slug);

  if (!sku) {
    return {
      title: 'Product Not Found — ATELIER VERGER',
    };
  }

  return {
    title: `${sku.name} — ATELIER VERGER`,
    description: `${sku.subtitle}. ${sku.origin}.`,
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const sku = getSkuBySlug(slug);

  if (!sku) {
    notFound();
  }

  return (
    <>
      <div data-detail-scroll-stage>
        <ProductHero sku={sku} />
        <ProductDetails sku={sku} />
      </div>
      <StudioGallery sku={sku} />
      <CrossSellClient currentSku={sku} />
    </>
  );
}
