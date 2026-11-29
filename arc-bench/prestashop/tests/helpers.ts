import { expect,type Page,type Locator } from '@playwright/test';
import { addressInput,catalog,verifiedCustomer,type Address,type VerifiedAccount } from './fixtures/data';

export const DETAIL = 'Hummingbird detail t-shirt';
export const CART = 'Hummingbird cart t-shirt';
export const STEP = 'Hummingbird checkout-step t-shirt';
type Scope = Page | Locator;

const escape = (name: string) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function exactName(name: string, caseSensitive = false) {
  const count = name === 'Cart' && !caseSensitive ? '(?:\\s+(?:\\d+|\\(\\d+\\)))?' : '';
  return new RegExp('^' + escape(name) + count + '$', caseSensitive ? '' : 'i');
}

export function action(scope: Scope, name: string, caseSensitive = false): Locator {
  const pattern = exactName(name, caseSensitive);
  return scope.getByRole('button', { name: pattern }).or(scope.getByRole('link', { name: pattern }))
    .or(scope.getByRole('menuitem', { name: pattern })).or(scope.getByRole('tab', { name: pattern }))
    .or(scope.locator('a:not([href])[onclick]').filter({ hasText: pattern })).filter({ visible: true });
}

function visibleLeaves(candidates: Locator) {
  const visible = candidates.filter({ visible: true });
  return visible.filter({ hasNot: visible.and(candidates.page().locator('*')) });
}

export function field(scope: Scope, name: string) {
  return scope.getByLabel(name, { exact: true }).or(scope.getByPlaceholder(name, { exact: true }))
    .or(scope.getByRole('textbox', { name, exact: true })).or(scope.getByRole('searchbox', { name, exact: true }))
    .or(scope.getByRole('spinbutton', { name, exact: true })).and(scope.locator('input, textarea')).filter({ visible: true });
}

export function choice(scope: Scope, kind: 'checkbox' | 'radio', name: string) {
  const named = { name, exact: true };
  const native = scope.getByRole(kind, named).or(scope.getByLabel(name, { exact: true }).and(scope.locator(`input[type="${kind}"]`)));
  return (kind === 'checkbox' ? native.or(scope.getByRole('switch', named)) : native).filter({ visible: true });
}

export async function setChoice(control: Locator, checked = true) {
  await expect(control).toHaveCount(1);
  if (await control.isChecked() !== checked) await control.click();
  await expect(control).toBeChecked({ checked });
}

export function inputForm(page: Page, labels: string[], command: string) {
  const complete = (candidates: Locator) => labels.reduce((scope, label) => scope.filter({ has: field(page, label) }), candidates)
    .filter({ has: action(page, command) });
  const forms = complete(page.locator('form')).filter({ visible: true });
  const inline = complete(page.locator(':is(section, div, [role="dialog"]):not(form *)')
    .filter({ hasNot: page.locator('form, nav, header, footer').filter({ visible: true }) }));
  return forms.or(visibleLeaves(inline));
}

