// requirement: REQ-5.1
import { test,expect } from '@playwright/test';
import { home,nav,action,region,cartSetup,loginExisting,loginEmail,addressesStep,STEP } from './helpers';
import { verifiedCustomer } from './fixtures/data';

test("REQ-5.1: Start anonymous checkout", async ({ page }) => {
  await home(page);
  await cartSetup(page, STEP);
  await action(page, 'Proceed to checkout').click();
  await expect(region(page, 'Personal Information')).toBeVisible();
  await expect(region(page, 'Order summary')).toContainText(STEP);
  const customer = verifiedCustomer('checkout_user');
  await loginEmail(page, customer.email, customer.password);
  await action(nav(page), 'Cart').click();
  await action(page, 'Proceed to checkout').click();
  await addressesStep(page);
  await expect(region(page, 'Order summary')).toContainText(STEP);
});

test("REQ-5.1: Inspect signed-in customer", async ({ page }) => {
  await home(page);
  const customer = await loginExisting(page, 'checkout_user');
  await cartSetup(page, STEP);
  await action(page, 'Proceed to checkout').click();
  await expect(region(page, 'Personal Information')).toContainText(customer.email);
  await addressesStep(page);
  await expect(action(region(page, 'Addresses'), 'Add new address')).toBeVisible();
  await expect(region(page, 'Order summary')).toContainText(STEP);
});
