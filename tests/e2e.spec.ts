import { expect, test, type Page, type TestInfo } from '@playwright/test';
import type { SceneDebugSnapshot, ScreenBox } from '../src/lib/scene-bridge';

interface RuntimeMonitor {
  consoleErrors: string[];
  pageErrors: string[];
  webglContextLostCount: number;
  assertClean: () => void;
}

function attachRuntimeMonitor(page: Page): RuntimeMonitor {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedUrls: string[] = [];
  let webglContextLostCount = 0;

  page.on('response', (res) => {
    if (res.status() >= 400) {
      failedUrls.push(`${res.status()} ${res.url()}`);
    }
  });

  page.on('console', (msg) => {
    const text = msg.text();
    if (msg.type() === 'error') {
      consoleErrors.push(text);
    }
    if (text.toLowerCase().includes('webglcontextlost')) {
      webglContextLostCount += 1;
    }
  });

  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  page.on('load', () => {
    void page.evaluate(() => {
      const canvases = document.querySelectorAll('canvas');
      canvases.forEach((canvas) => {
        if ((canvas as HTMLCanvasElement & { __qaTracked?: boolean }).__qaTracked) {
          return;
        }
        (canvas as HTMLCanvasElement & { __qaTracked?: boolean }).__qaTracked = true;
        canvas.addEventListener('webglcontextlost', () => {
          (
            window as Window & { __QA_WEBGL_LOST__?: number }
          ).__QA_WEBGL_LOST__ =
            ((
              window as Window & { __QA_WEBGL_LOST__?: number }
            ).__QA_WEBGL_LOST__ ?? 0) + 1;
        });
      });
    });
  });

  return {
    consoleErrors,
    pageErrors,
    get webglContextLostCount() {
      return webglContextLostCount;
    },
    assertClean: () => {
      expect(
        consoleErrors,
        `Unexpected console.error entries: ${consoleErrors.join(' | ')} (failed URLs: ${failedUrls.join(', ')})`
      ).toEqual([]);
      expect(
        pageErrors,
        `Unexpected pageerror entries: ${pageErrors.join(' | ')}`
      ).toEqual([]);
      expect(webglContextLostCount, 'WebGL context lost count').toBe(0);
    },
  };
}

async function assertNoWindowWebglContextLost(page: Page): Promise<void> {
  const lostCount = await page.evaluate(
    () =>
      (window as Window & { __QA_WEBGL_LOST__?: number }).__QA_WEBGL_LOST__ ?? 0
  );
  expect(lostCount, 'DOM webglcontextlost listener fired').toBe(0);
}

async function waitForDetailDebug(
  page: Page,
  expectedSkuId = 'mirabelle-de-lorraine'
): Promise<SceneDebugSnapshot> {
  await page.waitForFunction(
    (skuId) => {
      const dbg = window.__ATELIER_DEBUG__;
      return Boolean(
        dbg &&
          dbg.mode === 'detail' &&
          dbg.activeSkuId === skuId &&
          dbg.jarScreenBox &&
          dbg.jarScreenBox.height > 20 &&
          dbg.labelScreenBox &&
          dbg.labelScreenBox.height > 10
      );
    },
    expectedSkuId,
    { timeout: 15_000 }
  );

  const snapshot = await page.evaluate(() => window.__ATELIER_DEBUG__);
  if (!snapshot) {
    throw new Error('window.__ATELIER_DEBUG__ missing after waitForFunction');
  }
  return snapshot;
}

function rectsIntersect(a: ScreenBox, b: ScreenBox): boolean {
  return (
    a.left < b.right &&
    a.right > b.left &&
    a.top < b.bottom &&
    a.bottom > b.top
  );
}

function viewportLabel(testInfo: TestInfo): string {
  return testInfo.project.name;
}