export function region(scope: Scope, name: string): Locator {
  if ('page' in scope) return region(scope.page(), name).and(scope.locator('*'));
  const named = { name, exact: true };
  const structural = scope.getByRole('region', named).or(scope.getByRole('group', named))
    .or(scope.getByRole('status', named)).or(scope.getByRole('dialog', named))
    .or(scope.getByRole('alertdialog', named)).or(scope.getByRole('navigation', named))
    .or(scope.getByRole('tabpanel', named)).or(scope.getByRole('form', named));
  const heading = scope.getByRole('heading', named).filter({ visible: true });
  let ordinary = scope.locator('section, article, aside, main, fieldset, form, dialog').filter({ has: heading });
  if (['Sale price', 'Regular price', 'Unit price', 'Subtotal', 'Items subtotal', 'Shipping', 'Shipping cost', 'Total', 'Discount'].includes(name)) {
    const label = scope.locator('dt, th').filter({ hasText: exactName(name, true) });
    ordinary = ordinary.or(label.locator('xpath=following-sibling::*[1][self::dd or self::td]'))
      .or(scope.locator('p, span, li').filter({ hasText: new RegExp('^' + escape(name) + '\\s*:?\\s*(?:USD\\s*|\\$)?\\s*\\d+(?:\\.\\d+)?(?:\\s*USD)?$') }));
    const caption = scope.getByText(new RegExp('^' + escape(name) + ':?$', 'i'))
      .and(scope.locator('span,label,p,dt,th')).filter({ visible: true });
    const amount = /^(?:USD\s*|\$)?\s*\d+(?:\.\d+)?(?:\s*USD)?$/;
    ordinary = ordinary.or(caption.locator('xpath=following-sibling::*[1]')
      .and(scope.getByText(amount, { exact: true })).filter({ visible: true }));
  }
  if (name === 'Product information') {
    const nestedProduct = scope.locator('article,section,[role="article"],[role="region"]')
      .filter({ has: scope.getByRole('heading', { name: knownName }) })
      .filter({ hasNot: scope.getByRole('heading', { level: 1, name: knownName }) });
    ordinary = ordinary.or(scope.locator('main,section,article,div')
      .filter({ has: scope.getByRole('heading', { level: 1, name: knownName }) })
      .filter({ has: field(scope, 'Quantity') }).filter({ has: action(scope, 'Add to cart') })
      .filter({ hasNot: scope.locator('header,nav,aside,footer') }).filter({ hasNot: nestedProduct }));
  }
  if (name === 'Filters') {
    ordinary = ordinary.or(scope.locator('aside, section, fieldset, form').filter({ has: choice(scope, 'checkbox', 'In stock') })
      .filter({ has: field(scope, 'Minimum price') }));
  }
  if (name === 'Account overview') {
    ordinary = ordinary.or(scope.locator('main, section').filter({ has: action(scope, 'Information') })
      .filter({ has: action(scope, 'Order history and details') }).filter({ has: action(scope, 'Addresses') }));
  }
  if (name === 'Product list') {
    ordinary = ordinary.or(scope.locator('section, main, ul, ol').filter({ has: productEntries(scope) }));
  }
  if (name === 'Search suggestions') {
    ordinary = ordinary.or(scope.getByRole('listbox').filter({ has: scope.getByText(DETAIL, { exact: true }) }));
  }
  if (name === 'Order reference') {
    const label = scope.locator('dt, th').filter({ hasText: /^Order reference$/i });
    ordinary = ordinary.or(label.locator('xpath=following-sibling::*[1][self::dd or self::td]'))
      .or(scope.getByText(/^Order reference\s*:\s*\S+$/i, { exact: true }));
  }
  return structural.filter({ visible: true }).or(visibleLeaves(ordinary)
    .filter({ hasNot: structural }).filter({ hasNot: scope.locator('xpath=ancestor::*').locator(structural).and(scope.locator('xpath=ancestor::*')) }));
}

export function nav(page: Page) {
  const named = page.getByRole('navigation', { name: /^(?:Global navigation|Main navigation)$/i }).filter({ visible: true });
  const logo = action(page, 'Logo').or(page.getByRole('link', { name: /^my\s*store$/i }));
  const ordinary = visibleLeaves(page.locator('nav,header,div,section,[role="banner"],[role="navigation"]')
    .filter({ has: logo }).filter({ has: action(page, 'Cart') })
    .filter({ hasNot: page.locator('main,article,aside,footer,dialog,[role="main"],[role="dialog"]') }));
  return named.or(page.locator('html').filter({ hasNot: named }).locator(ordinary));
}

