
import { test, action, openHome, signedOut, signInVerifiedAccount } from "./helpers";


test('REQ-1.8: Log out and retain signed-out state', async ({ page }) => {
  await openHome(page);
  await signInVerifiedAccount(page);
  await action(page, 'My account').hover();
  await action(page, 'Log out').click();
  await signedOut(page);
  await page.reload();
  await signedOut(page);
});
