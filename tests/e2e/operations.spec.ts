import { expect, test, type Page } from '@playwright/test';

async function login(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL('**/customers');
}

test('runs orders, opportunities, reporting, activity and account administration', async ({
  page,
  browser,
  baseURL,
}, testInfo) => {
  test.setTimeout(60_000);
  const password = process.env.NEXUS_SEED_PASSWORD;
  if (!password) throw new Error('Seed the Nexus test database.');
  await login(page, 'admin@example.test', password);
  const suffix = crypto.randomUUID().slice(0, 8);
  const customerRow = page
    .getByRole('row')
    .filter({ hasText: 'Olivia Carter' });
  const selectCustomer = customerRow.getByRole('checkbox', {
    name: 'Select Olivia Carter',
  });
  const bulkStatus = page.getByRole('combobox', {
    name: 'Status for selected customers',
  });
  for (const [value, name] of [
    ['PROSPECT', 'Prospect'],
    ['ACTIVE', 'Active'],
  ]) {
    await selectCustomer.check();
    await bulkStatus.selectOption(value);
    await page.getByRole('button', { name: 'Update selected' }).click();
    await expect(customerRow.getByText(name, { exact: true })).toBeVisible();
  }
  await page.getByRole('link', { name: 'Olivia Carter', exact: true }).click();
  await page
    .getByRole('heading', { name: 'Olivia Carter', exact: true })
    .waitFor();
  await page.getByLabel('New note').fill('Synthetic account note ' + suffix);
  await page.getByRole('button', { name: 'Add note' }).click();
  await expect(
    page.getByText('Synthetic account note ' + suffix),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Orders', exact: true }).click();
  await page.getByRole('link', { name: 'New order' }).click();
  await page
    .getByRole('combobox', { name: 'Customer', exact: true })
    .selectOption({ label: 'Olivia Carter · Brightlane' });
  await page
    .getByLabel('Description', { exact: true })
    .fill('Synthetic order ' + suffix);
  await page.getByLabel('Quantity', { exact: true }).fill('2');
  await page.getByLabel('Unit price (USD)', { exact: true }).fill('12.25');
  await page.getByRole('button', { name: 'Add line item' }).click();
  await page
    .getByLabel('Description', { exact: true })
    .nth(1)
    .fill('Second item');
  await page.getByLabel('Unit price (USD)', { exact: true }).nth(1).fill('8');
  await page.getByRole('button', { name: 'Create order' }).click();
  await page.waitForURL(/\/orders\/[a-f0-9-]+$/);
  const reference = await page.getByRole('heading', { level: 1 }).innerText();
  await expect(page.getByText('$32.50', { exact: true })).toBeVisible();
  await page.getByLabel('Next status').selectOption('CONFIRMED');
  await page.getByRole('button', { name: 'Apply change' }).click();
  const orderStep = page
    .getByRole('list', { name: 'Order lifecycle' })
    .locator('[aria-current="step"]');
  await expect(orderStep).toContainText('Confirmed');
  await page.getByLabel('Next status').selectOption('FULFILLED');
  await page.getByRole('button', { name: 'Apply change' }).click();
  await expect(orderStep).toContainText('Fulfilled');
  await page.getByRole('link', { name: 'Pipeline', exact: true }).click();
  await page.getByRole('link', { name: 'New opportunity' }).click();
  const title = 'Synthetic opportunity ' + suffix;
  await page.getByLabel('Opportunity name').fill(title);
  await page
    .getByRole('combobox', { name: 'Customer', exact: true })
    .selectOption({ label: 'Olivia Carter · Brightlane' });
  await page.getByLabel('Estimated value (USD)').fill('1500.50');
  await page.getByRole('button', { name: 'Create opportunity' }).click();
  await page.waitForURL(/\/pipeline\/[a-f0-9-]+$/);
  await page.getByLabel('Next stage').selectOption('QUALIFIED');
  await page.getByRole('button', { name: 'Apply change' }).click();
  const dealStep = page
    .getByRole('list', { name: 'Pipeline stages' })
    .locator('[aria-current="step"]');
  await expect(dealStep).toContainText('Qualified');
  await page.getByRole('link', { name: 'Back to pipeline' }).click();
  await expect(page.getByRole('link', { name: title })).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath('pipeline.png'),
    fullPage: true,
  });
  await page.getByRole('link', { name: 'Reports', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Reports', exact: true }),
  ).toBeVisible();
  const csv = await page.request.get(
    (await page
      .getByRole('link', { name: 'Export CSV' })
      .getAttribute('href'))!,
  );
  expect(csv.status()).toBe(200);
  expect(csv.headers()['content-type']).toContain('text/csv');
  expect(await csv.text()).toContain(reference);
  await page.getByRole('link', { name: 'Activity', exact: true }).click();
  await expect(
    page.getByText('Moved · ' + title, { exact: true }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Overview', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Revenue by fulfillment date' }),
  ).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath('overview.png'),
    fullPage: true,
  });
  await page.getByRole('link', { name: 'Users', exact: true }).click();
  const email = 'nexus-' + suffix + '@example.test';
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByRole('button', { name: 'Create invitation' }).click();
  const invite = await page
    .getByRole('link', { name: 'Open invitation link' })
    .getAttribute('href');
  expect(invite).toBeTruthy();
  const guest = await browser.newContext({ baseURL });
  try {
    const viewer = await guest.newPage();
    await viewer.goto(invite!);
    await viewer.getByLabel('Display name').fill('Synthetic ' + suffix);
    await viewer.getByLabel('Password', { exact: true }).fill(password);
    await viewer.getByRole('button', { name: 'Activate account' }).click();
    await viewer.waitForURL('**/login?welcome=1');
    await login(viewer, email, password);
    await expect(
      viewer.getByRole('link', { name: 'Users', exact: true }),
    ).toHaveCount(0);
    expect((await viewer.request.get('/api/reports/orders.csv')).status()).toBe(
      403,
    );
    await viewer.getByRole('link', { name: 'Settings', exact: true }).click();
    await expect(
      viewer.getByRole('heading', { name: 'Workspace settings' }),
    ).toHaveCount(0);
    const displayName = 'Updated ' + suffix;
    await viewer.getByLabel('Display name').fill(displayName);
    await viewer.getByRole('button', { name: 'Save profile' }).click();
    await expect(viewer.locator('.avatar')).toHaveText('UP');
    const nextPassword = 'synthetic-password-' + suffix;
    await viewer.getByLabel('Current password').fill(password);
    await viewer.getByLabel('New password').fill(nextPassword);
    await viewer.getByRole('button', { name: 'Update password' }).click();
    await viewer.waitForURL('**/login?passwordUpdated=1');
    await login(viewer, email, nextPassword);
    await viewer.getByRole('link', { name: 'Settings', exact: true }).click();
    await expect(viewer.getByLabel('Display name')).toHaveValue(displayName);
    await page.getByLabel('Search accounts').fill(email);
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await page.waitForURL((url) => url.searchParams.get('q') === email);
    const row = page.locator('.account-row').filter({ hasText: email });
    await row.getByLabel('Access').selectOption('false');
    await row.getByRole('button', { name: 'Save access' }).click();
    await expect(row.getByText('Inactive', { exact: true })).toBeVisible();
    await viewer.goto('/orders');
    await expect(viewer).toHaveURL(/\/login$/);
  } finally {
    await guest.close();
  }
  await page.getByRole('link', { name: 'Settings', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Workspace settings' }),
  ).toBeVisible();
  await page.getByLabel('Workspace name').fill('Nexus QA ' + suffix);
  await page.getByRole('button', { name: 'Save workspace' }).click();
  await expect(
    page.getByRole('banner').getByText('Nexus QA ' + suffix),
  ).toBeVisible();
  await page.getByLabel('Workspace name').fill('Nexus');
  await page.getByRole('button', { name: 'Save workspace' }).click();
  await expect(
    page.getByRole('banner').getByText('Nexus', { exact: true }),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('link', { name: 'Pipeline', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Sales pipeline' }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
