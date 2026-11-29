import { expect } from '@playwright/test';
import { test, travelDate } from './fixtures/test';

import { button, entry, field, orderRow, orderSetup, orders } from './helpers';

import { bookingAccounts } from './fixtures/data';


test("REQ-5.4.1: Open upcoming-trip view", async ({ page }) => {
  await entry(page);
  const journey = await orderSetup(page, bookingAccounts.upcoming, travelDate(page, 1), true);
  await orders(page, 'Upcoming trips');
  await expect(orderRow(page, journey)).toContainText('Paid');
});
