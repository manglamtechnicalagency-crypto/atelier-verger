import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page, type TestInfo } from '@playwright/test';

function getScreenshotDir(testInfo: TestInfo): string {
  const dir = path.join(
    process.cwd(),
    '.antigravity',
    'screenshots',
    testInfo.project.name
  );
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

async function waitForTwoFrames(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => resolve());
        });
      })
  );
}

async function waitForWebGLCanvasReady(page: Page): Promise<void> {
  await page.evaluate(() => document.fonts.ready);
  const canvas = page.locator('canvas').first();
  await expect(canvas).toBeAttached({ timeout: 30_000 });
  await expect(page.getByTestId('webgl-fallback-carousel')).toHaveCount(0);

  await page.waitForFunction(
    () => {
      const c = document.querySelector('canvas');
      if (!c) return false;
      const rect = c.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && c.width > 0 && c.height > 0;
    },
    undefined,
    { timeout: 25_000 }
  );

  await waitForTwoFrames(page);
}

async function waitForDetailReady(page: Page): Promise<void> {
  await waitForWebGLCanvasReady(page);
  await page.waitForFunction(
    () => {
      const dbg = window.__ATELIER_DEBUG__;
      return Boolean(
        dbg &&
          dbg.mode === 'detail' &&
          dbg.activeSkuId === 'mirabelle-de-lorraine' &&
          dbg.jarScreenBox &&
          dbg.jarScreenBox.height > 20 &&
          dbg.labelScreenBox &&
          dbg.labelScreenBox.height > 10
      );
    },
    undefined,
    { timeout: 25_000 }
  );
  await waitForTwoFrames(page);
}

