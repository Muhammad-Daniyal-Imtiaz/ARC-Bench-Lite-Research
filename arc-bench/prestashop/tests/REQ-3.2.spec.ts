// requirement: REQ-3.2
import { test,expect } from '@playwright/test';
import { home,nav,action,openProduct,cartRow,emptyCartMessage,success,DETAIL,field,selectField,chooseOption,choice,setChoice,expectStockRejection,stockRejectionAlert,region,expectMoney } from './helpers';
import { storefrontInput } from './fixtures/data';

test("REQ-3.2: Choose M and White", async ({ page }) => {
  await home(page); await openProduct(page, DETAIL);
  const size = selectField(page, 'Size');
  await chooseOption(size, 'M');

  await setChoice(choice(page, 'radio', 'White'));
  await expect(choice(page, 'radio', 'White')).toBeChecked();
  await expectMoney(region(region(page, 'Product information'), 'Sale price'), 24);
  await expect(region(page, 'Stock status')).toContainText(/Available stock\s*:\s*50(?!\d)/);
});

test("REQ-3.2: Adjust and directly enter quantity", async ({ page }) => {
  await home(page); await openProduct(page, DETAIL);
  const q = field(page, 'Quantity'); await expect(q).toHaveValue('1');
  await action(page, 'Increase quantity').click(); await expect(q).toHaveValue('2');
  await action(page, 'Decrease quantity').click(); await expect(q).toHaveValue('1');
  const decrease = action(page, 'Decrease quantity');
  if (await decrease.isEnabled()) await decrease.click();
  await expect(q).toHaveValue('1');
  const quantity = String(storefrontInput().quantity);
  await q.fill(quantity); await expect(q).toHaveValue(quantity);
});

test("REQ-3.2: Reject quantity exceeding stock", async ({ page }) => {
  await home(page); await openProduct(page, DETAIL);
  const requested = storefrontInput().beyondStock;
  await expect(stockRejectionAlert(page)).toHaveCount(0);
  await field(page, 'Quantity').fill(String(requested));
  await expect(field(page, 'Quantity')).toHaveValue(String(requested));
  await action(page, 'Add to cart').click();
  await expectStockRejection(page, requested, 'M/White');
  await expect(success(page)).toBeHidden();
  await action(nav(page), 'Cart').click();
  await expect(emptyCartMessage(page)).toBeVisible();
  await expect(cartRow(page, DETAIL)).toHaveCount(0);
});

test("REQ-3.2: Carry selected variant price and stock into cart", async ({ page }) => {
  await home(page); await openProduct(page, DETAIL);
  await chooseOption(selectField(page, 'Size'), 'L');
  await setChoice(choice(page, 'radio', 'Black'));
  await expectMoney(region(region(page, 'Product information'), 'Sale price'), 36);
  await expect(region(page, 'Stock status')).toContainText(/Available stock\s*:\s*2(?!\d)/);
  await field(page, 'Quantity').fill('3');
  await action(page, 'Add to cart').click();
  await expectStockRejection(page, 3, 'L/Black');
  await expect(success(page)).toBeHidden();
  await field(page, 'Quantity').fill('2');
  await action(page, 'Add to cart').click();
  await expect(success(page)).toBeVisible();
  await action(success(page), 'Proceed to checkout').click();
  const row = cartRow(page, DETAIL);
  await expect(row).toContainText(/Size\s*:?\s*L/);
  await expect(row).toContainText(/Color\s*:?\s*Black/);
  await expect(field(row, 'Quantity')).toHaveValue('2');
  await expectMoney(region(row, 'Unit price'), 36);
  await expectMoney(region(row, 'Subtotal'), 72);
  await expectMoney(region(region(page, 'Cart summary'), 'Total'), 77);
});