function navigationSurfaces(page: Page) {
  const body = 'main, article, aside, footer, dialog, [role="main"], [role="complementary"], [role="contentinfo"], [role="dialog"]';
  const eligible = page.locator(`:not(:is(${body}), :is(${body}) *)`)
    .filter({ hasNot: page.locator(body) });
  const chrome = page.locator('header, nav, div, section, [role="banner"], [role="navigation"]').and(eligible);
  const shopLogo = action(page, 'Logo').or(page.getByRole('link', { name: /^my\s*store$/i })
    .and(page.locator('a[href="/"], a[href="./"]')));
  const ordinary = visibleLeaves(chrome
    .filter({ has: shopLogo }).filter({ has: field(page, 'Search').or(action(page, 'Menu')) })
    .filter({ has: action(page, 'Cart') }).filter({ hasNot: region(page, 'Account overview') }));
  const marked = page.getByRole('banner').or(page.getByRole('navigation', { name: 'Global navigation', exact: true }))
    .and(eligible).filter({ hasNot: region(page, 'Account overview') }).filter({ visible: true });
  const controls = ['Store User', 'Cart'];
  const withControls = (scope: Locator) => controls.reduce((result, name) =>
    result.filter({ has: action(page, name) }), scope);
  return { controls, utility: visibleLeaves(withControls(chrome)), known: withControls(marked.or(ordinary)),
    guestHeader: nav(page).or(ordinary).filter({ has: action(page, 'Sign in') }).filter({ visible: true }) };
}

export async function signedInNav(page: Page): Promise<Locator> {
  const { controls, utility, known, guestHeader } = navigationSurfaces(page);
  await expect(utility).toHaveCount(1);
  await expect(guestHeader).toHaveCount(0);
  // Count the controls across recognized header owners before using the inner utility group.
  for (const name of controls) await expect(action(known.or(utility), name)).toHaveCount(1);
  return utility;
}

export function record(scope: Scope, name: string, kind: 'product' | 'cart' | 'address' | 'wishlist' | 'order'): Locator {
  if ('page' in scope) return record(scope.page(), name, kind).and(scope.locator('*'));
  const named = { name, exact: true };
  const records = scope.locator('article, li, tr, [role="article"], [role="listitem"], [role="row"]')
    .filter({ has: scope.getByText(name, { exact: true }).filter({ visible: true }) });
  const semantic = kind === 'product' ? scope.getByRole('region', { name: 'Product ' + name, exact: true })
    : kind === 'order' || kind === 'cart' ? scope.getByRole('row', named)
      : kind === 'address' ? scope.getByRole('article', named) : scope.getByRole('listitem', named);
  const alternatives = kind === 'address' ? records.filter({ has: action(scope, 'Update').or(action(scope, 'Delete')) }) : records;
  if (kind === 'wishlist') {
    // Ordinary card layouts are valid too. Require the record's actions in the
    // same smallest container, so a neighbouring card cannot supply them.
    const containers = scope.locator('div, section, article, li, tr, [role="listitem"], [role="article"], [role="row"]');
    const controls = containers.filter({ has: action(scope, 'Edit') }).filter({ has: action(scope, 'Delete') })
      .or(containers.filter({ has: action(scope, 'Remove') }).filter({ has: action(scope, 'Add to cart') }));
    const foreignOpening = scope.getByRole('link').filter({ visible: true })
      .filter({ hasNotText: new RegExp('^(?:' + escape(name) + '|Edit|Delete|Remove|Add to cart)$', 'i') });
    const foreignProduct = scope.getByText(knownName).filter({ visible: true })
      .filter({ hasNotText: exactName(name, true) });
    const cards = visibleLeaves(controls.filter({ has: scope.getByText(name, { exact: true }).filter({ visible: true }) })
      .filter({ hasNot: foreignOpening }).filter({ hasNot: foreignProduct }));
    return visibleLeaves(semantic.or(alternatives).or(cards));
  }
  if (kind === 'product' || kind === 'cart') {
    const identity = scope.getByText(name, { exact: true }).filter({ visible: true });
    const foreign = scope.getByText(knownName).filter({ visible: true }).filter({ hasNotText: exactName(name, true) });
    let cards = scope.locator('div,section,article,li,tr,[role="listitem"],[role="row"]')
      .filter({ has: identity }).filter({ hasNot: foreign })
      .filter({ hasNot: scope.locator('header,nav,aside,footer') });
    if (kind === 'cart') cards = cards.filter({ has: field(scope, 'Quantity') }).filter({ has: action(scope, 'Delete') });
    else cards = cards.filter({ has: action(scope, name, true) })
      .filter({ has: scope.getByText(/(?:USD\s*|\$)\s*\d+(?:\.\d+)?/)
        .or(scope.getByRole('region', { name: 'Sale price', exact: true }))
        .or(scope.getByLabel('Sale price', { exact: true })).filter({ visible: true }) });
    if (kind === 'cart') return visibleLeaves(semantic.or(alternatives).or(cards));
    // Preserve a complete recognized record; an inner name/price fragment is only a fallback.
    const preferred = visibleLeaves(semantic.or(alternatives));
    const fallback = scope.locator('html').filter({ hasNot: preferred }).locator(visibleLeaves(cards));
    return preferred.or(fallback);
  }
  return visibleLeaves(semantic.or(alternatives));
}

