
import { test, field, tab, visible, heading, openHome, openLogin, passwordField } from "./helpers";


test('REQ-1.2: Open password login', async ({ page }) => {
  await openHome(page);
  await openLogin(page);
  await heading(page, 'Log in');
  await visible(field(page, 'Account'));
  await visible(passwordField(page));
});
