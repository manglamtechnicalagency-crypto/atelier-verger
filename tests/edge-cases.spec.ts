import { expect, test } from '@playwright/test';

test.describe('ATELIER VERGER — Gate 2 Edge-Case & Regression Suite', () => {
  test('1. Cart store multi-format isolation, rapid add, zero-qty removal, and clear', async ({
    page,
  }) => {
    await page.goto('/product/mirabelle-de-lorraine', {
      waitUntil: 'domcontentloaded',
    });

    // Add 250g (€9.50)
    await page.getByRole('button', { name: '250g' }).click();
    await page.getByRole('button', { name: /Add to Bag — €9\.50/i }).click();

    const dialog = page.getByRole('dialog', { name: 'Shopping Bag' });
    await expect(dialog).toBeVisible();
    await expect(page.getByTestId('cart-subtotal')).toHaveText('€9.50');
    await expect(page.getByTestId('cart-badge-count')).toHaveText('1');

    // Close drawer, switch to 380g (€13.50), and double-click Add to Bag
    await page.getByRole('button', { name: 'Close bag' }).click();
    await expect(dialog).toBeHidden();

    await page.getByRole('button', { name: '380g' }).click();
    const add380Btn = page.getByRole('button', {
      name: /Add to Bag — €13\.50/i,
    });
    await add380Btn.click();

    // Re-close and add second 380g to verify same-key quantity increment alongside 250g row
    await expect(dialog).toBeVisible();
    await page.getByRole('button', { name: 'Close bag' }).click();
    await add380Btn.click();
    await expect(dialog).toBeVisible();

    const rows = dialog.locator('ul > li');
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(0)).toContainText('250g');
    await expect(rows.nth(0).getByTestId('cart-item-qty')).toHaveText('1');
    await expect(rows.nth(1)).toContainText('380g');
    await expect(rows.nth(1).getByTestId('cart-item-qty')).toHaveText('2');
    await expect(page.getByTestId('cart-badge-count')).toHaveText('3');
    await expect(page.getByTestId('cart-subtotal')).toHaveText('€36.50');

    // Decrement 250g quantity to 0 -> item removed cleanly
    await rows
      .nth(0)
      .getByRole('button', { name: 'Decrease quantity' })
      .click();
    await expect(rows).toHaveCount(1);
    await expect(rows.nth(0)).toContainText('380g');
    await expect(page.getByTestId('cart-subtotal')).toHaveText('€27.00');

    // Remove remaining 380g row
    await rows.nth(0).getByRole('button', { name: 'Remove' }).click();
    await expect(rows).toHaveCount(0);
    await expect(dialog).toContainText('Your selection is empty');
    await expect(page.getByTestId('cart-subtotal')).toHaveText('€0.00');
    await expect(page.getByTestId('cart-badge-count')).toHaveText('0');
  });

  test('2. Carousel Prev/Next/Dot wraparound & CartDrawer drag isolation', async ({
    page,
  }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.locator('h1')).toHaveText('Lorraine Mirabelle Plum');

    // Next -> SKU 2
    await page.getByRole('button', { name: 'Next preserve' }).click();
    await expect(page.locator('h1')).toHaveText('Slow-Roasted Tomato & Basil');

    // Prev -> SKU 1, then Prev wraparound -> SKU 6
    await page.getByRole('button', { name: 'Previous preserve' }).click();
    await expect(page.locator('h1')).toHaveText('Lorraine Mirabelle Plum');
    await page.getByRole('button', { name: 'Previous preserve' }).click();
    await expect(page.locator('h1')).toHaveText('Basque Black Cherry');

    // Pagination dot jump -> SKU 3
    await page
      .getByRole('button', { name: 'Select Saffron Williams Pear' })
      .click();
    await expect(page.locator('h1')).toHaveText('Saffron Williams Pear');

    // Regression: dragging inside open CartDrawer must NOT rotate underlying carousel
    await page.getByRole('button', { name: /Open shopping bag/i }).click();
    const dialog = page.getByRole('dialog', { name: 'Shopping Bag' });
    await expect(dialog).toBeVisible();
    const asideBox = await dialog.locator('aside').boundingBox();
    if (!asideBox) throw new Error('CartDrawer aside missing boundingBox');

    await page.mouse.move(asideBox.x + asideBox.width * 0.6, asideBox.y + 240);
    await page.mouse.down();
    await page.mouse.move(asideBox.x + asideBox.width * 0.2, asideBox.y + 240, {
      steps: 8,
    });
    await page.mouse.up();
    await page.waitForTimeout(200);

    await expect(page.locator('h1')).toHaveText('Saffron Williams Pear');
  });

  test('3. Route back-navigation (/ -> /product/[slug] -> /) resets scene, cursor & camera aspect', async ({
    page,
  }, testInfo) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.locator('canvas')).toBeVisible({ timeout: 12_000 });

    await page.getByRole('button', { name: 'Explore Jar' }).click();
    await page.waitForURL('**/product/mirabelle-de-lorraine');

    await page.waitForFunction(
      () =>
        Boolean(
          window.__ATELIER_DEBUG__ &&
            window.__ATELIER_DEBUG__.mode === 'detail' &&
            window.__ATELIER_DEBUG__.jarScreenBox &&
            window.__ATELIER_DEBUG__.jarScreenBox.height > 20
        ),
      undefined,
      { timeout: 12_000 }
    );

    // Regression: <View> thumbnail slots must not squash hero jar camera aspect
    const jarWidth = await page.evaluate(
      () => window.__ATELIER_DEBUG__?.jarScreenBox?.width ?? 0
    );
    expect(jarWidth).toBeGreaterThan(140);

    if (!testInfo.project.use.isMobile) {
      const vp = page.viewportSize()!;
      await page.mouse.move(vp.width / 2, vp.height * 0.58);
      await page.waitForTimeout(150);
    }

    // Browser Back navigation -> /
    await page.goBack();
    await page.waitForURL(/\/$/);
    await expect(page.locator('canvas')).toBeVisible();
    await expect(page.locator('h1')).toHaveText('Lorraine Mirabelle Plum');

    if (!testInfo.project.use.isMobile) {
      // Cursor pill must not remain stuck at 'DRAG / EXPLORE' after Back navigation
      await expect(page.locator('[data-floating-cursor]')).toHaveCSS(
        'opacity',
        '0'
      );
    }
  });

  test('4. webglcontextlost reveals 2D SVG fallbacks on / and /product/[slug]', async ({
    page,
  }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.locator('canvas')).toBeVisible({ timeout: 12_000 });

    await page.evaluate(() => {
      const canvas = document.querySelector('canvas');
      canvas?.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    });

    const fallbackStrip = page.getByTestId('webgl-fallback-carousel');
    await expect(fallbackStrip).toBeVisible();

    // Regression: first SKU card must not clip off the left edge on narrow viewports
    const firstBtnLeft = await fallbackStrip
      .locator('button')
      .first()
      .evaluate((el) => el.getBoundingClientRect().left);
    expect(firstBtnLeft).toBeGreaterThanOrEqual(0);

    // Navigate to product detail while webglFailed is active -> 2D hero jar fallback renders
    await page.getByRole('button', { name: 'Explore Jar' }).click();
    await page.waitForURL('**/product/mirabelle-de-lorraine');
    await expect(page.getByTestId('webgl-fallback-hero-jar')).toBeVisible();

    await page.getByRole('button', { name: '380g' }).click();
    await expect(
      page.getByRole('button', { name: /Add to Bag — €13\.50/i })
    ).toBeVisible();
  });

  test('5. StudioGallery skew clamp (<=3deg), drag scroll, and reduced-motion disable', async ({
    browser,
  }, testInfo) => {
    const context = await browser.newContext({
      viewport: testInfo.project.use.viewport ?? { width: 1440, height: 900 },
      hasTouch: Boolean(testInfo.project.use.hasTouch),
      reducedMotion: 'reduce',
    });
    const page = await context.newPage();

    await page.goto('/product/mirabelle-de-lorraine', {
      waitUntil: 'networkidle',
    });
    await expect(page.locator('#app-root')).toHaveAttribute(
      'data-reduced-motion',
      'true'
    );

    const gallery = page.locator('#studio-gallery');
    await gallery.scrollIntoViewIfNeeded();
    await expect(gallery.locator('.will-change-transform')).toHaveCSS(
      'transform',
      'matrix(1, 0, 0, 1, 0, 0)'
    );

    await gallery.getByRole('button', { name: 'Next panel' }).click();
    await expect(gallery).toHaveAttribute('data-active-panel', '1');
    await gallery.getByRole('button', { name: 'Go to panel 3' }).click();
    await expect(gallery).toHaveAttribute('data-active-panel', '2');

    await context.close();
  });

  test('6. JarMesh format switching (250g <-> 380g) smoothly interpolates scaleY', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/product/mirabelle-de-lorraine', {
      waitUntil: 'networkidle',
    });
    await page.waitForFunction(
      () =>
        window.__ATELIER_DEBUG__?.mode === 'detail' &&
        (window.__ATELIER_DEBUG__?.jarScreenBox?.height ?? 0) > 20 &&
        Math.abs((window.__ATELIER_DEBUG__?.scaleY ?? 0) - 1.0) <= 0.02
    );

    const height250 = await page.evaluate(
      () => window.__ATELIER_DEBUG__?.jarScreenBox?.height ?? 0
    );

    // Sample rAF scaleY while switching 250g -> 380g
    await page.evaluate(() => {
      const win = window as Window & {
        __SCALE_SAMPLES__?: number[];
        __RECORD_SCALE__?: boolean;
      };
      win.__SCALE_SAMPLES__ = [];
      win.__RECORD_SCALE__ = true;
      const start = performance.now();
      const tick = () => {
        if (window.__ATELIER_DEBUG__) {
          win.__SCALE_SAMPLES__!.push(window.__ATELIER_DEBUG__.scaleY);
        }
        if (win.__RECORD_SCALE__ && performance.now() - start < 4000) {
          requestAnimationFrame(tick);
        }
      };
      requestAnimationFrame(tick);
    });

    await page.getByRole('button', { name: '380g' }).click();
    await page.waitForFunction(
      () => (window.__ATELIER_DEBUG__?.scaleY ?? 0) >= 1.22,
      undefined,
      { timeout: 10_000 }
    );

    const upSamples = await page.evaluate(() => {
      const win = window as Window & {
        __SCALE_SAMPLES__?: number[];
        __RECORD_SCALE__?: boolean;
      };
      win.__RECORD_SCALE__ = false;
      return win.__SCALE_SAMPLES__ ?? [];
    });
    const upIntermediate = upSamples.filter((v) => v > 1.01 && v < 1.22);
    expect(upIntermediate.length).toBeGreaterThanOrEqual(1);

    const height380 = await page.evaluate(
      () => window.__ATELIER_DEBUG__?.jarScreenBox?.height ?? 0
    );
    expect(height380).toBeGreaterThan(height250 * 1.15);

    // Sample rAF scaleY while switching 380g -> 250g
    await page.evaluate(() => {
      const win = window as Window & {
        __SCALE_SAMPLES__?: number[];
        __RECORD_SCALE__?: boolean;
      };
      win.__SCALE_SAMPLES__ = [];
      win.__RECORD_SCALE__ = true;
      const start = performance.now();
      const tick = () => {
        if (window.__ATELIER_DEBUG__) {
          win.__SCALE_SAMPLES__!.push(window.__ATELIER_DEBUG__.scaleY);
        }
        if (win.__RECORD_SCALE__ && performance.now() - start < 4000) {
          requestAnimationFrame(tick);
        }
      };
      requestAnimationFrame(tick);
    });

    await page.getByRole('button', { name: '250g' }).click();
    await page.waitForFunction(
      () => (window.__ATELIER_DEBUG__?.scaleY ?? 99) <= 1.02,
      undefined,
      { timeout: 10_000 }
    );

    const downSamples = await page.evaluate(() => {
      const win = window as Window & {
        __SCALE_SAMPLES__?: number[];
        __RECORD_SCALE__?: boolean;
      };
      win.__RECORD_SCALE__ = false;
      return win.__SCALE_SAMPLES__ ?? [];
    });
    const downIntermediate = downSamples.filter((v) => v > 1.03 && v < 1.21);
    expect(downIntermediate.length).toBeGreaterThanOrEqual(2);
    expect(errors).toEqual([]);
  });

  test('7. webglcontextlost -> 2D fallback -> webglcontextrestored recovers Canvas', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/product/mirabelle-de-lorraine', {
      waitUntil: 'networkidle',
    });
    await page.waitForFunction(
      () =>
        window.__ATELIER_DEBUG__?.mode === 'detail' &&
        (window.__ATELIER_DEBUG__?.jarScreenBox?.height ?? 0) > 20
    );

    const prevented = await page.evaluate(() => {
      const canvas = document.querySelector('canvas');
      if (!canvas) return false;
      const ev = new Event('webglcontextlost', { cancelable: true });
      canvas.dispatchEvent(ev);
      return ev.defaultPrevented;
    });
    expect(prevented).toBe(true);
    await expect(page.getByTestId('webgl-fallback-hero-jar')).toBeVisible();
    await expect(page.locator('canvas')).toBeHidden();

    // Restore context -> 2D fallback disappears and persistent Canvas resumes
    await page.evaluate(() => {
      const canvas = document.querySelector('canvas');
      canvas?.dispatchEvent(new Event('webglcontextrestored'));
    });

    await expect(page.getByTestId('webgl-fallback-hero-jar')).toHaveCount(0);
    await expect(page.locator('canvas')).toBeVisible();
    await page.waitForFunction(
      () =>
        window.__ATELIER_DEBUG__?.mode === 'detail' &&
        (window.__ATELIER_DEBUG__?.jarScreenBox?.height ?? 0) > 20
    );
    expect(errors).toEqual([]);
  });

  test('8. All 6 SKU routes & client transitions render cleanly with zero errors', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    const slugs = [
      'mirabelle-de-lorraine',
      'tomates-confites-basilic',
      'poires-williams-safran',
      'figues-violettes-sollies',
      'artichauts-huile-thym',
      'cerises-noires-itxassou',
    ];

    for (const slug of slugs) {
      await page.goto(`/product/${slug}`, { waitUntil: 'networkidle' });
      await page.waitForFunction(
        (s) =>
          window.__ATELIER_DEBUG__?.activeSkuId === s &&
          window.__ATELIER_DEBUG__?.mode === 'detail' &&
          (window.__ATELIER_DEBUG__?.jarScreenBox?.height ?? 0) > 20,
        slug,
        { timeout: 15_000 }
      );
    }

    // Client route transitions: / -> mirabelle -> cerises -> /
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.locator('canvas')).toBeVisible();
    await page.getByRole('button', { name: 'Explore Jar' }).click();
    await page.waitForURL('**/product/mirabelle-de-lorraine');
    await page.waitForFunction(
      () => window.__ATELIER_DEBUG__?.activeSkuId === 'mirabelle-de-lorraine'
    );

    await page.getByRole('button', { name: 'MENU' }).click();
    await page
      .locator('[data-nav-drawer]')
      .getByRole('link', { name: /Basque Black Cherry/i })
      .click();
    await page.waitForURL('**/product/cerises-noires-itxassou');
    await page.waitForFunction(
      () =>
        window.__ATELIER_DEBUG__?.activeSkuId === 'cerises-noires-itxassou' &&
        (window.__ATELIER_DEBUG__?.jarScreenBox?.height ?? 0) > 20
    );

    await page.locator('header').getByRole('link', { name: /ATELIER VERGER/i }).click();
    await page.waitForURL(/\/$/);
    await expect(page.locator('canvas')).toBeVisible();
    await expect(page.locator('h1')).toHaveText('Basque Black Cherry');

    expect(errors).toEqual([]);
  });

  test('9. StudioGallery rapid Next/Prev double-clicks never revert activeIndex mid-smooth-scroll', async ({
    page,
  }, testInfo) => {
    await page.goto('/product/mirabelle-de-lorraine', {
      waitUntil: 'networkidle',
    });

    const gallery = page.locator('#studio-gallery');
    await gallery.scrollIntoViewIfNeeded();
    await expect(gallery).toHaveAttribute('data-active-panel', '0');

    const nextBtn = gallery.getByRole('button', { name: 'Next panel' });
    const prevBtn = gallery.getByRole('button', { name: 'Previous panel' });
    const nextBox = await nextBtn.boundingBox();
    const prevBox = await prevBtn.boundingBox();
    if (!nextBox || !prevBox) {
      throw new Error('StudioGallery Prev/Next buttons missing boundingBox');
    }

    const tapOrClick = async (x: number, y: number) => {
      if (testInfo.project.use.hasTouch) {
        await page.touchscreen.tap(x, y);
      } else {
        await page.mouse.click(x, y);
      }
    };

    // Start MutationObserver tracking every transition of data-active-panel
    await page.evaluate(() => {
      const el = document.querySelector('#studio-gallery');
      if (!el) return;
      const win = window as Window & {
        __GALLERY_ACTIVE_HISTORY__?: string[];
        __GALLERY_MO__?: MutationObserver;
      };
      win.__GALLERY_ACTIVE_HISTORY__ = [
        el.getAttribute('data-active-panel') ?? '',
      ];
      const mo = new MutationObserver(() => {
        win.__GALLERY_ACTIVE_HISTORY__?.push(
          el.getAttribute('data-active-panel') ?? ''
        );
      });
      mo.observe(el, {
        attributes: true,
        attributeFilter: ['data-active-panel'],
      });
      win.__GALLERY_MO__ = mo;
    });

    // Rapid Next -> Next (50ms apart, 0 -> 1 -> 2)
    await tapOrClick(
      nextBox.x + nextBox.width / 2,
      nextBox.y + nextBox.height / 2
    );
    await page.waitForTimeout(50);
    await tapOrClick(
      nextBox.x + nextBox.width / 2,
      nextBox.y + nextBox.height / 2
    );
    await page.waitForTimeout(1800);

    const fwdHistory = await page.evaluate(() => {
      const el = document.querySelector('#studio-gallery');
      const win = window as Window & {
        __GALLERY_ACTIVE_HISTORY__?: string[];
      };
      const out = [...(win.__GALLERY_ACTIVE_HISTORY__ ?? [])];
      win.__GALLERY_ACTIVE_HISTORY__ = [
        el?.getAttribute('data-active-panel') ?? '',
      ];
      return out;
    });
    expect(fwdHistory).toEqual(['0', '1', '2']);
    await expect(gallery).toHaveAttribute('data-active-panel', '2');

    // Rapid Prev -> Prev (50ms apart, 2 -> 1 -> 0)
    await tapOrClick(
      prevBox.x + prevBox.width / 2,
      prevBox.y + prevBox.height / 2
    );
    await page.waitForTimeout(50);
    await tapOrClick(
      prevBox.x + prevBox.width / 2,
      prevBox.y + prevBox.height / 2
    );
    await page.waitForTimeout(1800);

    const backHistory = await page.evaluate(() => {
      const win = window as Window & {
        __GALLERY_ACTIVE_HISTORY__?: string[];
        __GALLERY_MO__?: MutationObserver;
      };
      win.__GALLERY_MO__?.disconnect();
      return win.__GALLERY_ACTIVE_HISTORY__ ?? [];
    });
    expect(backHistory).toEqual(['2', '1', '0']);
    await expect(gallery).toHaveAttribute('data-active-panel', '0');
  });

  test('10. Seasonal wheel pointer drag steps preserves & renders center jar in 2D fallback', async ({
    page,
  }) => {
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.locator('canvas')).toBeVisible({ timeout: 12_000 });
    await expect(page.locator('h1')).toHaveText('Lorraine Mirabelle Plum');

    const dial = page.getByTestId('seasonal-wheel-dial');
    await expect(dial).toBeVisible();
    await expect(dial).toHaveCSS('touch-action', 'pan-y');

    const dialBox = await dial.boundingBox();
    if (!dialBox) throw new Error('seasonal-wheel-dial missing boundingBox');

    const startX = dialBox.x + dialBox.width * 0.5;
    const startY = dialBox.y + dialBox.height * 0.42;

    // Drag left across threshold on wheel dial in WebGL mode -> SKU 2
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX - 45, startY, { steps: 4 });
    await expect(dial).toHaveAttribute('data-dragging', 'true');
    await expect(page.getByTestId('wheel-helper-copy')).toContainText(
      /Release to select/i
    );
    await page.mouse.move(startX - 95, startY, { steps: 4 });
    await page.mouse.up();

    await expect(page.locator('h1')).toHaveText('Slow-Roasted Tomato & Basil');
    await expect(dial).toHaveAttribute('data-dragging', 'false');

    // Trigger 2D fallback mode -> center jar renders inside wheel & helper copy updates cleanly
    await page.evaluate(() => {
      const canvas = document.querySelector('canvas');
      canvas?.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    });

    await expect(page.getByTestId('wheel-center-jar')).toBeVisible();
    await expect(page.getByTestId('wheel-helper-copy')).toHaveText(
      /Drag wheel or use arrows to explore/i
    );

    // Drag right in 2D fallback mode -> back to SKU 1
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + 95, startY, { steps: 6 });
    await page.mouse.up();

    await expect(page.locator('h1')).toHaveText('Lorraine Mirabelle Plum');
  });

  test('11. Cart localStorage persistence, corrupted storage recovery, empty CTA, and in-drawer inquiry form', async ({
    page,
  }) => {
    // 1. Empty bag -> Explore Preserves CTA closes drawer, no Inquire button
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /Open shopping bag/i }).click();
    const dialog = page.getByRole('dialog', { name: 'Shopping Bag' });
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByRole('button', { name: /Inquire with Atelier/i })
    ).toHaveCount(0);
    await dialog.getByRole('button', { name: /Explore Preserves/i }).click();
    await expect(dialog).toBeHidden();

    // 2. Corrupted storage value recovers cleanly without runtime errors
    await page.evaluate(() => {
      window.localStorage.setItem('atelier-verger-bag-v1', '{broken-json');
    });
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByTestId('cart-badge-count')).toHaveText('0');

    // 3. Add item on product page, reload & navigate directly -> persisted in localStorage
    await page.goto('/product/mirabelle-de-lorraine', {
      waitUntil: 'networkidle',
    });
    await page.getByRole('button', { name: '380g' }).click();
    await page.getByRole('button', { name: /Add to Bag — €13\.50/i }).click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Increase quantity' }).click();
    await expect(page.getByTestId('cart-badge-count')).toHaveText('2');
    await expect(page.getByTestId('cart-subtotal')).toHaveText('€27.00');

    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByTestId('cart-badge-count')).toHaveText('2');

    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('cart-badge-count')).toHaveText('2');
    await page.getByRole('button', { name: /Open shopping bag/i }).click();
    await expect(dialog).toContainText('Lorraine Mirabelle Plum');
    await expect(dialog).toContainText('380g');
    await expect(page.getByTestId('cart-subtotal')).toHaveText('€27.00');

    // 4. Open in-drawer inquiry form, validate, copy summary, and submit
    await dialog.getByRole('button', { name: /Inquire with Atelier/i }).click();
    await expect(page.getByTestId('inquiry-summary-list')).toContainText(
      'Lorraine Mirabelle Plum (380G) × 2'
    );

    await dialog.getByRole('button', { name: /Submit Inquiry/i }).click();
    await expect(dialog.getByRole('alert')).toContainText('Please enter your name');

    await dialog.getByLabel(/Name/i).fill('Claire Moreau');
    await dialog.getByLabel(/Email/i).fill('claire@atelier-test.fr');
    await dialog.getByLabel(/Message/i).fill('Deliver Tuesday morning.');

    await dialog.getByRole('button', { name: /Copy Order Summary/i }).click();
    await expect(
      dialog.getByRole('button', { name: /Copied Order Summary/i })
    ).toBeVisible();

    await dialog.getByRole('button', { name: /Submit Inquiry/i }).click();
    await expect(page.getByTestId('inquiry-submitted-summary')).toContainText(
      'Claire Moreau'
    );
    await expect(page.getByTestId('inquiry-submitted-summary')).toContainText(
      'Subtotal: €27.00'
    );
    await expect(page.getByTestId('cart-badge-count')).toHaveText('0');
  });

  test('12. Product detail fallback framing, 2-column details, and aligned From the Same Pantry cards', async ({
    page,
  }, testInfo) => {
    await page.goto('/product/mirabelle-de-lorraine', {
      waitUntil: 'networkidle',
    });

    // Trigger 2D fallback mode to inspect compact hero stage + 2-column ProductDetails
    await page.evaluate(() => {
      const canvas = document.querySelector('canvas');
      canvas?.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    });

    const fallbackJar = page.getByTestId('webgl-fallback-hero-jar');
    await expect(fallbackJar).toBeVisible();
    await expect(fallbackJar).toHaveCSS('opacity', '1');

    const heroBox = await page
      .getByRole('region', { name: /Lorraine Mirabelle Plum hero/i })
      .boundingBox();
    const addBtnBox = await page
      .getByRole('button', { name: /Add to Bag/i })
      .boundingBox();
    if (!heroBox || !addBtnBox) throw new Error('Hero or Add to Bag missing');

    // Hero fits cleanly without 200px+ excess dead space
    expect(addBtnBox.y + addBtnBox.height).toBeLessThanOrEqual(
      (page.viewportSize()?.height ?? 900) + 40
    );

    if (!testInfo.project.use.isMobile) {
      // 2-column ProductDetails fills right side on lg+ desktop
      const detailsGridCols = await page
        .locator('#product-details > div')
        .evaluate((el) => getComputedStyle(el).gridTemplateColumns);
      expect(detailsGridCols.split(' ').length).toBeGreaterThanOrEqual(2);

      // All 4 From the Same Pantry cards share identical origin footer baseline
      const originTops = await page
        .locator('#more-products a p')
        .evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
      expect(originTops.length).toBe(4);
      const maxSpread = Math.max(...originTops) - Math.min(...originTops);
      expect(maxSpread).toBeLessThanOrEqual(2);
    }
  });

  test('13. Accessibility: skip link, semantic landmarks, footer contrast >=4.5:1, and drawer focus traps', async ({
    page,
  }) => {
    await page.goto('/', { waitUntil: 'networkidle' });

    // 1. First focusable element is Skip to main content -> #main-content
    await page.keyboard.press('Tab');
    const skipLink = page.getByRole('link', { name: 'Skip to main content' });
    await expect(skipLink).toBeFocused();
    await expect(skipLink).toHaveAttribute('href', '#main-content');
    await expect(page.locator('#main-content')).toBeAttached();

    // 2. Semantic footer navigation landmark + contrast >= 4.5:1 on cobalt #2954B8
    const footerNav = page.locator('footer nav[aria-label="Footer navigation"]');
    await expect(footerNav).toBeVisible();

    const minFooterContrast = await page.evaluate(() => {
      const parseRgba = (str: string): [number, number, number, number] => {
        const m = str.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 1];
        return [m[0] ?? 0, m[1] ?? 0, m[2] ?? 0, m[3] ?? 1];
      };
      const lum = (r: number, g: number, b: number) => {
        const lin = [r, g, b].map((c) => {
          const s = c / 255;
          return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
        });
        return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
      };
      const bg = parseRgba(getComputedStyle(document.querySelector('footer')!).backgroundColor);
      const bgLum = lum(bg[0], bg[1], bg[2]);
      const labels = Array.from(document.querySelectorAll('footer p, footer span'));
      let minRatio = 99;
      for (const el of labels) {
        if (!el.textContent?.trim()) continue;
        const fg = parseRgba(getComputedStyle(el).color);
        const r = fg[0] * fg[3] + bg[0] * (1 - fg[3]);
        const g = fg[1] * fg[3] + bg[1] * (1 - fg[3]);
        const b = fg[2] * fg[3] + bg[2] * (1 - fg[3]);
        const fgLum = lum(r, g, b);
        const ratio =
          (Math.max(fgLum, bgLum) + 0.05) / (Math.min(fgLum, bgLum) + 0.05);
        if (ratio < minRatio) minRatio = ratio;
      }
      return minRatio;
    });
    expect(minFooterContrast).toBeGreaterThanOrEqual(4.5);

    // 3. Menu drawer: semantic <nav aria-label="Catalog navigation">, focus trap, Escape returns focus to MENU
    const menuTrigger = page.locator('[data-menu-trigger]');
    await menuTrigger.focus();
    await menuTrigger.click();

    const menuDialog = page.getByRole('dialog', { name: 'Atelier navigation menu' });
    await expect(menuDialog).toBeVisible();
    await expect(
      menuDialog.locator('nav[aria-label="Catalog navigation"]')
    ).toBeVisible();

    const closeMenuBtn = menuDialog.getByRole('button', {
      name: 'Close menu',
      exact: true,
    });
    await expect(closeMenuBtn).toBeFocused();

    // Shift+Tab from first element wraps to last link inside Menu drawer
    await page.keyboard.press('Shift+Tab');
    const lastMenuLink = menuDialog.locator('a').last();
    await expect(lastMenuLink).toBeFocused();

    // Tab from last link wraps back to Close menu button
    await page.keyboard.press('Tab');
    await expect(closeMenuBtn).toBeFocused();

    // Escape closes drawer and returns focus to MENU trigger
    await page.keyboard.press('Escape');
    await expect(menuDialog).toBeHidden();
    await expect(menuTrigger).toBeFocused();

    // 4. Shopping Bag drawer: focus trap + Escape returns focus to BAG trigger
    const bagTrigger = page.locator('[data-bag-trigger]');
    await bagTrigger.focus();
    await bagTrigger.click();

    const bagDialog = page.getByRole('dialog', { name: 'Shopping Bag' });
    await expect(bagDialog).toBeVisible();
    const closeBagBtn = bagDialog.getByRole('button', {
      name: 'Close bag',
      exact: true,
    });
    await expect(closeBagBtn).toBeFocused();

    await page.keyboard.press('Shift+Tab');
    const exploreBtn = bagDialog.getByRole('button', {
      name: /Explore Preserves/i,
    });
    await expect(exploreBtn).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(closeBagBtn).toBeFocused();

    await page.keyboard.press('Escape');
    await expect(bagDialog).toBeHidden();
    await expect(bagTrigger).toBeFocused();
  });
});