export function card(page: Page, name: string) { return record(region(page, 'Product list'), name, 'product'); }
const pageChrome = 'nav, aside, footer, [role="banner"], [role="navigation"], [role="complementary"], [role="contentinfo"]';
function pageContent(page: Page) {
  return page.locator(`:not(:is(${pageChrome}), :is(${pageChrome}) *)`);
}

const shoppingCartTitle = { name: /^Shopping cart$/i };
export function cartHeading(page: Page) {
  return page.getByRole('heading', shoppingCartTitle).and(pageContent(page)).filter({ visible: true });
}
function cartSurface(page: Page, content: Locator) {
  const declared = page.getByRole('region', shoppingCartTitle).or(page.getByRole('main', shoppingCartTitle))
    .and(pageContent(page));
  const titled = visibleLeaves(page.locator('main, section, div, [role="main"]').and(pageContent(page))
    .filter({ has: cartHeading(page) }).filter({ has: content }));
  return declared.or(titled).filter({ visible: true });
}
export function cartRow(page: Page, name: string) {
  const candidates = record(page, name, 'cart').and(pageContent(page));
  const items = { name: 'Cart items', exact: true };
  const collection = page.getByRole('list', items).or(page.getByRole('table', items)).and(pageContent(page));
  return candidates.and(cartSurface(page, candidates).or(collection).locator('*'));
}
export function emptyCartMessage(page: Page) {
  const sentence = /(?:(?:your )?(?:shopping )?cart is (?:currently |still )?empty|(?:(?:there are|you have) )?no (?:more )?(?:items|products)(?: left)? in (?:your|the) (?:shopping )?cart)/.source;
  const wording = new RegExp('^' + sentence + '(?:[.!]\\s+' + sentence + ')?[.!]?$', 'i');
  const message = page.getByText(wording)
    .and(pageContent(page)).filter({ visible: true });
  return message.and(cartSurface(page, message).locator('*'));
}
export function orderConfirmationHeading(page: Page) {
  return page.getByRole('heading', { name: /^(?:Order confirmation|Your order is confirmed)$/i }).and(pageContent(page));
}
const insufficientStock = /(?:insufficient|not enough|exceeds).*stock|stock.*(?:insufficient|not enough)/i;
const availableStockLimit = /\bonly\s+(\d+)(?:\s+of\s+([^.!?\r\n]+?))?\s+(?:are\s+)?available in stock\b/i;
export function stockRejectionAlert(page: Page) {
  const wording = new RegExp(insufficientStock.source + '|' + availableStockLimit.source, 'i');
  return page.getByRole('alert').and(pageContent(page)).filter({ hasText: wording, visible: true });
}
export async function expectStockRejection(page: Page, requested: number, variant: string) {
  const alert = stockRejectionAlert(page);
  await expect(alert).toBeVisible();
  await expect.poll(async () => {
    const text = await alert.innerText();
    const limit = availableStockLimit.exec(text);
    if (limit) return Number(limit[1]) < requested && (!limit[2] || limit[2].trim() === variant);
    return insufficientStock.test(text);
  }, { message: 'Expected an insufficient-stock alert for the requested quantity' }).toBe(true);
}

