import { test, expect } from './fixtures.js';

test('turning table: arrow keys and dragging choose the category the link opens, and any plate opens its own', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const name = page.locator('.table-name');
  await expect(name).toHaveText('بروست');
  await page.getByRole('link', { name: 'تصفّح قسم بروست' }).focus();
  await page.keyboard.press('ArrowLeft');
  await expect(name).toHaveText('كريسبي');
  await page.keyboard.press('ArrowLeft');
  await expect(name).toHaveText('جنحان');
  await page.keyboard.press('ArrowRight');
  await expect(name).toHaveText('كريسبي');
  const stage = await page.locator('.table-stage').boundingBox();
  const y = stage.y + stage.height * 0.2;
  await page.mouse.move(195, y); await page.mouse.down(); await page.mouse.move(345, y, { steps: 8 }); await page.mouse.up();
  await expect(name).toHaveText('جنحان');
  await page.getByRole('link', { name: 'تصفّح قسم جنحان' }).click();
  await expect(page).toHaveURL(/#category-wings$/);
  await expect(page.getByRole('heading', { name: 'جنحان', exact: true })).toBeInViewport();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.locator('.table-slot.is-front .plate').click();
  await expect(page).toHaveURL(/#category-wings$/);
  await expect(page.getByRole('heading', { name: 'جنحان', exact: true })).toBeInViewport();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.locator('.table-slot:has(a[href="#category-crispy"]) .plate').click();
  await expect(page).toHaveURL(/#category-crispy$/);
  await expect(page.getByRole('heading', { name: 'كريسبي', exact: true })).toBeInViewport();
});

test('the table spins on arrival, settles on the first category, and never spins with reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const angle = () => page.locator('.table-intro').evaluate((element) => { const { a, b } = new DOMMatrix(getComputedStyle(element).transform); return Math.abs(Math.round(Math.atan2(b, a) * 180 / Math.PI)); });
  const running = () => page.locator('.table-intro').evaluate((element) => element.getAnimations().length);
  await page.goto('/');
  await expect(page.locator('.table-name')).toHaveText('بروست');
  expect(await running()).toBe(0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.reload();
  await expect(page.locator('.table-name')).toHaveText('بروست');
  expect(await running()).toBe(1);
  await expect.poll(angle, { timeout: 6000 }).toBe(0);
  await page.locator('.table-slot.is-front .plate').click();
  await expect(page).toHaveURL(/#category-broast$/);
});

test('the footer credits link to the original project and to the developer', async ({ page }) => {
  await page.goto('/');
  const footer = page.getByRole('contentinfo');
  await expect(footer.getByRole('link', { name: /المشروع الأصلي/ })).toHaveAttribute('href', 'https://github.com/jawadshahen28/family-restaurant-menu');
  await expect(footer.getByRole('link', { name: /تعديل وتطوير/ })).toHaveAttribute('href', 'https://github.com/ahmadessawii06');
});

test('the headline and category names are never clipped or split, and the skip link stays hidden', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.category-heading h2')).toHaveCount(6);
  await page.evaluate(() => document.fonts.ready);
  for (const [width, height] of [[320, 568], [390, 844], [820, 1180], [861, 900], [1024, 768], [1440, 900], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    const layout = await page.evaluate(() => {
      const textRects = (element) => { const range = document.createRange(); range.selectNodeContents(element); return [...range.getClientRects()]; };
      const words = [...document.querySelectorAll('#hero-title span')].map((word) => textRects(word)[0]);
      const plate = document.querySelector('.table-slot.is-front .plate')?.getBoundingClientRect();
      return {
        titleFits: words.every((word) => word.left >= 0 && word.right <= document.documentElement.clientWidth),
        // Only phones and tablets have the table; a computer opens on the meal picker.
        table: !!plate,
        besidePlate: !plate || innerWidth <= 860 || (words[0].left >= plate.right && words[1].right <= plate.left),
        split: [...document.querySelectorAll('.category-heading h2')].filter((heading) => textRects(heading).length > 1).map((heading) => heading.textContent),
      };
    });
    expect(layout, `${width}x${height}`).toEqual({ table: width < 1024, titleFits: true, besidePlate: true, split: [] });
    await expect(page.locator('.skip-link')).not.toBeInViewport();
    await page.screenshot({ path: `test-results/hero-${width}.png` });
  }
});

test('on a computer every dish card fills its row, with the price beside its button', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.category-heading h2')).toHaveCount(6);
  await page.evaluate(() => document.fonts.ready);
  for (const width of [861, 1024, 1200, 1366, 1440, 1600, 1700, 1920, 2560]) {
    await page.setViewportSize({ width, height: 900 });
    const problems = await page.evaluate(() => {
      const box = (element) => element.getBoundingClientRect();
      const found = [];
      if (document.documentElement.scrollWidth > document.documentElement.clientWidth) found.push('page scrolls sideways');
      for (const grid of document.querySelectorAll('.menu-category .product-grid, .product-grid--featured')) {
        const edges = box(grid);
        const last = box(grid.lastElementChild);
        if (Math.abs(last.left - edges.left) > 2) found.push(`gap after ${grid.lastElementChild.dataset.productId}`);
        for (const card of grid.children) {
          const foot = box(card.querySelector('.product-foot'));
          const price = box(card.querySelector('.product-price'));
          const button = box(card.querySelector('.product-actions'));
          if (foot.left < box(card).left + 8 || button.left < foot.left || price.left < button.right - 1) found.push(`price bar of ${card.closest('section').id || 'featured'} ${card.dataset.productId}: ${[box(card).left, foot.left, button.left, button.right, price.left].map(Math.round)}`);
        }
      }
      return found;
    });
    expect(problems, `${width}px`).toEqual([]);
  }
});

test('search finds spelling variants, explains empty results and returns to a chosen category', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const search = page.getByRole('searchbox', { name: 'ابحث في المنيو' });
  await search.fill('بطاطه ساخنه');
  await expect(page.locator('.search-results .product-card')).toHaveCount(1);
  await expect(page.locator('.search-results [data-product-id="golden-fries"]')).toBeVisible();
  await expect(page.getByRole('status', { name: 'نتائج البحث' })).toContainText('صنف واحد');
  await search.fill('بيتزا');
  await expect(page.getByRole('heading', { name: 'ما لقينا «بيتزا»' })).toBeVisible();
  await page.locator('.category-strip').getByRole('link', { name: 'ساندويشات', exact: true }).click();
  await expect(search).toHaveValue('');
  await expect(page.getByRole('heading', { name: 'ساندويشات', exact: true })).toBeInViewport();
});

test('dish details open, order, and close with Back, Escape and the close button', async ({ page }) => {
  await page.goto('/');
  const card = page.locator('.featured-section [data-product-id="hot-wings"]');
  const open = card.getByRole('button', { name: 'تفاصيل جنحان حار', exact: true });
  const dialog = page.getByRole('dialog', { name: 'جنحان حار' });
  await open.click();
  await expect(dialog).toBeVisible();
  await expect(page).toHaveURL(/\?dish=hot-wings$/);
  await dialog.getByRole('button', { name: 'إضافة جنحان حار للسلة', exact: true }).click();
  await expect(dialog.getByLabel('عدد جنحان حار', { exact: true })).toHaveText('1');
  await page.goBack();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('.cart-summary-total strong')).toHaveText('28 ₪');
  await open.click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(open).toBeFocused();
  await page.goto('/?dish=hot-wings');
  await dialog.getByRole('button', { name: 'إغلاق التفاصيل' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL('/');
});

test('keyboard focus follows add into the stepper and back again', async ({ page }) => {
  await page.goto('/');
  const card = page.locator('.featured-section [data-product-id="broast-4"]');
  const add = card.getByRole('button', { name: 'إضافة بروست ٤ قطع للسلة', exact: true });
  await add.focus();
  await page.keyboard.press('Enter');
  await expect(card.getByRole('button', { name: 'زيادة كمية بروست ٤ قطع', exact: true })).toBeFocused();
  await card.getByRole('button', { name: 'تقليل كمية بروست ٤ قطع', exact: true }).press('Enter');
  await expect(add).toBeFocused();
});

test('the skip link keeps the confirmation token in the URL', async ({ page }) => {
  const url = `/order-success/507f1f77bcf86cd799439011#token=${'A'.repeat(43)}`;
  await page.goto(url);
  await page.getByRole('link', { name: 'انتقل إلى المحتوى' }).press('Enter');
  await expect(page.locator('#main-content')).toBeFocused();
  await expect(page).toHaveURL(url);
});

test('with motion allowed, the flying plate never blocks ordering and cleans up after itself', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await page.locator('.featured-section [data-product-id="broast-8"] .add-button').click();
  await expect(page.locator('.cart-summary-total strong')).toHaveText('60 ₪');
  await expect(page.locator('.flying-plate')).toHaveCount(0);
  await page.locator('.cart-summary-action').click();
  await expect(page.getByTestId('cart-total')).toHaveText('60 ₪');
});
