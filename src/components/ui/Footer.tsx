import Link from 'next/link';
import { ATELIER_CATALOG } from '@/config/catalog';

export function Footer() {
  return (
    <footer className="relative z-20 border-t border-cream/20 bg-cobalt text-cream">
      <div className="mx-auto max-w-[1440px] px-6 py-14 md:px-12 md:py-20">
        {/* Top editorial row: Semantic navigation landmark + Atelier info */}
        <div className="grid grid-cols-1 gap-10 border-b border-cream/25 pb-12 md:grid-cols-12">
          <nav
            aria-label="Footer navigation"
            className="grid grid-cols-1 gap-10 sm:grid-cols-2 md:col-span-7"
          >
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-cream">
                Collection
              </p>
              <ul className="mt-4 space-y-2.5">
                {ATELIER_CATALOG.map((sku, idx) => (
                  <li key={sku.id}>
                    <Link
                      href={`/product/${sku.slug}`}
                      className="group inline-flex items-baseline gap-2.5 text-sm text-cream transition-colors hover:text-mustard"
                    >
                      <span className="text-[11px] tabular-nums tracking-[0.14em] text-cream">
                        0{idx + 1}
                      </span>
                      <span>{sku.name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-cream">
                The House
              </p>
              <ul className="mt-4 space-y-2.5 text-sm text-cream">
                <li>
                  <Link href="/" className="transition-colors hover:text-mustard">
                    Seasonal Wheel
                  </Link>
                </li>
                <li>
                  <Link
                    href="/product/mirabelle-de-lorraine"
                    className="transition-colors hover:text-mustard"
                  >
                    Copper-Basin Preserves
                  </Link>
                </li>
                <li>
                  <Link
                    href="/product/tomates-confites-basilic"
                    className="transition-colors hover:text-mustard"
                  >
                    Pantry Condiments
                  </Link>
                </li>
                <li>
                  <Link
                    href="/product/artichauts-huile-thym"
                    className="transition-colors hover:text-mustard"
                  >
                    Oil-Cured Vegetables
                  </Link>
                </li>
              </ul>
            </div>
          </nav>

          <div className="md:col-span-5 flex flex-col justify-between gap-6">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-cream">
                Preservery &amp; Tasting Room
              </p>
              <p className="mt-4 text-sm leading-relaxed text-cream">
                14 Orchard Lane, 54000 Nancy — France
                <br />
                Tuesday to Saturday, 10:00 – 18:30 CET
              </p>
            </div>

            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-cream">
                Direct Allocation &amp; Wholesale
              </p>
              <a
                href="mailto:atelier@atelierverger.fr"
                className="mt-2 inline-flex items-center gap-2 rounded-full border border-mustard/80 px-5 py-2 text-xs uppercase tracking-[0.16em] text-mustard transition-colors hover:bg-mustard hover:text-ink"
              >
                Write the Atelier · atelier@atelierverger.fr
              </a>
            </div>
          </div>
        </div>

        {/* Oversized Mustard Display Wordmark */}
        <div className="pt-10 md:pt-12">
          <div className="font-serif text-[clamp(2.75rem,10.5vw,9.5rem)] font-medium uppercase leading-[0.88] tracking-[-0.02em] text-mustard select-none">
            ATELIER VERGER
          </div>
          <div className="mt-5 flex flex-col gap-2 text-[11px] uppercase tracking-[0.16em] text-cream sm:flex-row sm:items-center sm:justify-between">
            <span>Artisanal Preserves · Lorraine &amp; Mediterranean</span>
            <span>Catalog Archive — 250g &amp; 380g Glass Vessels</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
