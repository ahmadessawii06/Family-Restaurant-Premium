import { test, expect } from './fixtures.js';

// Test machines often draw WebGL in software, which the site normally treats as too slow for the show.
async function allowShow(page) {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function patched(type, options) {
      return getContext.call(this, type, options && { ...options, failIfMajorPerformanceCaveat: false });
    };
  });
}
const scrollShow = (page, share) => page.evaluate((value) => {
  const show = document.querySelector('.show');
  window.scrollTo({ top: value * (show.offsetHeight - window.innerHeight), behavior: 'instant' });
}, share);

test('the opening plays scene by scene, the bucket shakes, and it hands over to the turning table', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await allowShow(page);
  await page.goto('/');
  const stage = page.locator('.show-stage');
  await expect(stage).toHaveClass(/is-ready/, { timeout: 15000 });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('صحتين وعافية');
  for (const [share, scene] of [[0.27, '1'], [0.48, '2'], [0.7, '3'], [1, '4'], [0, '0']]) {
    await scrollShow(page, share);
    await expect(stage).toHaveAttribute('data-scene', scene, { timeout: 10000 });
    if (scene === '3') await page.getByRole('button', { name: 'هزّ السطل' }).click();
  }
  await page.getByRole('button', { name: 'اعمل سكرول لتحت' }).click();
  await expect(stage).toHaveAttribute('data-scene', '1', { timeout: 10000 });
  await page.locator('.table-name a').scrollIntoViewIfNeeded();
  await expect(page.getByRole('heading', { name: 'شو عبالك؟' })).toBeVisible();
  await page.locator('.table-name a').click();
  await expect(page).toHaveURL(/#category-broast$/);
  expect(errors).toEqual([]);
});

test('«اطلب الآن» jumps to the menu, and the opening does not return after visiting the cart', async ({ page }) => {
  await allowShow(page);
  await page.goto('/');
  await page.getByRole('link', { name: 'اطلب الآن' }).click();
  await expect(page.locator('#main-content')).toBeFocused();
  await expect(page.getByRole('searchbox', { name: 'ابحث في المنيو' })).toBeInViewport();
  await page.locator('.featured-section [data-product-id="broast-8"] .add-button').click();
  await page.locator('.cart-summary-action').click();
  await page.getByRole('link', { name: 'العودة للقائمة' }).click();
  await expect(page.locator('.table-name')).toBeVisible();
  await expect(page.locator('.show')).toHaveCount(0);
});

test('shared category and dish links, and reduced motion, skip the opening', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.table-name')).toBeVisible();
  await expect(page.locator('.show')).toHaveCount(0);
  await allowShow(page);
  for (const url of ['/?dish=hot-wings', '/#category-wings']) {
    await page.goto('about:blank');
    await page.goto(url);
    await expect(page.locator('.table-name')).toBeAttached();
    await expect(page.locator('.show')).toHaveCount(0);
  }
});

test.describe('without the service worker', () => {
  // The worker would fetch the blocked file itself, out of the test's reach.
  test.use({ serviceWorkers: 'block' });
  for (const [what, file] of [['3D code', /\/scene(-[\w-]+)?\.js$/], ['scanned food', /\/pieces\.bin$/]]) {
    test(`if the ${what} cannot load, the turning table takes over`, async ({ page }) => {
      await allowShow(page);
      await page.route((url) => file.test(url.pathname), (route) => route.abort());
      await page.goto('/');
      await expect(page.locator('.show')).toHaveCount(0);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('صحتين وعافية');
    });
  }
});

test('the opening fits every screen size without sideways scrolling', async ({ page }) => {
  await allowShow(page);
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  for (const [width, height] of [[320, 568], [390, 844], [844, 390], [820, 1180], [1024, 768], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    const outside = await page.evaluate(() => {
      const wide = document.documentElement.clientWidth;
      const spill = [...document.querySelectorAll('.show-words :is(span, h2, p, button), .show-order, .show-hint')].filter((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        const box = range.getBoundingClientRect();
        return box.left < 0 || box.right > wide;
      });
      return { spill: spill.map((element) => element.textContent), scrolls: document.documentElement.scrollWidth > wide };
    });
    expect(outside, `${width}x${height}`).toEqual({ spill: [], scrolls: false });
  }
});