export function success(page: Page) { return region(page, 'Product successfully added to your shopping cart'); }

export async function expectOrderReference(page: Page) {
  const reference = region(page, 'Order reference');
  await expect(reference).toBeVisible();
  await expect.poll(async () => (await reference.innerText()).replace(/^\s*Order reference\s*:?\s*/i, '').trim()).toMatch(/\S/);
}

export function selectField(scope: Scope, name: string) {
  return scope.getByRole('combobox', { name, exact: true })
    .or(scope.getByLabel(name, { exact: true }).and(scope.locator('select'))).filter({ visible: true });
}

export async function chooseOption(control: Locator, label: string) {
  await expect(control).toHaveCount(1);
  if (await control.evaluate(el => el instanceof HTMLSelectElement)) {
    await control.selectOption({ label });
    await expect(control.getByRole('option', { name: label, exact: true })).toHaveJSProperty('selected', true);
    return;
  }
  await control.click();
  const controlled = await control.getAttribute('aria-controls');
  const page = control.page();
  const list = controlled ? page.locator('[id=' + JSON.stringify(controlled) + ']') : page.getByRole('listbox').filter({ visible: true });
  await list.getByRole('option', { name: label, exact: true }).click();
  if (await control.evaluate(el => el instanceof HTMLInputElement)) await expect(control).toHaveValue(label);
  else await expect(control).toHaveText(label);
}
export async function home(page: Page) {
  await page.goto('/');
  await expect(nav(page)).toBeVisible();
}
export async function tabTo(page: Page, target: Locator) {
  await expect(target).toBeVisible();
  // Bounded keyboard traversal observes focus through the exposed UI, never DOM tab indices.
  // Resolve once, refreshing if keyboard interaction replaces the target node.
  let handle = await target.elementHandle();
  try {
    for (let i = 0; i < 150; i++) {
      await page.keyboard.press('Tab');
      if (!handle || !await handle.evaluate(el => el.isConnected)) {
        await handle?.dispose();
        handle = await target.elementHandle();
      }
      if (handle && await handle.evaluate(el => el === document.activeElement)) {
        await expect(target).toBeFocused();
        return;
      }
    }
    await expect(target).toBeFocused();
  } finally {
    await handle?.dispose();
  }
}
export async function men(page: Page) {
  await action(nav(page), 'Products').click();
  await expect(page.getByRole('heading', { name: 'Men', exact: true })).toBeVisible();
  await expect(card(page, DETAIL)).toBeVisible();
}
export async function openProduct(page: Page, name: string) {
  await men(page);
  await action(card(page, name), name, true).click();
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
}
export function monetaryValue(text: string): number {
  const numbers = text.match(/-?\d+(?:\.\d+)?/g);
  if (!numbers || numbers.length !== 1) throw new Error(`Expected one monetary amount, received ${JSON.stringify(text)}`);
  return Number(numbers[0]);
}
export async function expectMoney(scope: Locator, amount: number) {
  await expect(scope).toBeVisible();
  await expect.poll(async () => monetaryValue(await scope.innerText())).toBeCloseTo(amount, 2);
}

const knownName = new RegExp('^(?:' + catalog.map(([name]) => escape(name)).join('|') + ')$');

