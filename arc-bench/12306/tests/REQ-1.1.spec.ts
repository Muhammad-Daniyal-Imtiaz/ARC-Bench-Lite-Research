import { expect } from '@playwright/test';
import { test } from './fixtures/test';

import { button, entry, field, home, link, picture, region } from './helpers';

test("REQ-1.1: Browse public homepage", async ({ page }) => {
    await entry(page);
    await expect(picture(page, '12306')).toBeVisible();
    for (const name of ['Login', 'My 12306'])
        await expect(link(page, name)).toBeVisible();
    for (const name of ['Home', 'Booking'])
        await expect(link(page.getByRole('navigation'), name)).toBeVisible();
    await home(page);
    const s = region(page, 'Ticket search');
    await expect(field(s, 'From')).toHaveCount(1);
    await expect(field(s, 'To')).toHaveCount(1);
    await expect(field(s, 'Date')).toHaveCount(1);
    await expect(button(s, 'Search')).toBeEnabled();
});
