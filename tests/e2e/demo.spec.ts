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
  await page.getByRole('textbox', { name: 'Search customers' }).fill(name);
  await page.getByRole('button', { name: 'Apply filters' }).click();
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

test('moves a deal from the mobile board and updates totals and activity', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const period = page.getByRole('navigation', { name: 'Reporting period' });
  await period.getByRole('link', { name: '7 days' }).click();
  await expect(period.getByRole('link', { name: '7 days' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await page.getByRole('link', { name: 'Open pipeline' }).click();

  const board = page.getByRole('region', { name: 'Opportunity board' });
  const picker = board.getByRole('group', { name: 'Filter board by stage' });
  const totals = page.getByRole('region', { name: 'Pipeline totals' });
  const proposal = board.getByRole('region', { name: 'Proposal' });
  const deal = 'Crestview dispatch rollout';
  await expect(proposal.getByRole('link', { name: deal })).toBeVisible();
  await expect(
    picker.getByRole('button', { name: /^Proposal/ }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(totals).toContainText('$120,400.00');
  await page.screenshot({
    path: testInfo.outputPath('pipeline-proposal-mobile.png'),
  });

  await proposal.getByLabel('Move ' + deal).click();
  await proposal.getByRole('button', { name: 'Won', exact: true }).click();
  await expect(board.getByRole('status')).toHaveText(deal + ' moved to Won.');
  await expect(picker.getByRole('button', { name: /^Won/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(
    board
      .getByRole('region', { name: 'Won' })
      .getByRole('link', { name: deal }),
  ).toBeVisible();
  await expect(totals).toContainText('$102,000.00');
  await expect(totals).toContainText('$69,600.00');

  await board.getByRole('link', { name: 'Deal activity' }).click();
  const moveEvent = page
    .getByRole('listitem')
    .filter({ hasText: 'Moved · ' + deal })
    .filter({ hasText: 'Guest · Won' });
  await expect(moveEvent).toBeVisible();
  await page.goto('/pipeline?stage=WON');
  await expect(
    board
      .getByRole('region', { name: 'Won' })
      .getByRole('link', { name: deal }),
  ).toBeVisible();
  await page.setViewportSize({ width: 320, height: 760 });
  await page.getByRole('button', { name: 'تغییر زبان به فارسی' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.screenshot({
    path: testInfo.outputPath('pipeline-won-persian-mobile.png'),
  });
});