function productEntries(page: Page) {
  const records = page.locator('article, li, tr, [role="listitem"], [role="article"], [role="row"]');
  const opening = page.getByRole('link').or(page.getByRole('button')).or(page.locator('a[onclick]'));
  const title = page.getByText(knownName).filter({ visible: true });
  const productLink = page.getByRole('link', { name: knownName }).or(page.getByRole('button', { name: knownName }));
  const price = page.getByText(/(?:USD\s*|\$)\s*\d+(?:\.\d+)?/)
    .or(page.getByRole('region', { name: 'Sale price', exact: true })).or(page.getByLabel('Sale price', { exact: true }));
  const ordinary = page.locator('div,section,article,li,tr,[role="listitem"],[role="row"]')
    .filter({ has: productLink }).filter({ has: price }).filter({ hasNot: page.locator('header,nav,aside,footer') });
  return visibleLeaves(page.getByRole('region', { name: /^Product (?!list$)/ })
    .or(records.filter({ has: title })).or(records.filter({ has: opening }).filter({ has: page.getByRole('img') })).or(ordinary));
}
export async function addProduct(page: Page, name: string) {
  await openProduct(page, name);
  await action(page, 'Add to cart').click();
  await expect(success(page)).toBeVisible();
  await expect(success(page)).toContainText(name);
}
export async function cartSetup(page: Page, name: string) {
  await addProduct(page, name);
  await action(success(page), 'Proceed to checkout').click();
  await expect(cartRow(page, name)).toBeVisible();
}
export async function loginEmail(page: Page, email: string, password: string) {
  await action(nav(page), 'Sign in').click();
  const form = inputForm(page, ['Email', 'Password'], 'Sign in');
  await field(form, 'Email').fill(email);
  await field(form, 'Password').fill(password);
  await action(form, 'Sign in').click();
  await signedInNav(page);
}

export async function loginExisting(page: Page, account: VerifiedAccount) {
  const customer = verifiedCustomer(account);
  await loginEmail(page, customer.email, customer.password);
  return customer;
}
export async function fillAddress(page: Page, address: Address) {
  const { alias, Country, ...rest } = address;
  const values = { Alias: alias, ...rest };
  const form = inputForm(page, Object.keys(values), 'Save');
  for (const [name, value] of Object.entries(values)) {
    const input = field(form, name);
    await input.fill(value);
    await expect(input).toHaveValue(value);
  }
  await chooseOption(selectField(form, 'Country'), Country);
  return form;
}
export async function addressesStep(page: Page, alias?: string) {
  const addresses = region(page, 'Addresses');
  const addressChoice = alias ? choice(addresses, 'radio', alias) : undefined;
  const add = action(addresses, 'Add new address');
  if (!(await addressChoice?.isVisible()) && !(await add.isVisible())) {
    await action(region(page, 'Personal Information'), 'Continue').click();
  }
  await expect(addresses).toBeVisible();
}
export async function checkoutSetup(page: Page, product: string, account: VerifiedAccount) {
  const customer = await loginExisting(page, account);
  const address = addressInput(customer);
  await cartSetup(page, product);
  await action(page, 'Proceed to checkout').click();
  await addressesStep(page);
  const addresses = region(page, 'Addresses');
  await action(addresses, 'Add new address').click();
  const form = await fillAddress(page, address);
  await action(form, 'Save').click();
  await expect(choice(addresses, 'radio', address.alias)).toBeVisible();
  return address;
}
export async function shippingStep(page: Page, alias: string) {
  const addresses = region(page, 'Addresses');
  await setChoice(savedAddressChoice(addresses, alias));
  await action(addresses, 'Continue').click();
  await expect(region(page, 'Shipping Method')).toBeVisible();
}
export function savedAddressChoice(addresses: Locator, alias: string) {
  const page = addresses.page();
  const radio = page.getByRole('radio').filter({ visible: true });
  const label = page.getByText(alias, { exact: true }).filter({ visible: true });
  const rows = page.locator('label, li, article, tr, [role="listitem"], [role="row"]').and(addresses.locator('*'));
  const owner = visibleLeaves(rows.filter({ has: label }).filter({ has: radio }));
  return choice(addresses, 'radio', alias).or(radio.and(owner.locator('*')));
}
export async function paymentStep(page: Page, alias: string) {
  await shippingStep(page, alias);
  const shipping = region(page, 'Shipping Method');
  await setChoice(choice(shipping, 'radio', 'Delivery'));
  await action(shipping, 'Continue').click();
  await expect(region(page, 'Payment')).toBeVisible();
}
export async function placeOrder(page: Page) {
  const payment = region(page, 'Payment');
  await setChoice(choice(payment, 'radio', 'Bank wire'));
  await setChoice(choice(payment, 'checkbox', 'Terms and conditions'));
  await action(payment, 'Place order').click();
}
