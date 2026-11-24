import { expect, test } from '@playwright/test';

test('starts a guest workspace, saves preferences and isolates its records', async ({
  page,
  browser,
  baseURL,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
  await expect(page.getByText('Portfolio demo')).toBeVisible();
  await expect(
    page.request.get('/api/auth/session').then((response) => response.status()),
  ).resolves.toBe(404);

  await page.goto('/customers');
  const name = 'Demo ' + crypto.randomUUID().slice(0, 8);
  await page.getByRole('button', { name: 'Add customer' }).click();
  const form = page.getByRole('dialog');
  await form.getByLabel('Name').fill(name);
  await form.getByLabel('Email').fill(name.replace(' ', '') + '@example.test');
  await form.getByLabel('Company').fill('Browser demo');
  await form.getByRole('button', { name: 'Save customer' }).click();
  await expect(form).not.toBeVisible();
  const record = page.getByRole('link', { name, exact: true });
  await expect(record).toBeVisible();
  const href = await record.getAttribute('href');
  expect(href).toBeTruthy();

  const otherContext = await browser.newContext({ baseURL });
  try {
    const otherPage = await otherContext.newPage();
    await otherPage.goto('/customers');
    await expect(
      otherPage.getByRole('link', { name, exact: true }),
    ).toHaveCount(0);
    await otherPage.goto(href!);
    await expect(
      otherPage.getByRole('heading', { name: 'Page not found' }),
    ).toBeVisible();
    await expect(otherPage.getByRole('heading', { name })).toHaveCount(0);
  } finally {
    await otherContext.close();
  }

  await page.getByRole('button', { name: 'تغییر زبان به فارسی' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'fa');
  await page.getByRole('button', { name: 'تغییر پوسته' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.context().clearCookies({ name: /^nexus-(language|theme)$/ });
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('keeps navigation usable at 320 pixels and in both reading directions', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto('/');
  const navigation = page.getByRole('navigation', { name: 'Main navigation' });
  await expect(navigation).toBeVisible();
  const more = navigation.getByRole('button', { name: 'More' });
  expect((await more.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await more.click();
  const menu = page.getByRole('dialog', { name: 'Workspace' });
  await expect(menu).toBeVisible();
  await menu.getByRole('link', { name: 'Reports' }).click();
  await expect(
    page.getByRole('heading', { name: 'Reports', exact: true }),
  ).toBeVisible();
  await expect(menu).not.toBeVisible();
  await navigation.getByRole('link', { name: 'Orders' }).click();
  await expect(
    page.getByRole('heading', { name: 'Orders', exact: true }),
  ).toBeVisible();
  const pageWidth = () =>
    page.evaluate(() => document.documentElement.scrollWidth);
  expect(await pageWidth()).toBe(320);
  await page.getByRole('button', { name: 'تغییر زبان به فارسی' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  expect(await pageWidth()).toBe(320);
  await page.screenshot({
    path: testInfo.outputPath('nexus-mobile-persian.png'),
  });
});
