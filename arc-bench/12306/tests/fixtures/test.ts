import { test as base, type Page } from '@playwright/test';
import { addDays, railwayToday, railwayTimezone } from './clock';

const dates = new WeakMap<Page, string>();

export function travelDate(page: Page, offset = 0) {
    const today = dates.get(page);
    if (!today) throw new Error('Travel date requires the 12306 test fixture');
    return addDays(today, offset);
}

export const test = base.extend<{ railwayDate: void }>({
    timezoneId: railwayTimezone,
    railwayDate: [async ({ page }, use) => {
        dates.set(page, railwayToday());
        await use();
    }, { auto: true }],
});
