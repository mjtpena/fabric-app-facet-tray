import { expect, test } from '@playwright/test';

import { assertNoHorizontalScroll, openApp, watchConsole } from '@x10/shared/e2e';

test.describe('Facet Tray acceptance criteria', () => {
  test('AC1: Area with one practice test is frosted and uses 40% prior in readiness', async ({ page }) => {
    const consoleWatch = watchConsole(page);
    await openApp(page, '/', 'demo-sam');
    const frostedStone = page.locator('[data-area-name="Lakehouse & Delta Storage"]');
    await expect(frostedStone).toBeVisible();
    await expect(frostedStone).toHaveAttribute('data-frosted', 'true');
    await expect(frostedStone).toHaveAttribute('data-mastery', '40');
    await frostedStone.click();
    await expect(page.getByTestId('stone-inspector')).toContainText('40% unmeasured prior');
    consoleWatch.assertClean();
  });

  test('AC2: Cut list hour allocation sums exactly to weekly hours and favours heaviest low-mastery area', async ({ page }) => {
    const consoleWatch = watchConsole(page);
    await openApp(page, '/cut-list', 'demo-sam');
    await expect(page.getByText('10.00 h')).toBeVisible();
    // First row in sorted table must be the heavy unmeasured Lakehouse & Delta Storage area
    const firstRow = page.locator('tbody tr').first();
    await expect(firstRow).toContainText('Lakehouse & Delta Storage');
    await assertNoHorizontalScroll(page);
    consoleWatch.assertClean();
  });

  test('AC3: Kiln previews spaced review intervals (1, 3, 7, 14 days) across score boundaries', async ({ page }) => {
    const consoleWatch = watchConsole(page);
    await openApp(page, '/kiln', 'demo-sam');
    const score = page.getByLabel('Score (%)');

    await score.fill('59');
    await expect(page.getByText('1 day')).toBeVisible();
    await score.fill('60');
    await expect(page.getByText('3 days')).toBeVisible();
    await score.fill('80');
    await expect(page.getByText('7 days')).toBeVisible();
    await score.fill('90');
    await expect(page.getByText('14 days')).toBeVisible();
    consoleWatch.assertClean();
  });

  test('AC4: Setting examOn after voucher expiry is refused with both dates shown', async ({ page }) => {
    const consoleWatch = watchConsole(page);
    await openApp(page, '/bench', 'demo-sam');
    await page.getByLabel('Start date').fill('2026-01-01');
    await page.getByLabel('Target exam date').fill('2026-04-20');
    await page.getByLabel('Voucher expiry date (optional)').fill('2026-03-15');
    await page.getByRole('button', { name: 'Build study plan' }).click();
    await expect(page.getByRole('alert')).toContainText('2026-04-20');
    await expect(page.getByRole('alert')).toContainText('2026-03-15');
    await assertNoHorizontalScroll(page);
    consoleWatch.assertClean();
  });

  test('AC5: Light meter shows Go for ready candidate and Hold for candidate with unmeasured heavy area; centrepiece lenses & list work', async ({ page }, info) => {
    const consoleWatch = watchConsole(page);
    const phone = info.project.name === 'phone';

    // Maya Chen is Go ready
    await openApp(page, '/light-meter', 'demo-maya');
    await expect(page.getByText(/Verdict: GO/)).toBeVisible();

    // Sam Taylor is Hold
    await openApp(page, '/light-meter', 'demo-sam');
    await expect(page.getByText(/Verdict: HOLD/)).toBeVisible();

    // Centrepiece lens switch, Today focus, and List view parity
    await openApp(page, '/', 'demo-sam');
    await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: 'Time' }).click();
    await page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: 'Mastery' }).click();
    if (phone) {
      await page.getByRole('button', { name: /^Today/ }).click();
    }
    await page.getByRole('button', { name: /Study Lakehouse/i }).first().click();
    await expect(page.getByTestId('stone-inspector')).toBeVisible();
    await page.getByRole('radio', { name: 'List' }).click();
    await expect(page.getByTestId('tray-list-table')).toBeVisible();
    await expect(page.getByText('Frosted (40% prior)').first()).toBeVisible();
    consoleWatch.assertClean();
  });
});