test.describe('ATELIER VERGER — Visual QA Audit Captures', () => {
  test('1. Capture home.png on /', async ({ page }, testInfo) => {
    test.setTimeout(90_000);
    const outDir = getScreenshotDir(testInfo);

    await page.goto('/', { waitUntil: 'load' });
    await waitForWebGLCanvasReady(page);
    await expect(
      page.getByRole('button', { name: 'Explore Jar' })
    ).toBeVisible();
    await page.waitForTimeout(400);

    const homeMetrics = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      scrollHeight: document.documentElement.scrollHeight,
      innerHeight: window.innerHeight,
    }));
    console.log(
      `[VISUAL ${testInfo.project.name}] home overflow=${homeMetrics.scrollWidth - homeMetrics.innerWidth}px (${homeMetrics.scrollWidth}/${homeMetrics.innerWidth})`
    );

    await page.screenshot({ path: path.join(outDir, 'home.png') });

    // Trigger 2D fallback strip to verify 6-jar grid / mobile scroll + seasonal wheel framing
    await page.evaluate(() => {
      const canvas = document.querySelector('canvas');
      canvas?.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    });
    const fallbackStrip = page.getByTestId('webgl-fallback-carousel');
    await expect(fallbackStrip).toBeVisible();
    await page.waitForTimeout(200);

    const fallbackMetrics = await page.evaluate(() => {
      const strip = document.querySelector('[data-testid="webgl-fallback-carousel"]');
      const firstBtn = strip?.querySelector('button');
      const header = document.querySelector('header');
      return {
        stripScrollWidth: strip?.scrollWidth ?? 0,
        stripClientWidth: strip?.clientWidth ?? 0,
        firstLeft: firstBtn?.getBoundingClientRect().left ?? -1,
        headerHeight: header?.getBoundingClientRect().height ?? 0,
        headerBg: header ? getComputedStyle(header).backgroundColor : '',
        headerBorderTop: header ? getComputedStyle(header).borderBottomColor : '',
      };
    });

    expect(fallbackMetrics.firstLeft).toBeGreaterThanOrEqual(0);
    expect(Math.round(fallbackMetrics.headerHeight)).toBe(53);
    if (!testInfo.project.use.isMobile) {
      expect(fallbackMetrics.stripScrollWidth).toBeLessThanOrEqual(
        fallbackMetrics.stripClientWidth + 1
      );
    }

    await page.screenshot({ path: path.join(outDir, 'home-fallback.png') });
  });

  test('2. Capture detail-hero, detail-mid, detail-gallery, detail-cart, detail-crosssell-footer', async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000);
    const outDir = getScreenshotDir(testInfo);

    // 2. detail-hero.png on /product/mirabelle-de-lorraine at 0% scroll
    await page.goto('/product/mirabelle-de-lorraine', { waitUntil: 'load' });
    await waitForDetailReady(page);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'auto' }));
    await page.waitForTimeout(400);

    const heroMetrics = await page.evaluate(() => {
      const dbg = window.__ATELIER_DEBUG__;
      const h1Line1 = document
        .querySelector('[data-h1-line="1"]')
        ?.getBoundingClientRect();
      const h1Line2 = document
        .querySelector('[data-h1-line="2"]')
        ?.getBoundingClientRect();
      return {
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        aboveFoldRatio: dbg?.aboveFoldRatio ?? null,
        jarBox: dbg?.jarScreenBox ?? null,
        labelBox: dbg?.labelScreenBox ?? null,
        h1Line1: h1Line1
          ? {
              top: h1Line1.top,
              bottom: h1Line1.bottom,
              left: h1Line1.left,
              right: h1Line1.right,
            }
          : null,
        h1Line2: h1Line2
          ? {
              top: h1Line2.top,
              bottom: h1Line2.bottom,
              left: h1Line2.left,
              right: h1Line2.right,
            }
          : null,
      };
    });
    console.log(
      `[VISUAL ${testInfo.project.name}] detail-hero overflow=${heroMetrics.scrollWidth - heroMetrics.innerWidth}px | aboveFold=${heroMetrics.aboveFoldRatio?.toFixed(3)} | jar=${JSON.stringify(heroMetrics.jarBox)} | label=${JSON.stringify(heroMetrics.labelBox)} | h1=${JSON.stringify({ l1: heroMetrics.h1Line1, l2: heroMetrics.h1Line2 })}`
    );

    await page.screenshot({ path: path.join(outDir, 'detail-hero.png') });

    // 3. detail-mid.png scrolled to 45% of [data-detail-scroll-stage]
    const stageTargetY = await page.evaluate(() => {
      const stage = document.querySelector('[data-detail-scroll-stage]');
      if (!stage) return 0;
      const rect = stage.getBoundingClientRect();
      const stageTop = rect.top + window.scrollY;
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      return Math.min(maxScroll, Math.round(stageTop + rect.height * 0.45));
    });
    await page.evaluate((y) => {
      window.scrollTo({ top: y, behavior: 'auto' });
    }, stageTargetY);
    await page.waitForTimeout(450);

    const midMetrics = await page.evaluate(() => {
      const dbg = window.__ATELIER_DEBUG__;
      const h1Line1 = document
        .querySelector('[data-h1-line="1"]')
        ?.getBoundingClientRect();
      const h1Line2 = document
        .querySelector('[data-h1-line="2"]')
        ?.getBoundingClientRect();
      return {
        scrollY: window.scrollY,
        pitchDeg: dbg?.pitchDeg ?? null,
        jarBox: dbg?.jarScreenBox ?? null,
        labelBox: dbg?.labelScreenBox ?? null,
        h1Line1: h1Line1
          ? {
              top: h1Line1.top,
              bottom: h1Line1.bottom,
              left: h1Line1.left,
              right: h1Line1.right,
            }
          : null,
        h1Line2: h1Line2
          ? {
              top: h1Line2.top,
              bottom: h1Line2.bottom,
              left: h1Line2.left,
              right: h1Line2.right,
            }
          : null,
      };
    });
    console.log(
      `[VISUAL ${testInfo.project.name}] detail-mid y=${midMetrics.scrollY} | pitch=${midMetrics.pitchDeg?.toFixed(1)} | jar=${JSON.stringify(midMetrics.jarBox)} | h1=${JSON.stringify({ l1: midMetrics.h1Line1, l2: midMetrics.h1Line2 })}`
    );

    await page.screenshot({ path: path.join(outDir, 'detail-mid.png') });

    // 4. detail-gallery.png scrolled to Studio Gallery
    await page.evaluate(() => {
      const el = document.getElementById('studio-gallery');
      if (el) {
        const y = el.getBoundingClientRect().top + window.scrollY - 64;
        window.scrollTo({ top: Math.max(0, y), behavior: 'auto' });
      }
    });
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(outDir, 'detail-gallery.png') });

    // 5. detail-cart.png after clicking 380g format + Add to Bag (Cart Drawer open)
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'auto' }));
    await page.waitForTimeout(350);

    await page.getByRole('button', { name: '380g' }).click();
    const addBtn = page.getByRole('button', { name: 'Add to Bag — €13.50' });
    await expect(addBtn).toBeVisible();
    await page.waitForFunction(
      () => (window.__ATELIER_DEBUG__?.scaleY ?? 0) >= 1.2,
      undefined,
      { timeout: 10_000 }
    );
    await addBtn.click();

    const drawer = page.getByRole('dialog', { name: 'Shopping Bag' });
    await expect(drawer).toBeVisible();
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(outDir, 'detail-cart.png') });

    // Close Cart Drawer before scrolling to More Products + Footer
    await drawer.getByRole('button', { name: 'Close bag' }).click();
    await expect(drawer).toBeHidden();
    await page.waitForTimeout(300);

    // 6. detail-crosssell-footer.png scrolled to More Products + Footer
    const scrollPositions = await page.evaluate(() => {
      const more = document.getElementById('more-products');
      const footer = document.querySelector('footer');
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      if (!more || !footer) {
        return { junctionY: maxScroll, maxScroll, moreTop: maxScroll };
      }
      const moreRect = more.getBoundingClientRect();
      const moreTop = moreRect.top + window.scrollY;
      const moreBottom = moreRect.bottom + window.scrollY;
      const junctionY = Math.min(
        maxScroll,
        Math.max(0, Math.round(moreBottom - window.innerHeight * 0.48))
      );
      return {
        junctionY,
        maxScroll,
        moreTop: Math.max(0, Math.round(moreTop - 40)),
      };
    });

    await page.evaluate((y) => {
      window.scrollTo({ top: y, behavior: 'auto' });
    }, scrollPositions.moreTop);
    await page.waitForTimeout(450);
    await page.screenshot({
      path: path.join(outDir, 'detail-crosssell-top.png'),
    });

    await page.evaluate((y) => {
      window.scrollTo({ top: y, behavior: 'auto' });
    }, scrollPositions.junctionY);
    await page.waitForTimeout(450);
    await page.screenshot({
      path: path.join(outDir, 'detail-crosssell-footer.png'),
    });

    if (scrollPositions.maxScroll > scrollPositions.junctionY + 40) {
      await page.evaluate((y) => {
        window.scrollTo({ top: y, behavior: 'auto' });
      }, scrollPositions.maxScroll);
      await page.waitForTimeout(400);
      await page.screenshot({
        path: path.join(outDir, 'detail-footer-bottom.png'),
      });
    }
  });
});