test.describe('ATELIER VERGER — Gate 1 E2E Audit', () => {
  test('1. Home / WebGL hydration & shared-element transition to /product/[slug]', async ({
    page,
  }, testInfo) => {
    const monitor = attachRuntimeMonitor(page);

    await page.goto('/', { waitUntil: 'networkidle' });

    const canvas = page.locator('canvas').first();
    await expect(canvas).toBeAttached({ timeout: 15_000 });
    await expect(
      page.getByTestId('webgl-fallback-carousel')
    ).toHaveCount(0);

    const exploreBtn = page.getByRole('button', { name: 'Explore Jar' });
    await expect(exploreBtn).toBeVisible();
    await exploreBtn.click();

    await page.waitForURL(/\/product\/mirabelle-de-lorraine$/, {
      timeout: 15_000,
    });

    const dbg = await waitForDetailDebug(page, 'mirabelle-de-lorraine');
    expect(dbg.mode).toBe('detail');
    expect(dbg.aboveFoldRatio).toBeGreaterThanOrEqual(0.82);

    console.log(
      `[AUDIT ${viewportLabel(testInfo)}] T1 home->detail ok | mode=${dbg.mode} | aboveFoldRatio=${dbg.aboveFoldRatio.toFixed(3)}`
    );

    await assertNoWindowWebglContextLost(page);
    monitor.assertClean();
  });

  test('2. Hero framing >=82% above fold for both 250g and 380g', async ({
    page,
  }, testInfo) => {
    const monitor = attachRuntimeMonitor(page);

    await page.goto('/product/mirabelle-de-lorraine', {
      waitUntil: 'networkidle',
    });

    const viewport = page.viewportSize();
    if (!viewport) throw new Error('Viewport size unavailable');

    // 250g default
    await waitForDetailDebug(page);
    await page.waitForFunction(
      () => {
        const dbg = window.__ATELIER_DEBUG__;
        return Boolean(dbg && Math.abs(dbg.scaleY - 1.0) <= 0.05);
      },
      undefined,
      { timeout: 10_000 }
    );
    const dbg250 = await waitForDetailDebug(page);
    expect(dbg250.aboveFoldRatio).toBeGreaterThanOrEqual(0.82);
    expect(dbg250.labelScreenBox).not.toBeNull();
    expect(dbg250.labelScreenBox!.bottom).toBeLessThanOrEqual(viewport.height);

    // Switch to 380g and re-check framing at scrollY = 0
    await page.getByRole('button', { name: '380g' }).click();
    await page.waitForFunction(
      () => {
        const dbg = window.__ATELIER_DEBUG__;
        return Boolean(dbg && dbg.scaleY >= 1.2);
      },
      undefined,
      { timeout: 10_000 }
    );
    const dbg380 = await waitForDetailDebug(page);
    expect(dbg380.aboveFoldRatio).toBeGreaterThanOrEqual(0.82);
    expect(dbg380.labelScreenBox).not.toBeNull();
    expect(dbg380.labelScreenBox!.bottom).toBeLessThanOrEqual(viewport.height);

    console.log(
      `[AUDIT ${viewportLabel(testInfo)}] T2 framing | 250g aboveFold=${dbg250.aboveFoldRatio.toFixed(3)} labelBottom=${dbg250.labelScreenBox!.bottom.toFixed(1)}/${viewport.height} | 380g aboveFold=${dbg380.aboveFoldRatio.toFixed(3)} labelBottom=${dbg380.labelScreenBox!.bottom.toFixed(1)}/${viewport.height}`
    );

    await assertNoWindowWebglContextLost(page);
    monitor.assertClean();
  });

  test('3. Zero H1 glyph occlusion across 0%, 25%, 50%, 75%, 100% scroll', async ({
    page,
  }, testInfo) => {
    const monitor = attachRuntimeMonitor(page);

    await page.goto('/product/mirabelle-de-lorraine', {
      waitUntil: 'networkidle',
    });
    await waitForDetailDebug(page);

    const layerCheck = await page.evaluate(() => {
      const line1 = document.querySelector('[data-h1-line="1"]');
      const line2 = document.querySelector('[data-h1-line="2"]');
      const canvas = document.querySelector('canvas');
      if (!line1 || !line2 || !canvas) {
        return null;
      }
      const z1 = Number(getComputedStyle(line1).zIndex);
      const z2 = Number(getComputedStyle(line2).zIndex);
      return { z1, z2 };
    });

    expect(layerCheck).not.toBeNull();
    expect(layerCheck!.z1).toBeLessThan(10);
    expect(layerCheck!.z2).toBeGreaterThan(10);

    const stageMetrics = await page.evaluate(() => {
      const stage = document.querySelector('[data-detail-scroll-stage]');
      if (!stage) return null;
      const rect = stage.getBoundingClientRect();
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      return {
        stageHeight: rect.height,
        maxScroll,
      };
    });

    expect(stageMetrics).not.toBeNull();
    const fractions = [0, 0.25, 0.5, 0.75, 1];
    const sampleSummaries: string[] = [];

    for (const frac of fractions) {
      const targetY = Math.min(
        stageMetrics!.maxScroll,
        Math.round(stageMetrics!.stageHeight * frac)
      );

      await page.evaluate((y) => {
        window.scrollTo({ top: y, behavior: 'auto' });
      }, targetY);

      // Allow ScrollTrigger & Three.js useFrame to project updated pose
      await page.waitForTimeout(280);

      const sample = await page.evaluate(() => {
        const line1 = document.querySelector('[data-h1-line="1"]');
        const dbg = window.__ATELIER_DEBUG__;
        if (!line1 || !dbg || !dbg.jarScreenBox) return null;
        const r = line1.getBoundingClientRect();
        return {
          h1Box: {
            left: r.left,
            top: r.top,
            right: r.right,
            bottom: r.bottom,
            width: r.width,
            height: r.height,
          },
          jarBox: dbg.jarScreenBox,
          pitchDeg: dbg.pitchDeg,
        };
      });

      expect(sample).not.toBeNull();
      const intersects = rectsIntersect(sample!.h1Box, sample!.jarBox);
      expect(
        intersects,
        `H1 Line 1 intersected jarScreenBox at ${Math.round(frac * 100)}% scroll`
      ).toBe(false);

      sampleSummaries.push(
        `${Math.round(frac * 100)}%:h1Bottom=${sample!.h1Box.bottom.toFixed(0)},jarTop=${sample!.jarBox.top.toFixed(0)},pitch=${sample!.pitchDeg.toFixed(1)}`
      );
    }

    console.log(
      `[AUDIT ${viewportLabel(testInfo)}] T3 z1=${layerCheck!.z1} z2=${layerCheck!.z2} | ${sampleSummaries.join(' ; ')}`
    );

    await assertNoWindowWebglContextLost(page);
    monitor.assertClean();
  });

  test('4. Format switching (250g <-> 380g) & Cart Drawer flow', async ({
    page,
  }, testInfo) => {
    const monitor = attachRuntimeMonitor(page);

    await page.goto('/product/mirabelle-de-lorraine', {
      waitUntil: 'networkidle',
    });
    await waitForDetailDebug(page);

    const btn250 = page.getByRole('button', { name: '250g' });
    const btn380 = page.getByRole('button', { name: '380g' });

    await expect(
      page.getByRole('button', { name: 'Add to Bag — €9.50' })
    ).toBeVisible();

    // Switch to 380g
    await btn380.click();
    await expect(
      page.getByRole('button', { name: 'Add to Bag — €13.50' })
    ).toBeVisible();

    await page.waitForFunction(
      () => (window.__ATELIER_DEBUG__?.scaleY ?? 0) >= 1.2,
      undefined,
      { timeout: 10_000 }
    );
    const scale380 = await page.evaluate(
      () => window.__ATELIER_DEBUG__?.scaleY ?? 0
    );
    expect(scale380).toBeGreaterThanOrEqual(1.2);

    // Revert to 250g
    await btn250.click();
    await expect(
      page.getByRole('button', { name: 'Add to Bag — €9.50' })
    ).toBeVisible();

    await page.waitForFunction(
      () => (window.__ATELIER_DEBUG__?.scaleY ?? 99) <= 1.05,
      undefined,
      { timeout: 10_000 }
    );
    const scale250 = await page.evaluate(
      () => window.__ATELIER_DEBUG__?.scaleY ?? 99
    );
    expect(scale250).toBeLessThanOrEqual(1.05);

    // Switch back to 380g and add to bag
    await btn380.click();
    const addBtn = page.getByRole('button', { name: 'Add to Bag — €13.50' });
    await expect(addBtn).toBeVisible();
    await addBtn.click();

    const drawer = page.getByRole('dialog', { name: 'Shopping Bag' });
    await expect(drawer).toBeVisible();
    await expect(drawer.getByText('380g', { exact: true })).toBeVisible();
    await expect(page.getByTestId('cart-subtotal')).toHaveText('€13.50');

    // Increment quantity to 2
    await drawer.getByRole('button', { name: 'Increase quantity' }).click();
    await expect(page.getByTestId('cart-item-qty')).toHaveText('2');
    await expect(page.getByTestId('cart-subtotal')).toHaveText('€27.00');

    // Remove item -> €0.00
    await drawer.getByRole('button', { name: 'Remove' }).click();
    await expect(page.getByTestId('cart-subtotal')).toHaveText('€0.00');

    console.log(
      `[AUDIT ${viewportLabel(testInfo)}] T4 format & cart ok | scale380=${scale380.toFixed(3)} | scale250=${scale250.toFixed(3)}`
    );

    await assertNoWindowWebglContextLost(page);
    monitor.assertClean();
  });

  test('5. Gallery controls, touch orbit cue & floating cursor gating', async ({
    page,
  }, testInfo) => {
    const monitor = attachRuntimeMonitor(page);

    await page.goto('/product/mirabelle-de-lorraine', {
      waitUntil: 'networkidle',
    });
    await waitForDetailDebug(page);

    const gallery = page.locator('#studio-gallery');
    await gallery.scrollIntoViewIfNeeded();
    await expect(gallery).toHaveAttribute('data-active-panel', '0');

    const nextBtn = gallery.getByRole('button', { name: 'Next panel' });
    const prevBtn = gallery.getByRole('button', { name: 'Previous panel' });
    const dot3 = gallery.getByRole('button', { name: 'Go to panel 3' });

    await nextBtn.click();
    await expect(gallery).toHaveAttribute('data-active-panel', '1');

    await dot3.click();
    await expect(gallery).toHaveAttribute('data-active-panel', '2');

    await prevBtn.click();
    await expect(gallery).toHaveAttribute('data-active-panel', '1');

    const isTouchProject = testInfo.project.name === 'mobile-390x844';
    const touchCue = page.getByTestId('touch-orbit-cue');
    const floatingCursor = page.locator('[data-floating-cursor]');

    if (isTouchProject) {
      await expect(touchCue).toBeVisible();
      const cursorCount = await floatingCursor.count();
      if (cursorCount > 0) {
        await expect(floatingCursor).toBeHidden();
      }
    } else {
      await expect(touchCue).toBeHidden();
    }

    console.log(
      `[AUDIT ${viewportLabel(testInfo)}] T5 gallery & touch ok | touchProject=${isTouchProject}`
    );

    await assertNoWindowWebglContextLost(page);
    monitor.assertClean();
  });

  test('6. prefers-reduced-motion: reduce keeps format switching & cart functional', async ({
    page,
  }, testInfo) => {
    const monitor = attachRuntimeMonitor(page);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/product/mirabelle-de-lorraine', {
      waitUntil: 'networkidle',
    });
    await waitForDetailDebug(page);

    await expect(page.locator('#app-root')).toHaveAttribute(
      'data-reduced-motion',
      'true'
    );

    // Format switch 250g -> 380g -> 250g
    await page.getByRole('button', { name: '380g' }).click();
    await expect(
      page.getByRole('button', { name: 'Add to Bag — €13.50' })
    ).toBeVisible();
    await page.waitForFunction(
      () => (window.__ATELIER_DEBUG__?.scaleY ?? 0) >= 1.2,
      undefined,
      { timeout: 10_000 }
    );

    await page.getByRole('button', { name: '250g' }).click();
    await expect(
      page.getByRole('button', { name: 'Add to Bag — €9.50' })
    ).toBeVisible();
    await page.waitForFunction(
      () => (window.__ATELIER_DEBUG__?.scaleY ?? 99) <= 1.05,
      undefined,
      { timeout: 10_000 }
    );

    // Cart Drawer under reduced motion
    await page.getByRole('button', { name: 'Add to Bag — €9.50' }).click();
    const drawer = page.getByRole('dialog', { name: 'Shopping Bag' });
    await expect(drawer).toBeVisible();
    await drawer.getByRole('button', { name: 'Increase quantity' }).click();
    await expect(page.getByTestId('cart-subtotal')).toHaveText('€19.00');
    await drawer.getByRole('button', { name: 'Remove' }).click();
    await expect(page.getByTestId('cart-subtotal')).toHaveText('€0.00');

    console.log(
      `[AUDIT ${viewportLabel(testInfo)}] T6 reduced-motion ok | data-reduced-motion=true`
    );

    await assertNoWindowWebglContextLost(page);
    monitor.assertClean();
  });

  test('7. CLS < 0.05, rAF stability (no >250ms stall), header/footer & editorial restraint', async ({
    page,
  }, testInfo) => {
    const monitor = attachRuntimeMonitor(page);

    await page.addInitScript(() => {
      (window as Window & { __QA_CLS__?: number }).__QA_CLS__ = 0;
      if (typeof PerformanceObserver !== 'undefined') {
        try {
          const observer = new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              const shift = entry as PerformanceEntry & {
                value?: number;
                hadRecentInput?: boolean;
              };
              if (!shift.hadRecentInput && typeof shift.value === 'number') {
                (window as Window & { __QA_CLS__?: number }).__QA_CLS__ =
                  ((window as Window & { __QA_CLS__?: number }).__QA_CLS__ ??
                    0) + shift.value;
              }
            }
          });
          observer.observe({ type: 'layout-shift', buffered: true });
        } catch {
          // Ignore if layout-shift entry type is unavailable.
        }
      }
    });

    await page.goto('/product/mirabelle-de-lorraine', {
      waitUntil: 'networkidle',
    });
    await waitForDetailDebug(page);

    // Header & Footer visible check
    const header = page.locator('header');
    const footer = page.locator('footer');
    await expect(header).toBeVisible();
    await footer.scrollIntoViewIfNeeded();
    await expect(footer).toBeVisible();
    await expect(footer).toContainText('ATELIER VERGER');

    // Scroll back to top before measuring rAF FPS over 1s
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'auto' }));
    await page.waitForTimeout(250);

    const perfMetrics = await page.evaluate(async () => {
      const deltas: number[] = [];
      await new Promise<void>((resolve) => {
        let start = 0;
        let last = 0;
        const step = (now: number) => {
          if (start === 0) {
            start = now;
            last = now;
            requestAnimationFrame(step);
            return;
          }
          deltas.push(now - last);
          last = now;
          if (now - start >= 1000) {
            resolve();
            return;
          }
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });

      const totalMs = deltas.reduce((a, b) => a + b, 0);
      const maxDeltaMs = deltas.length > 0 ? Math.max(...deltas) : 0;
      const fps = totalMs > 0 ? (deltas.length / totalMs) * 1000 : 0;
      const cls =
        (window as Window & { __QA_CLS__?: number }).__QA_CLS__ ?? 0;
      const bodyText = document.body.innerText;
      return {
        cls,
        fps,
        maxDeltaMs,
        frameCount: deltas.length,
        bodyText,
      };
    });

    expect(perfMetrics.cls).toBeLessThan(0.05);
    expect(perfMetrics.maxDeltaMs).toBeLessThanOrEqual(250);
    expect(perfMetrics.frameCount).toBeGreaterThan(5);

    const forbiddenCliches = [
      'revolutionize',
      'unleash',
      'elevate your',
      'game-changer',
      'next-gen',
    ];
    const lowerText = perfMetrics.bodyText.toLowerCase();
    for (const phrase of forbiddenCliches) {
      expect(lowerText).not.toContain(phrase);
    }

    console.log(
      `[AUDIT ${viewportLabel(testInfo)}] T7 perf & restraint | CLS=${perfMetrics.cls.toFixed(4)} | FPS=${perfMetrics.fps.toFixed(1)} | maxDeltaMs=${perfMetrics.maxDeltaMs.toFixed(1)} | frames=${perfMetrics.frameCount}`
    );

    await assertNoWindowWebglContextLost(page);
    monitor.assertClean();
  });
});
