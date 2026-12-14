// Run with node scripts/render-jars.cjs after changing the models or labels.
// Generates transparent loading and non-WebGL views from the live shaders.
const fs = require('node:fs');
const ts = require('typescript');
const { chromium } = require('playwright');

async function render() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage();
    await page.route('http://studio.local/**', route => {
      const file = new URL(route.request().url()).pathname.slice(1);
      if (!file) return route.fulfill({ contentType: 'text/html', body: '<!doctype html>' });
      const body = file.endsWith('.ts')
        ? ts.transpileModule(fs.readFileSync(file, 'utf8'), {
            compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
          }).outputText.replaceAll("'three'", "'/node_modules/three/build/three.module.js'")
        : fs.readFileSync(file, 'utf8');
      return route.fulfill({ contentType: 'text/javascript', body });
    });
    await page.goto('http://studio.local/');
    const images = await page.evaluate(async () => {
      const T = await import('/node_modules/three/build/three.module.js');
      const { ATELIER_CATALOG } = await import('/src/config/catalog.ts');
      const { jarVertex, jarFragment } = await import('/src/shaders/jarStudio.ts');
      const utils = await import('/src/lib/three-utils.ts');
      const geo = utils.getSharedJarGeometries();
      const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
      const results = {};
      for (const sku of ATELIER_CATALOG) {
        for (const format of sku.formats) {
          const h = Math.round(850 * format.scaleY);
          renderer.setSize(500, h);
          const camera = new T.PerspectiveCamera(19.2, 500 / h, .1, 20);
          camera.position.z = 6.6 * format.scaleY;
          const scene = new T.Scene();
          scene.rotation.x = .045;
          scene.scale.y = format.scaleY;
          const pulp = utils.createPreserveTexture(sku);
          const label = utils.createWrapLabelTexture(sku, format.label);
          const layers = { PRESERVE: geo.contentsGeometry, GLASS: geo.glassGeometry,
            PAPER: geo.labelGeometry, LID: geo.lidGeometry };
          for (const [i, [part, geometry]] of Object.entries(layers).entries()) {
            const mesh = new T.Mesh(geometry, new T.ShaderMaterial({
              defines: { [part]: 1 }, vertexShader: jarVertex, fragmentShader: jarFragment,
              transparent: true, depthWrite: part !== 'GLASS',
              uniforms: { surface: { value: part === 'PAPER' ? label : pulp }, opacity: { value: 1 } }
            }));
            mesh.renderOrder = i + 1;
            scene.add(mesh);
          }
          renderer.render(scene, camera);
          results[sku.id + '-' + format.label] = renderer.domElement.toDataURL('image/webp', .91).split(',')[1];
          scene.children.forEach(m => m.material.dispose());
          pulp.dispose();
          label.dispose();
        }
      }
      return results;
    });
    fs.mkdirSync('public/jars', { recursive: true });
    for (const [name, data] of Object.entries(images)) {
      fs.writeFileSync('public/jars/' + name + '.webp', Buffer.from(data, 'base64'));
    }
  } finally {
    await browser.close();
  }
}
render().catch(err => { console.error(err); process.exitCode = 1; });
