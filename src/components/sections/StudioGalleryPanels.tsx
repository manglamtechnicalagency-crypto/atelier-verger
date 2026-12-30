import type { ProductSKU } from '@/config/catalog';

interface PanelProps {
  sku: ProductSKU;
}

export function ProvenancePanel({ sku }: PanelProps) {
  return (
    <article className="w-full shrink-0 snap-start grid grid-cols-1 gap-8 border border-hairline p-6 sm:p-10 md:grid-cols-12 md:items-center">
      <div className="md:col-span-5">
        <p className="text-[11px] uppercase tracking-[0.2em] text-ink-muted">
          01 / 03 · Harvest &amp; Provenance
        </p>
        <h3 className="mt-3 font-serif text-3xl leading-tight text-ink">
          {sku.origin}
        </h3>
        <p className="mt-4 text-sm leading-relaxed text-ink-muted">
          {sku.description}
        </p>
        <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-hairline pt-4 text-xs">
          <div>
            <dt className="text-[10px] uppercase tracking-[0.16em] text-ink-muted">
              Lot Reference
            </dt>
            <dd className="mt-1 font-medium text-ink">
              {sku.labelConfig.batchCode}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] uppercase tracking-[0.16em] text-ink-muted">
              Harvest Vintage
            </dt>
            <dd className="mt-1 font-medium text-ink">
              {sku.labelConfig.harvestYear}
            </dd>
          </div>
        </dl>
      </div>

      <div
        className="md:col-span-7 flex items-center justify-center border border-hairline p-8"
        style={{ backgroundColor: sku.surfaceTint }}
      >
        <svg
          viewBox="0 0 420 240"
          className="w-full max-w-md"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label={`Botanical provenance plate for ${sku.name}`}
        >
          <rect
            x="12"
            y="12"
            width="396"
            height="216"
            stroke="#1C1B18"
            strokeOpacity="0.25"
            strokeWidth="1"
          />
          <circle
            cx="210"
            cy="116"
            r="64"
            fill={sku.contentColor}
            fillOpacity="0.88"
          />
          <circle
            cx="210"
            cy="116"
            r="82"
            stroke="#1C1B18"
            strokeOpacity="0.35"
            strokeDasharray="3 4"
          />
          <path
            d="M126 116 H294 M210 34 V198"
            stroke="#1C1B18"
            strokeOpacity="0.22"
            strokeWidth="0.8"
          />
          <text
            x="210"
            y="114"
            textAnchor="middle"
            fill="#F3F0E9"
            fontSize="16"
            fontFamily="Georgia, serif"
          >
            {sku.titleLines[0]}
          </text>
          <text
            x="210"
            y="133"
            textAnchor="middle"
            fill="#F3F0E9"
            fontSize="12"
            fontFamily="Georgia, serif"
            fontStyle="italic"
          >
            {sku.labelConfig.harvestYear}
          </text>
          <text
            x="28"
            y="34"
            fill="#1C1B18"
            fontSize="9"
            letterSpacing="2"
          >
            {sku.labelConfig.subtitleStamp}
          </text>
          <text
            x="392"
            y="214"
            textAnchor="end"
            fill="#5C584F"
            fontSize="9"
            letterSpacing="1.6"
          >
            {sku.origin.toUpperCase()}
          </text>
        </svg>
      </div>
    </article>
  );
}

