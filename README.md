<p align="center">
  <img src="public/og-image.png" alt="Atelier Verger artisanal preserves — immersive digital catalogue" width="100%">
</p>

<h1 align="center">ATELIER VERGER</h1>
<p align="center"><strong>An immersive digital boutique for artisan fruit preserves and orchard condiments.</strong></p>
<p align="center"><a href="https://atelier-verger.pages.dev/">Explore the experience</a> · Next.js · Three.js · GSAP · Tailwind CSS</p>

---

## About the project

Atelier Verger is a concept website developed by [Manglam Technical Agency](https://manglamtechnicalagency.com/) to showcase how premium food brands can translate their craftsmanship into an interactive digital retail experience.

The experience pairs an editorial cream-and-ink visual identity with a three-dimensional jar carousel, scroll-driven product exploration and carefully structured product information. Visitors can browse six preserves, explore their individual stories, compare jar formats and assemble a shopping bag.

> **Project scope:** This is a portfolio concept and catalogue demonstration, not a verified food producer or operational ecommerce store. The product origins, ingredients, nutrition, availability and prices are illustrative catalogue content. No payment gateway, inventory system, shipping integration or server-side order fulfillment is connected.

## Experience highlights

| Feature | Implementation |
| --- | --- |
| Immersive homepage | Interactive 3D polar carousel featuring six distinct products. |
| Product storytelling | Dedicated static product routes, original product narratives, jar imagery, ingredient details and related products. |
| Interactive jar formats | Two presentation sizes (250g and 380g), with separate price and scale configurations. |
| Motion design | GSAP animation, Lenis scrolling and synchronized WebGL scenes. |
| Shopping bag | Persistent client-side cart, separate format variants, quantity controls, removal and calculated totals. |
| Inquiry experience | Client-side validation, locally generated inquiry reference, copyable summary and email preparation. |
| Responsive and accessible UI | Adaptive layouts, navigation controls, skip link, keyboard focus management and responsive browser tests. |
| Search foundations | Page metadata, social sharing image, sitemap and robots configuration. |

## The collection

All six products are defined in [`src/config/catalog.ts`](src/config/catalog.ts).

| Product | 250g | 380g |
| --- | ---: | ---: |
| Lorraine Mirabelle Plum | €9.50 | €13.50 |
| Slow-Roasted Tomato & Basil | €10.50 | €14.80 |
| Saffron Williams Pear | €11.00 | €15.50 |
| Solliès Violet Fig | €10.00 | €14.20 |
| Artichoke & Wild Thyme | €12.00 | €16.80 |
| Basque Black Cherry | €10.80 | €15.00 |

<p align="center">
  <img src="public/jars/mirabelle-de-lorraine-250g.webp" alt="Mirabelle plum jar" width="29%">
  <img src="public/jars/poires-williams-safran-250g.webp" alt="Saffron pear jar" width="29%">
  <img src="public/jars/cerises-noires-itxassou-250g.webp" alt="Black cherry jar" width="29%">
</p>

## Technical stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 15.5 (App Router), React 19 |
| Language | TypeScript |
| Styling | Tailwind CSS 4, custom CSS, Cormorant Garamond and Plus Jakarta Sans |
| 3D rendering | Three.js, React Three Fiber and Drei |
| Motion | GSAP and Lenis |
| Client state | Zustand, localStorage |
| Browser QA | Playwright |
| Deployment | Next.js static export, Cloudflare Pages / Workers static assets configuration |

The 3D canvas is loaded on the client through a deferred loader. The scene bridge coordinates the visual layer with the DOM, while the catalogue remains the central source for product attributes and pricing. Jar artwork is served locally from `public/jars/`.

## Local development

Use Node.js 22 LTS or another supported Node.js release and npm.

```bash
git clone https://github.com/manglamtechnicalagency-crypto/atelier-verger.git
cd atelier-verger
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server. |
| `npm run typecheck` | Run TypeScript checks. |
| `npm run build` | Generate a standard Next.js production build. |
| `npm start` | Serve that production build. |
| `npm run build:cf` | Generate a static Cloudflare export in `out/`. |
| `npm run generate:og` | Regenerate the social preview artwork using the project script. |

## Project structure

```text
atelier-verger/
├── src/
│   ├── app/                   # Routes, layout, metadata, styles
│   │   └── product/[slug]/     # Static product detail pages
│   ├── components/
│   │   ├── motion/            # Motion providers and coordination
│   │   ├── sections/          # Carousel, product story, gallery, cross-sell
│   │   ├── ui/                # Header, footer, cart drawer, cursor
│   │   └── webgl/             # Jar meshes, canvas, carousel and detail scenes
│   ├── config/catalog.ts      # Six products and their two formats
│   ├── hooks/                 # Interaction and focus-management hooks
│   ├── lib/                   # Scene bridge, cart store, carousel, utilities
│   └── shaders/               # WebGL shader resources
├── public/
│   ├── jars/                  # Twelve product-format WebP images
│   ├── og-image.png            # Social preview
│   └── _headers               # Static hosting response headers
├── scripts/                   # Jar and preview image utilities
├── tests/                     # E2E, edge-case and visual-audit suites
├── next.config.ts
├── playwright.config.ts
└── wrangler.jsonc
```

## Inquiry and commerce behavior

The shopping bag persists locally in the visitor's browser and calculates subtotals from the catalogue. The inquiry form validates a name and email address, builds a local reference and creates a summary that can be copied or prepared for email. A displayed confirmation does **not** mean that a merchant has received an order. A production ecommerce or inquiry backend would require an authorized business destination, server-side validation, privacy controls, pricing verification and fulfillment integration.

## Quality assurance

Run the application against the existing Playwright suite:

```bash
npm run typecheck
npm run build
npx playwright install chromium
npx playwright test
```

The test configuration serves the standard production build on port 3099 and includes:

- Desktop: 1440 × 900
- Laptop: 1280 × 720
- Mobile touch emulation: 390 × 844
- Carousel wraparound, navigation and product transitions
- Format-specific cart quantities, subtotal calculation and persistence
- Runtime errors, WebGL context-loss monitoring and visual checks

WebGL tests use Chromium's software rendering configuration. Real-device GPU performance, visual stability and accessibility should also be reviewed before a production release. Automated coverage is not a claim of universal device compatibility.

## Deployment

The public concept experience is at [atelier-verger.pages.dev](https://atelier-verger.pages.dev/).

For a Cloudflare static release:

```bash
npm ci
npm run typecheck
npm run build:cf
```

Deploy the generated `out/` directory to the intended Cloudflare Pages project. The repository also includes a Wrangler static-assets configuration for a Workers-based deployment; confirm the intended hosting product and environment before publishing.

Set `NEXT_PUBLIC_SITE_URL` to the actual production origin when building. The current metadata defaults to `https://atelier-verger.pages.dev`. Use an isolated preview for testing before promoting changes to production.

## Developed by

**Manglam Technical Agency**  
Immersive websites, digital products, creative development and automation.

[Agency website](https://manglamtechnicalagency.com/)

Review third-party dependency, font and artwork usage rights before redistribution. The repository's existing visibility and asset ownership terms are unchanged.
