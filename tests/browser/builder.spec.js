import { test, expect } from './fixtures.js';

const cart = (page) => page.evaluate(() => Object.fromEntries(JSON.parse(localStorage.getItem('family-restaurant-cart-v1') || '[]').map((item) => [item.productId, item.quantity])));
const extrasOf = (dialog) => dialog.getByRole('group', { name: 'زيد على وجبتك' }).getByRole('button', { name: /^زيد / });

test('a meal is built with extras and a quantity, then slid into the cart', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?dish=broast-8');
  const dialog = page.getByRole('dialog');
  const price = dialog.locator('.builder-sum .product-price > span');
  const amount = async () => Number((await price.textContent()).replace(/[^\d.]/g, ''));
  const base = await amount();
  const first = extrasOf(dialog).first();
  await first.click();
  await first.click();
  await expect(dialog.locator('.builder-amount')).toHaveText('2');
  await expect(dialog.locator('.builder-extra')).toHaveCount(2);
  const withExtras = await amount();
  expect(withExtras).toBeGreaterThan(base);
  await dialog.getByRole('button', { name: /^شيل / }).click();
  await expect(dialog.locator('.builder-amount')).toHaveText('1');
  await expect(dialog.locator('.builder-extra')).toHaveCount(1);
  await dialog.getByRole('button', { name: /^زيادة كمية/ }).click();
  expect(await amount()).toBe(base * 2 + (withExtras - base) / 2);

  const slide = dialog.getByRole('button', { name: /^اسحب للسلة/ });
  const box = await slide.boundingBox();
  const y = box.y + box.height / 2;
  const right = box.x + box.width - 33;
  // Letting go early springs back and orders nothing.
  await page.mouse.move(right, y); await page.mouse.down(); await page.mouse.move(right - 70, y, { steps: 4 }); await page.mouse.up();
  await expect(slide).toHaveClass(/is-idle/);
  expect(await cart(page)).toEqual({});
  await page.mouse.move(right, y); await page.mouse.down(); await page.mouse.move(box.x + 30, y, { steps: 6 }); await page.mouse.up();
  await expect(dialog).toHaveCount(0, { timeout: 6000 });
  const ordered = await cart(page);
  expect(ordered['broast-8']).toBe(2);
  expect(Object.values(ordered).sort()).toEqual([1, 2]);
  await expect(page).toHaveURL('/');
});

test('swiping, arrows and keys change the dish, keep the extras, and Back still closes the sheet', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('.menu-category [data-product-id="broast-8"] .product-open').click();
  const dialog = page.getByRole('dialog');
  const title = dialog.locator('#dish-title');
  const before = await title.textContent();
  await extrasOf(dialog).first().click();
  await dialog.getByRole('button', { name: 'الوجبة التالية' }).click();
  await expect(title).not.toHaveText(before);
  await expect(dialog.locator('.builder-amount')).toHaveText('1');
  await page.keyboard.press('ArrowRight');
  await expect(title).toHaveText(before);
  const table = await dialog.locator('.builder-table').boundingBox();
  const y = table.y + table.height * 0.35;
  await page.mouse.move(160, y); await page.mouse.down(); await page.mouse.move(260, y, { steps: 6 }); await page.mouse.up();
  await expect(title).not.toHaveText(before);
  await page.goBack();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL('/');
  expect(await cart(page)).toEqual({});
});

test('with motion on, the order is packed and the sheet closes itself; a tap skips the show', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/?dish=broast-8');
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: /^اسحب للسلة/ }).click();
  // The cart is filled straight away, whatever happens to the animation.
  await expect.poll(() => cart(page)).toEqual({ 'broast-8': 1 });
  await expect(page.locator('.packing')).toBeVisible();
  await expect(page.locator('.packing-piece')).toHaveCount(6);
  await expect(dialog).toHaveCount(0, { timeout: 8000 });
  await page.goto('/?dish=broast-8');
  await dialog.getByRole('button', { name: /^اسحب للسلة/ }).click();
  await page.locator('.packing').click();
  await expect(dialog).toHaveCount(0, { timeout: 1000 });
  expect(await cart(page)).toEqual({ 'broast-8': 2 });
});

test('the sheet fits every screen, with the extras and the slide in view', async ({ page }) => {
  await page.goto('/?dish=broast-8');
  await page.evaluate(() => document.fonts.ready);
  for (const [width, height] of [[320, 568], [360, 640], [390, 844], [430, 932], [820, 1180], [844, 390], [1024, 768], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    const fits = await page.evaluate(() => {
      const bottom = (selector) => document.querySelector(selector).getBoundingClientRect().bottom;
      const sheet = document.querySelector('.builder');
      return {
        sideways: sheet.scrollWidth > sheet.clientWidth,
        slide: bottom('.slide') <= innerHeight,
        hiddenExtras: Math.max(0, Math.round(bottom('.builder-chip') - document.querySelector('.builder-buy').getBoundingClientRect().top)),
      };
    });
    expect(fits, `${width}x${height}`).toEqual({ sideways: false, slide: true, hiddenExtras: 0 });
  }
});
