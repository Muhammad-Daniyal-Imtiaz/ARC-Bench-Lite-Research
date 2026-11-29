import { expect } from '@playwright/test';
import { test } from './fixtures/test';

import { center, centerMenu, signInVerifiedAccount, entry, region } from './helpers';


test("REQ-5.1.1: Open authenticated personal center", async ({ page }) => {
  await entry(page);
  const account = await signInVerifiedAccount(page);
  await center(page);
  await expect(centerMenu(page)).toBeVisible();
  await expect(region(page, 'Notice')).toContainText(account.username);
});
