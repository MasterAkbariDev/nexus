import { expect, test } from '@playwright/test';

test('sign in and create, edit, and delete a customer', async ({
  page,
}, testInfo) => {
  const password = process.env.NEXUS_SEED_PASSWORD;
  if (!password)
    throw new Error('Seed the Nexus database before running the browser test.');
  const name = 'Browser ' + crypto.randomUUID().slice(0, 8);
  await page.goto('/customers');
  await page.getByLabel('Email').fill('admin@example.test');
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('button', { name: 'Add customer' }).click();
  await page.screenshot({ path: testInfo.outputPath('nexus-desktop.png') });
  let panel = page.getByRole('dialog');
  await panel.getByLabel('Name').fill(name);
  await panel.getByLabel('Email').fill(name.replace(' ', '') + '@example.test');
  await panel.getByLabel('Company').fill('Browser demo');
  await panel.getByRole('button', { name: 'Save customer' }).click();
  await expect(panel).not.toBeVisible();
  await page.getByRole('textbox', { name: 'Search customers' }).fill(name);
  await page.getByRole('button', { name: 'Apply filters' }).click();
  await page.waitForURL((url) => url.searchParams.get('q') === name);
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await page.getByRole('button', { name: 'Edit customer ' + name }).click();
  panel = page.getByRole('dialog');
  await panel.getByLabel('Status').selectOption('INACTIVE');
  await panel.getByRole('button', { name: 'Save customer' }).click();
  await expect(page.getByRole('cell', { name: 'Inactive' })).toBeVisible();
  await page.getByRole('button', { name: 'Delete ' + name }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Delete', exact: true })
    .click();
  await expect(
    page.getByText('No customers match these filters.'),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/customers');
  await expect(
    page.getByRole('button', { name: 'Add customer' }),
  ).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('nexus-mobile.png') });
  await page.getByRole('button', { name: 'تغییر زبان به فارسی' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.getByRole('button', { name: 'تغییر پوسته' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'fa');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'تغییر پوسته' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});