export function VesselDetailPanel({ sku }: PanelProps) {
  return (
    <article className="w-full shrink-0 snap-start grid grid-cols-1 gap-8 border border-hairline p-6 sm:p-10 md:grid-cols-12 md:items-center">
      <div className="md:col-span-5">
        <p className="text-[11px] uppercase tracking-[0.2em] text-ink-muted">
          02 / 03 · Glass &amp; Vessel Detail
        </p>
        <h3 className="mt-3 font-serif text-3xl leading-tight text-ink">
          250g &amp; 380g Flint Glass
        </h3>
        <p className="mt-4 text-sm leading-relaxed text-ink-muted">
          Packed warm into thick-walled European flint glass and sealed under
          matte charcoal twist-off caps. The taller 380g cellar vessel scales
          body height by 1.24× while keeping the wrap label proportions
          identical.
        </p>
        <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-hairline pt-4 text-xs">
          <div>
            <dt className="text-[10px] uppercase tracking-[0.16em] text-ink-muted">
              Tasting Jar
            </dt>
            <dd className="mt-1 font-medium text-ink">
              {sku.formats[0].label} · €{sku.formats[0].priceEur.toFixed(2)}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] uppercase tracking-[0.16em] text-ink-muted">
              Pantry Jar
            </dt>
            <dd className="mt-1 font-medium text-ink">
              {sku.formats[1].label} · €{sku.formats[1].priceEur.toFixed(2)}
            </dd>
          </div>
        </dl>
      </div>

      <div className="md:col-span-7 flex items-center justify-center border border-hairline bg-cream p-8">
        <svg
          viewBox="0 0 420 240"
          className="w-full max-w-md"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="250g and 380g glass vessel specification diagram"
        >
          <rect x="92" y="64" width="56" height="12" rx="2" fill="#1C1B18" />
          <rect
            x="84"
            y="80"
            width="72"
            height="112"
            rx="10"
            stroke="#1C1B18"
            strokeWidth="1.2"
          />
          <rect
            x="88"
            y="108"
            width="64"
            height="48"
            fill={sku.contentColor}
            fillOpacity="0.22"
            stroke="#1C1B18"
            strokeWidth="0.8"
          />
          <text
            x="120"
            y="214"
            textAnchor="middle"
            fill="#1C1B18"
            fontSize="10"
            letterSpacing="1.6"
          >
            250G · 1.00×
          </text>

          <rect x="262" y="40" width="56" height="12" rx="2" fill="#1C1B18" />
          <rect
            x="254"
            y="56"
            width="72"
            height="136"
            rx="10"
            stroke="#1C1B18"
            strokeWidth="1.2"
          />
          <rect
            x="258"
            y="92"
            width="64"
            height="56"
            fill={sku.contentColor}
            fillOpacity="0.22"
            stroke="#1C1B18"
            strokeWidth="0.8"
          />
          <text
            x="290"
            y="214"
            textAnchor="middle"
            fill="#1C1B18"
            fontSize="10"
            letterSpacing="1.6"
          >
            380G · 1.24×
          </text>

          <line
            x1="54"
            y1="192"
            x2="366"
            y2="192"
            stroke="#2954B8"
            strokeDasharray="3 3"
          />
        </svg>
      </div>
    </article>
  );
}

export function PairingPanel({ sku }: PanelProps) {
  return (
    <article className="w-full shrink-0 snap-start grid grid-cols-1 gap-8 border border-hairline p-6 sm:p-10 md:grid-cols-12 md:items-center">
      <div className="md:col-span-5">
        <p className="text-[11px] uppercase tracking-[0.2em] text-ink-muted">
          03 / 03 · Pantry Pairing
        </p>
        <h3 className="mt-3 font-serif text-3xl leading-tight text-ink">
          At the Table
        </h3>
        <p className="mt-4 text-sm leading-relaxed text-ink">{sku.tips}</p>
        <p className="mt-3 text-xs leading-relaxed text-ink-muted">
          {sku.shelfLife}
        </p>
      </div>

      <div
        className="md:col-span-7 flex items-center justify-center border border-hairline p-8"
        style={{ backgroundColor: sku.surfaceTint }}
      >
        <svg
          viewBox="0 0 420 240"
          className="w-full max-w-md"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="Table pairing composition"
        >
          <circle
            cx="210"
            cy="120"
            r="86"
            fill="#F3F0E9"
            stroke="#1C1B18"
            strokeWidth="1.1"
          />
          <circle
            cx="210"
            cy="120"
            r="62"
            stroke="#1C1B18"
            strokeOpacity="0.25"
            strokeWidth="0.9"
          />
          <circle
            cx="210"
            cy="120"
            r="28"
            fill={sku.contentColor}
            fillOpacity="0.85"
          />
          <text
            x="210"
            y="192"
            textAnchor="middle"
            fill="#5C584F"
            fontSize="8.5"
            letterSpacing="1.8"
          >
            {`${sku.labelConfig.nutritionPer100g.energyKcal} KCAL / 100G`}
          </text>
        </svg>
      </div>
    </article>
  );
}
