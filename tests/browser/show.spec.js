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

test('the opening plays scene by scene, the bucket shakes, and it hands over to the meal picker', async ({ page }) => {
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
  await expect(page.getByRole('heading', { name: 'شو جاي على بالك؟' })).toBeVisible();
  await expect(page.locator('.table-hero')).toHaveCount(0);
  await page.getByRole('link', { name: 'تصفّح قسم بروست' }).click();
  await expect(page).toHaveURL(/#category-broast$/);
  expect(errors).toEqual([]);
});

test('the meal picker turns with arrows, keys, and dragging, and a tap on a plate goes to its category', async ({ page }) => {
  await allowShow(page);
  await page.goto('/');
  const name = page.locator('.picker h3');
  await expect(name).toHaveText('بروست');
  // A phone opens on the table, but a window can still be made this narrow afterwards.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.picker-meal .plate img')).toHaveCount(6);
  const neighbour = page.locator('.picker-caption', { hasText: 'كريسبي' });
  await expect(neighbour).toHaveCSS('opacity', '1');
  await neighbour.scrollIntoViewIfNeeded();
  await expect(neighbour).toBeInViewport({ ratio: 1 });
  await page.getByRole('button', { name: 'القسم التالي' }).click();
  await expect(name).toHaveText('كريسبي');
  await page.keyboard.press('ArrowLeft');
  await expect(name).toHaveText('جنحان');
  await page.keyboard.press('ArrowRight');
  await expect(name).toHaveText('كريسبي');
  const row = page.locator('.picker-row');
  await row.scrollIntoViewIfNeeded();
  const box = await row.boundingBox();
  const y = box.y + box.height / 2;
  await page.mouse.move(195, y); await page.mouse.down(); await page.mouse.move(100, y, { steps: 6 }); await page.mouse.up();
  await expect(name).toHaveText('بروست');
  await expect(page).not.toHaveURL(/#/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await expect(page.locator('.picker-meta')).toContainText('تبدأ من 35 ₪');
  await page.locator('.picker-meal.is-front').click();
  await expect(page).toHaveURL(/#category-broast$/);
  await expect(page.locator('#category-broast')).toBeInViewport();
  await row.scrollIntoViewIfNeeded();
  await page.locator('.picker-meal', { hasText: 'كريسبي' }).click();
  await expect(page).toHaveURL(/#category-crispy$/);
  await expect(name).toHaveText('كريسبي');
});

test('buttons glide down the page instead of jumping, and the wheel takes over', async ({ page }) => {
  await allowShow(page);
  await page.goto('/');
  await expect(page.locator('.show-stage')).toHaveClass(/is-ready/, { timeout: 15000 });
  await expect(page.locator('#meal-picker')).toBeAttached();
  await page.evaluate(() => {
    window.stops = new Set();
    window.scenes = new Set();
    window.addEventListener('scroll', () => {
      window.stops.add(Math.round(window.scrollY));
      window.scenes.add(document.querySelector('.show-stage').dataset.scene);
    });
  });
  const order = page.getByRole('link', { name: 'اطلب الآن' });
  const pickerTop = () => page.evaluate(() => Math.round(document.getElementById('meal-picker').getBoundingClientRect().top));
  await order.click();
  await expect.poll(pickerTop, { timeout: 15000 }).toBe(0);
  await expect(page.locator('#meal-picker')).toBeFocused();
  expect(await page.evaluate(() => window.stops.size)).toBeGreaterThan(10);
  // The opening stands still meanwhile: none of its middle scenes play.
  expect(await page.evaluate(() => ['1', '2', '3'].filter((scene) => window.scenes.has(scene)))).toEqual([]);

  await scrollShow(page, 0);
  await order.click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(20);
  const stopped = await page.evaluate(() => { window.dispatchEvent(new WheelEvent('wheel')); return window.scrollY; });
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => window.scrollY)).toBe(stopped);
});

test('on a computer the dishes under the picker can be ordered on the spot', async ({ page }) => {
  await allowShow(page);
  await page.goto('/');
  const dishes = page.locator('.picker-dish');
  await expect(dishes.first()).toBeVisible();
  const before = await dishes.first().locator('strong').textContent();
  await page.getByRole('button', { name: 'القسم التالي' }).click();
  await expect(dishes.first().locator('strong')).not.toHaveText(before);
  await dishes.first().locator('.add-button').click();
  await expect(dishes.first().locator('output')).toHaveText('1');
  await expect(page.locator('.cart-summary')).toBeVisible();
  await dishes.first().locator('.picker-open').click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('«اطلب الآن» jumps to the meal picker, and the opening does not return after visiting the cart', async ({ page }) => {
  await allowShow(page);
  await page.goto('/');
  await page.getByRole('link', { name: 'اطلب الآن' }).click();
  await expect(page.locator('.picker')).toBeFocused();
  await expect(page.getByRole('heading', { name: 'شو جاي على بالك؟' })).toBeInViewport();
  await expect(page.locator('.picker-dish').first()).toBeInViewport({ ratio: 1 });
  await page.locator('.featured-section [data-product-id="broast-8"] .add-button').click();
  await page.locator('.cart-summary-action').click();
  await page.getByRole('link', { name: 'العودة للقائمة' }).click();
  await expect(page.locator('.picker h3')).toBeVisible();
  await expect(page.locator('.table-hero')).toHaveCount(0);
  await expect(page.locator('.show')).toHaveCount(0);
});

test('phones and small tablets open on the turning table, upright or sideways, without loading the 3D files', async ({ page }) => {
  await allowShow(page);
  const heavy = [];
  page.on('request', (request) => { if (/\/scene(-[\w-]+)?\.js|\/models\/show\//.test(request.url())) heavy.push(request.url()); });
  for (const [width, height] of [[320, 568], [390, 844], [430, 932], [844, 390], [768, 1024], [820, 1180]]) {
    await page.setViewportSize({ width, height });
    await page.goto('about:blank');
    await page.goto('/');
    await expect(page.locator('.table-name')).toHaveText('بروست');
    await expect(page.locator('.show, .picker'), `${width}x${height}`).toHaveCount(0);
  }
  expect(heavy).toEqual([]);
  await page.setViewportSize({ width: 1180, height: 820 });
  await page.reload();
  await expect(page.locator('.show')).toHaveCount(1);
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, isMobile: true });
  test('a tablet as wide as a laptop still opens on the turning table', async ({ page }) => {
    await allowShow(page);
    for (const [width, height] of [[1180, 820], [1366, 1024]]) {
      await page.setViewportSize({ width, height });
      await page.goto('about:blank');
      await page.goto('/');
      await expect(page.locator('.table-name')).toHaveText('بروست');
      await expect(page.locator('.show, .picker'), `${width}x${height}`).toHaveCount(0);
    }
  });
});

test('shared category and dish links, and reduced motion, skip the opening', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.picker h3')).toBeVisible();
  await expect(page.locator('.show, .table-hero')).toHaveCount(0);
  await allowShow(page);
  for (const url of ['/?dish=hot-wings', '/#category-wings']) {
    await page.goto('about:blank');
    await page.goto(url);
    await expect(page.locator('.picker h3')).toBeAttached();
    await expect(page.locator('.show, .table-hero')).toHaveCount(0);
  }
});

test.describe('without the service worker', () => {
  // The worker would fetch the blocked file itself, out of the test's reach.
  test.use({ serviceWorkers: 'block' });
  for (const [what, file] of [['3D code', /\/scene(-[\w-]+)?\.js$/], ['scanned food', /\/pieces\.bin$/]]) {
    test(`if the ${what} cannot load, the meal picker opens the page`, async ({ page }) => {
      await allowShow(page);
      await page.route((url) => file.test(url.pathname), (route) => route.abort());
      await page.goto('/');
      await expect(page.locator('.show, .table-hero')).toHaveCount(0);
      await expect(page.locator('.picker h3')).toBeVisible();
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
