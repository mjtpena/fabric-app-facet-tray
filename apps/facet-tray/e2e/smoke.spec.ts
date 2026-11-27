import { expect, test } from '@playwright/test';

import { assertNoHorizontalScroll, openApp, watchConsole } from '@x10/shared/e2e';

test('loads lapidary tray, logs a session in Kiln, sees it listed, no console errors', async ({ page }) => {
  const consoleWatch = watchConsole(page);
  await openApp(page, '/', 'demo-sam');
  await expect(page.getByTestId('facet-tray-svg')).toBeVisible();
  await assertNoHorizontalScroll(page);

  await openApp(page, '/kiln', 'demo-sam');
  await page.getByLabel('Note (optional)').fill('Smoke test mock review');
  await page.getByRole('button', { name: 'Record session' }).click();
  await expect(page.getByText(/Next spaced review/)).toBeVisible();
  await assertNoHorizontalScroll(page);
  consoleWatch.assertClean();
});
