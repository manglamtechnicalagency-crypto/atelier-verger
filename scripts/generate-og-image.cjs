const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');

const projectRoot = path.resolve(__dirname, '..');
const jarPath = path.join(
  projectRoot,
  'public',
  'jars',
  'mirabelle-de-lorraine-380g.webp',
);
const outputPath = path.join(projectRoot, 'public', 'og-image.png');

async function generateOgImage() {
  const jarPng = await sharp(jarPath)
    .resize({ width: 300, height: 600, fit: 'inside' })
    .png()
    .toBuffer();
  const svg = `
<svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <filter id="shadow" x="-40%" y="-20%" width="180%" height="160%">
      <feDropShadow dx="0" dy="18" stdDeviation="18" flood-color="#17251d" flood-opacity="0.28"/>
    </filter>
    <linearGradient id="green" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#49694f"/>
      <stop offset="1" stop-color="#294536"/>
    </linearGradient>
  </defs>

  <rect width="1200" height="630" fill="#f5f0e6"/>
  <rect x="0" y="0" width="24" height="630" fill="#c98a32"/>
  <rect x="790" y="0" width="410" height="630" fill="url(#green)"/>
  <circle cx="1000" cy="300" r="220" fill="#6f8d68" opacity="0.28"/>
  <circle cx="1124" cy="66" r="92" fill="#c98a32" opacity="0.85"/>

  <g fill="#294536" font-family="Arial, Helvetica, sans-serif">
    <text x="92" y="88" font-size="20" letter-spacing="5" font-weight="700">ATELIER VERGER</text>
    <text x="92" y="119" font-size="13" letter-spacing="3" fill="#6c716a">SMALL-BATCH PRESERVES · LORRAINE</text>
  </g>

  <g fill="#294536" font-family="Georgia, 'Times New Roman', serif">
    <text x="88" y="255" font-size="74">Fruit, kept</text>
    <text x="88" y="338" font-size="74" font-style="italic">at its best.</text>
  </g>

  <path d="M92 380 H280" stroke="#c98a32" stroke-width="4"/>
  <g fill="#5c665e" font-family="Arial, Helvetica, sans-serif">
    <text x="92" y="425" font-size="19">Orchard fruit and garden vegetables,</text>
    <text x="92" y="454" font-size="19">slowly cooked and jarred in glass.</text>
  </g>

  <g fill="#294536" font-family="Arial, Helvetica, sans-serif">
    <text x="92" y="548" font-size="14" letter-spacing="2">NANCY · FRANCE</text>
    <text x="92" y="578" font-size="12" letter-spacing="2" fill="#8b6b3a">HANDMADE IN LORRAINE</text>
  </g>

</svg>`;

  await sharp(Buffer.from(svg))
    .composite([{ input: jarPng, left: 845, top: 30 }])
    .png()
    .toFile(outputPath);
  console.log(`Generated ${path.relative(projectRoot, outputPath)}`);
}

generateOgImage().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
