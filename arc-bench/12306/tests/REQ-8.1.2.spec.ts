import { expect } from '@playwright/test';
import { test } from './fixtures/test';

import { availableBookAction, bookingLoginTitle, button, dialog, entry, heading, loginFields, picture, row, search } from './helpers';

import { trains } from './fixtures/data';

test("REQ-8.1.2: Require quick login before booking", async ({ page }) => {
    await entry(page);
    await search(page);
    await (await availableBookAction(row(page, trains[0].number))).click();
    const d = dialog(page, bookingLoginTitle);
    await expect(picture(d, /\b12306\b|^Login$/i)).toBeVisible();
    await expect(heading(d, bookingLoginTitle)).toBeVisible();
    await expect(loginFields(d).account).toBeVisible();
    await expect(loginFields(d).password).toBeVisible();
    await expect(button(d, 'LOGIN')).toBeVisible();
    await expect(heading(page, 'Train Information:')).not.toBeVisible();
    await loginFields(d).account.fill('registered_user');
    await loginFields(d).password.fill('Password123!');
    await button(d, 'LOGIN').click();
    await expect(d).not.toBeVisible();
    await expect(heading(page, /^Train Information:?$/i)).toBeVisible();
    await expect(page.getByText('G1001', { exact: true }).filter({ visible: true })).not.toHaveCount(0);
});
