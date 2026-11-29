
import { expect } from '@playwright/test';
import { test, setChecked, button, radio, textVisible, textToken, orderNumber, orderRecord, region, openOrders, openHome, openBooking, submitBooking, heading } from "./helpers";


test('REQ-3.9: Pay with simulated Alipay', async ({ page }) => {
  await openHome(page);
  await openBooking(page);
  await submitBooking(page);
  await heading(page, 'Payment');
  const number = await orderNumber(page);
  await setChecked(radio(page, 'Alipay'));
  await button(page, 'Pay now').click();
  await textVisible(page, /^(?:[✓✔]\s*)?Payment successful[.!]?$/i);
  await textVisible(page, textToken('JD5162'));
  await textVisible(page, textToken(number));
  await openHome(page);
  await openOrders(page);
  const order = orderRecord(region(page, 'Order list'), number);
  await textVisible(order, 'Not traveled');
  await button(order, 'View details').click();
  await page.reload();
  await textVisible(page, textToken(number));
  await textVisible(region(page, 'Payment status'), /^(?:Paid|Not traveled)$/i);
  await expect(button(region(page, 'Payment status'), 'Pay now')).toHaveCount(0);
  await expect(button(region(page, 'Payment status'), 'Cancel order')).toHaveCount(0);
});
