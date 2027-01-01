import fs from 'node:fs';
import { test, expect } from './fixtures.js';

// The app's service worker would fetch images itself and bypass the mocked responses below.
test.use({ serviceWorkers: 'block' });

const GOOD =fs.readFileSync(new URL('../../public/images/wings.webp', import.meta.url));

/** Overrides images in a real API response; `images` can change between refreshes. */
async function overrideImages(page, endpoint, images) {
  await page.route(`**/api/${endpoint}`, async (route) => {
    // Without the ETag header a refresh returns the full body instead of an empty 304.
    const headers = { ...route.request().headers() };
    delete headers['if-none-match'];
    const response = await route.fetch({ headers });
    const body = await response.json();
    body.data = body.data.map((entry) => (entry.id in images ? { ...entry, image: images[entry.id] } : entry));
    await route.fulfill({ response, json: body });
  });
}
const refresh = (page) => page.evaluate(() => window.dispatchEvent(new Event('focus')));
const brokenImages = (page) => page.locator('img').evaluateAll((images) => images.filter((image) => image.complete && !image.naturalWidth).map((image) => image.src));

test('missing and broken category images fall back to the food icon everywhere, keeping link names', async ({ page }) => {
  await page.route('**/broken-category.webp', (route) => route.fulfill({ status: 404, body: '' }));
  await overrideImages(page, 'categories', { broast: '', crispy: '/images/broken-category.webp' });
  await page.goto('/');
  const strip = page.locator('.category-strip');
  for (const [id, name] of [['broast', 'بروست'], ['crispy', 'كريسبي']]) {
    const card = strip.getByRole('link', { name, exact: true });
    await expect(card).toHaveAttribute('href', `#category-${id}`);
    await expect(card.locator('.category-fallback svg')).toBeVisible();
    await expect(card.locator('img')).toHaveCount(0);
  }
  await expect(strip.getByRole('link', { name: 'جنحان', exact: true }).locator('img')).toBeVisible();
  await expect(page.locator('.picker-meal .plate > svg')).toHaveCount(2);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.table-slot .plate > svg')).toHaveCount(2);
  await page.getByRole('button', { name: 'فتح قائمة الأقسام' }).click();
  const navigation = page.getByRole('navigation', { name: 'أقسام القائمة' });
  await expect(navigation.locator('.category-fallback')).toHaveCount(2);
  await expect(navigation.getByRole('link', { name: 'كريسبي', exact: true })).toBeVisible();
  expect(await brokenImages(page)).toEqual([]);
});

test('missing and broken dish images leave an empty plate and the dish can still be ordered', async ({ page }) => {
  await page.route('**/broken-dish.webp', (route) => route.fulfill({ status: 404, body: '' }));
  await overrideImages(page, 'products', { 'broast-8': '/images/broken-dish.webp', 'broast-4': '' });
  await page.goto('/');
  for (const id of ['broast-8', 'broast-4']) {
    const card = page.locator(`.featured-section [data-product-id="${id}"]`);
    await card.scrollIntoViewIfNeeded();
    await expect(card.locator('.plate')).toBeVisible();
    await expect(card.locator('img')).toHaveCount(0);
    await card.locator('.add-button').click();
  }
  await expect(page.locator('.cart-summary-total strong')).toHaveText('95 ₪');
  expect(await brokenImages(page)).toEqual([]);
});

test('an image that failed is tried again after its URL changes away and back: A fails, B loads, A loads', async ({ page }) => {
  let aWorks = false;
  let aRequests = 0;
  await page.route('**/a.webp', (route) => { aRequests += 1; return aWorks ? route.fulfill({ contentType: 'image/webp', body: GOOD }) : route.fulfill({ status: 404, body: '' }); });
  await page.route('**/b.webp', (route) => route.fulfill({ contentType: 'image/webp', body: GOOD }));
  const categoryImages = { broast: '/images/a.webp' };
  const productImages = { 'broast-8': '/images/a.webp' };
  await overrideImages(page, 'categories', categoryImages);
  await overrideImages(page, 'products', productImages);
  await page.goto('/');
  const card = page.locator('.category-card[href="#category-broast"]');
  const dish = page.locator('.featured-section [data-product-id="broast-8"]');
  await dish.scrollIntoViewIfNeeded();
  await expect(card.locator('.category-fallback')).toBeVisible();
  await expect(dish.locator('img')).toHaveCount(0);

  const show = async (url) => {
    categoryImages.broast = url; productImages['broast-8'] = url;
    await refresh(page);
    for (const image of [card.locator('img'), dish.locator('img')]) {
      await expect(image).toHaveAttribute('src', url);
      await expect.poll(() => image.evaluate((element) => element.naturalWidth)).toBeGreaterThan(0);
    }
    await expect(card.locator('.category-fallback')).toHaveCount(0);
  };
  await show('/images/b.webp');
  aWorks = true;
  const before = aRequests;
  await show('/images/a.webp');
  expect(aRequests).toBeGreaterThan(before);
});
