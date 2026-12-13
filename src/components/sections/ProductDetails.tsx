'use client';

import type { ProductSKU } from '@/config/catalog';
import { useSceneBridge } from '@/lib/scene-bridge';

export interface ProductDetailsProps {
  sku: ProductSKU;
}

export function ProductDetails({ sku }: ProductDetailsProps) {
  const { nutritionPer100g: nutrition } = sku.labelConfig;
  const webglFailed = useSceneBridge((s) => s.webglFailed);
  const hasWebglSideJar = !webglFailed;

  if (hasWebglSideJar) {
    return (
      <section
        id="product-details"
        aria-label={`${sku.name} specifications`}
        className="relative z-15 mx-auto max-w-[1440px] px-5 pb-16 pt-8 sm:px-8 md:px-12 md:pb-24 md:pt-12"
      >
        {/* Left-weighted column so 3D jar gliding +x along the scroll Bézier stays framed on the right */}
        <div className="max-w-2xl md:max-w-[56%]">
          <div className="flex flex-wrap items-center gap-3 text-[11px] uppercase tracking-[0.18em] text-ink-muted">
            <span>{sku.labelConfig.batchCode}</span>
            <span aria-hidden="true" className="text-ink/30">
              ·
            </span>
            <span>Harvest {sku.labelConfig.harvestYear}</span>
            <span aria-hidden="true" className="text-ink/30">
              ·
            </span>
            <span>{sku.labelConfig.subtitleStamp}</span>
          </div>

          <p className="mt-5 font-serif text-2xl leading-[1.35] text-ink sm:text-3xl">
            {sku.description}
          </p>

          <div className="mt-10 grid grid-cols-1 gap-8 border-t border-hairline pt-8 sm:grid-cols-2">
            <div>
              <h2 className="text-[11px] font-medium uppercase tracking-[0.2em] text-ink-muted">
                Ingredients
              </h2>
              <ul className="mt-3 space-y-1.5 text-sm text-ink">
                {sku.ingredients.map((item) => (
                  <li key={item} className="flex items-baseline gap-2">
                    <span
                      className="h-1.5 w-1.5 rounded-full shrink-0 translate-y-[-1px]"
                      style={{ backgroundColor: sku.contentColor }}
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-xs leading-relaxed text-ink-muted">
                <strong className="font-medium text-ink">Allergens:</strong>{' '}
                {sku.allergens}
              </p>
            </div>

            <div>
              <h2 className="text-[11px] font-medium uppercase tracking-[0.2em] text-ink-muted">
                Nutrition / 100g
              </h2>
              <dl className="mt-3 divide-y divide-hairline text-xs">
                <div className="flex justify-between py-1.5">
                  <dt className="text-ink-muted">Energy</dt>
                  <dd className="tabular-nums text-ink">
                    {nutrition.energyKcal} kcal
                  </dd>
                </div>
                <div className="flex justify-between py-1.5">
                  <dt className="text-ink-muted">Fat</dt>
                  <dd className="tabular-nums text-ink">{nutrition.fatGrams}g</dd>
                </div>
                <div className="flex justify-between py-1.5">
                  <dt className="text-ink-muted">Carbohydrates (Sugars)</dt>
                  <dd className="tabular-nums text-ink">
                    {nutrition.carbsGrams}g ({nutrition.sugarsGrams}g)
                  </dd>
                </div>
                <div className="flex justify-between py-1.5">
                  <dt className="text-ink-muted">Protein</dt>
                  <dd className="tabular-nums text-ink">
                    {nutrition.proteinGrams}g
                  </dd>
                </div>
                <div className="flex justify-between py-1.5">
                  <dt className="text-ink-muted">Salt</dt>
                  <dd className="tabular-nums text-ink">
                    {nutrition.saltGrams}g
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 border-t border-hairline pt-7 sm:grid-cols-3">
            <div>
              <h3 className="text-[10px] font-medium uppercase tracking-[0.2em] text-ink-muted">
                SERVING TIPS
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-ink">{sku.tips}</p>
            </div>

            <div>
              <h3 className="text-[10px] font-medium uppercase tracking-[0.2em] text-ink-muted">
                FORMATS
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-ink">
                {sku.formats
                  .map((f) => `${f.label} (€${f.priceEur.toFixed(2)})`)
                  .join(' / ')}
              </p>
            </div>

            <div>
              <h3 className="text-[10px] font-medium uppercase tracking-[0.2em] text-ink-muted">
                SHELF LIFE
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-ink">
                {sku.shelfLife}
              </p>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      id="product-details"
      aria-label={`${sku.name} specifications`}
      className="relative z-15 mx-auto max-w-[1440px] px-5 pb-16 pt-8 sm:px-8 md:px-12 md:pb-24 md:pt-12"
    >
      {/* Balanced 2-column editorial layout when 3D side jar is inactive */}
      <div className="grid grid-cols-1 gap-10 border-t border-hairline pt-8 lg:grid-cols-12 lg:gap-12 lg:items-start">
        <div className="lg:col-span-6">
          <div className="flex flex-wrap items-center gap-3 text-[11px] uppercase tracking-[0.18em] text-ink-muted">
            <span>{sku.labelConfig.batchCode}</span>
            <span aria-hidden="true" className="text-ink/30">
              ·
            </span>
            <span>Harvest {sku.labelConfig.harvestYear}</span>
            <span aria-hidden="true" className="text-ink/30">
              ·
            </span>
            <span>{sku.labelConfig.subtitleStamp}</span>
          </div>

          <p className="mt-5 font-serif text-2xl leading-[1.35] text-ink sm:text-3xl">
            {sku.description}
          </p>

          <div className="mt-8 grid grid-cols-1 gap-6 border-t border-hairline pt-7 sm:grid-cols-2">
            <div>
              <h3 className="text-[10px] font-medium uppercase tracking-[0.2em] text-ink-muted">
                SERVING TIPS
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-ink">{sku.tips}</p>
            </div>

            <div>
              <h3 className="text-[10px] font-medium uppercase tracking-[0.2em] text-ink-muted">
                SHELF LIFE
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-ink">
                {sku.shelfLife}
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 border border-hairline bg-cream p-6 sm:p-8">
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2">
            <div>
              <h2 className="text-[11px] font-medium uppercase tracking-[0.2em] text-ink-muted">
                Ingredients
              </h2>
              <ul className="mt-3 space-y-1.5 text-sm text-ink">
                {sku.ingredients.map((item) => (
                  <li key={item} className="flex items-baseline gap-2">
                    <span
                      className="h-1.5 w-1.5 rounded-full shrink-0 translate-y-[-1px]"
                      style={{ backgroundColor: sku.contentColor }}
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-xs leading-relaxed text-ink-muted">
                <strong className="font-medium text-ink">Allergens:</strong>{' '}
                {sku.allergens}
              </p>
            </div>

            <div>
              <h2 className="text-[11px] font-medium uppercase tracking-[0.2em] text-ink-muted">
                Nutrition / 100g
              </h2>
              <dl className="mt-3 divide-y divide-hairline text-xs">
                <div className="flex justify-between py-1.5">
                  <dt className="text-ink-muted">Energy</dt>
                  <dd className="tabular-nums text-ink">
                    {nutrition.energyKcal} kcal
                  </dd>
                </div>
                <div className="flex justify-between py-1.5">
                  <dt className="text-ink-muted">Fat</dt>
                  <dd className="tabular-nums text-ink">{nutrition.fatGrams}g</dd>
                </div>
                <div className="flex justify-between py-1.5">
                  <dt className="text-ink-muted">Carbohydrates (Sugars)</dt>
                  <dd className="tabular-nums text-ink">
                    {nutrition.carbsGrams}g ({nutrition.sugarsGrams}g)
                  </dd>
                </div>
                <div className="flex justify-between py-1.5">
                  <dt className="text-ink-muted">Protein</dt>
                  <dd className="tabular-nums text-ink">
                    {nutrition.proteinGrams}g
                  </dd>
                </div>
                <div className="flex justify-between py-1.5">
                  <dt className="text-ink-muted">Salt</dt>
                  <dd className="tabular-nums text-ink">
                    {nutrition.saltGrams}g
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-baseline justify-between gap-3 border-t border-hairline pt-4">
            <h3 className="text-[10px] font-medium uppercase tracking-[0.2em] text-ink-muted">
              FORMATS
            </h3>
            <p className="text-xs font-medium text-ink">
              {sku.formats
                .map((f) => `${f.label} (€${f.priceEur.toFixed(2)})`)
                .join(' / ')}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
