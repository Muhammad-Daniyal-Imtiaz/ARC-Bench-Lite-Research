import { expect } from '@playwright/test';
import { test } from './fixtures/test';

import { button, center, centerMenu, centerMenuEntry, signInVerifiedAccount, entry, link, loginFields, picture, region } from './helpers';

test("REQ-5.1.2: Intercept logged-out personal center", async ({ page }) => {
    await entry(page);
    await link(page, 'My 12306').click();
    await expect(loginFields(page).account).toBeVisible();
    await expect(loginFields(page).password).toBeVisible();
    await expect(button(page, 'LOGIN')).toBeVisible();
});
test("REQ-5.1.2: Enter authenticated personal center", async ({ page }) => {
    await entry(page);
    const account = await signInVerifiedAccount(page);
    await center(page);
    for (const name of ['Personal Center', 'Order center', 'Information management'])
        await expect(centerMenuEntry(centerMenu(page), name)).toBeVisible();
    await expect(region(page, 'Notice')).toContainText(account.username);
    await expect(picture(region(page, 'Notice'), 'Notice')).toBeVisible();
});
