import { test as base, expect, type Page, type Locator } from '@playwright/test';
import { LITE_ACCOUNTS } from './fixtures/lite-accounts';

import { action, checkbox, clockDuration, dateControl, dayAction, field, flightEntry, flights, preferredVisible, radio, record, records, region, setChecked, unitDuration } from './ui';

import { newMobile, travelerInput } from './fixtures/inputs';

import { ACCOUNTS, ORDERS } from './fixtures/data';

import { tripDate } from './fixtures/dates';

export { ACCOUNTS, ORDERS, tripDate };

export const test = base.extend({ timezoneId: 'Asia/Shanghai' });
export { action, action as button, checkbox, dateControl, dateText, dayAction, expectDateField, expectFieldValue, field, radio, record, records, recordCheckbox, region, setChecked, timer } from './ui';

export { newMobile, uniqueName, travelerInput } from './fixtures/inputs';

const button = action;
type Scope = Page | Locator;
type SeedAccount = keyof typeof ACCOUNTS;
const named = (name: string) => ({ name, exact: true });
export const dialog = (s: Scope, name: string) => s.getByRole('dialog', named(name))
  .or(s.getByRole('dialog').filter({ has: ('page' in s ? s.page() : s).getByRole('heading', named(name)) }));
export const tab = (s: Scope, name: string) => s.getByRole('tab', named(name)).or(action(s, name));
export const selectedTab = (s: Scope, name: string) => s.getByRole('tab', { ...named(name), selected: true })
  .or(action(s, name).and(s.locator('[aria-current="page"], [aria-current="true"], [aria-pressed="true"]')));
export const nav = (page: Page) => page.getByRole('navigation', named('Global navigation'))
  .or(page.getByRole('banner').getByRole('navigation'))
  .or(page.getByRole('banner').filter({ hasNot: page.getByRole('navigation') }));
export const navigationLogin = (page: Page) => action(nav(page), 'Log in')
  .or(action(nav(page), 'Log in and Register')).filter({ visible: true });
export const flightList = (page: Page) => region(page, 'Flight list').filter({ visible: true });
export const flightRows = (page: Page) => flights(flightList(page));
export const flight = (page: Page, number: string) => flightEntry(region(page, 'Flight list'), number);
export const visible = async (l: Locator) => { await expect(l).toBeVisible(); };
export const heading = async (page: Page, name: string) => visible(page.getByRole('heading', { name, exact: true }));
export const textVisible = async (s: Scope, text: string | RegExp) => {
  // Text may repeat within a record (for example route city and bus stop).
  // Presence is scoped to the semantic region and only visible copies count.
  const matches = s.getByText(text, { exact: true }).filter({ visible: true });
  await expect.poll(() => matches.count()).toBeGreaterThan(0);
  for (const match of await matches.all()) await expect(match).toBeVisible();
};
const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const unpaidOrderExpiry = /(?:Unpaid orders? (?:are|will be) (?:automatically )?cancell?ed when (?:the )?(?:timer|countdown) expires\b|(?:超时|逾期)(?:未支付|未付款)?[，,：:\s]*(?:订单)?(?:将|会)?(?:被)?自动取消)/i;
export const textToken = (value: string) => {
  const literal = escape(value).replaceAll("'", '\\x27').replaceAll('"', '\\x22');
  return new RegExp(`(?<![A-Za-z0-9.,])${literal}(?![A-Za-z0-9]|[.,]\\d)`);
};
export async function renderedTextVisible(scope: Locator, pattern: RegExp) {
  await expect(scope).toBeVisible();
  await expect.poll(() => scope.innerText()).toMatch(pattern);
}
export const alertText = async (s: Scope, text: string) => { await expect(s.getByText(text, { exact: true }).filter({ visible: true })).toBeVisible(); };
export const searchBox = (s: Scope) => s.getByRole('searchbox')
  .or(s.getByRole('search').getByRole('textbox'));
export const total = async (page: Page, n: number) => textVisible(region(page, 'Fee breakdown'), `Order total: ¥${n}`);
export async function openHome(page: Page) {
  tripDate(page, 0);
  await page.goto('/');
}
export async function expectHomeQuickSearch(page: Page) {
  await visible(field(page, 'Origin'));
  await visible(field(page, 'Destination'));
  await visible(action(page, 'Search flights'));
  await expect(flightList(page)).toHaveCount(0);
}
export async function openLogin(page: Page) {
  const exactLogin = action(nav(page), 'Log in').filter({ visible: true });
  const exactText = exactLogin.filter({ hasText: /^\s*Log in\s*$/ });
  await expect.poll(() => navigationLogin(page).count()).toBeGreaterThan(0);
  if (await exactText.count()) {
    await exactText.click();
  } else {
    await ((await exactLogin.count()) ? exactLogin : navigationLogin(page)).click();
  }
}
export const passwordField = (page: Page) => field(page, 'Password').filter({ visible: true });
export const loginSubmit = (page: Page) => action(page, 'Log in').and(
  page.locator('form *, [role="form"] *, :not(header *, nav *, [role="navigation"] *)'),
).filter({ visible: true });
export async function login(page: Page, account: string, password: string, openForm = true) {
  if (openForm) await openLogin(page);
  await field(page, 'Account').fill(account);
  await passwordField(page).fill(password);
  await setChecked(checkbox(page, 'Agree to terms'));
  await loginSubmit(page).click();
  await visible(action(nav(page), 'My account'));
}
async function loginOwner(page: Page, owner: SeedAccount) {
  const { username, password } = ACCOUNTS[owner];
  await login(page, username, password);
}
export async function signedOut(page: Page) {
  await visible(navigationLogin(page));
  await expect(action(page, 'My account')).toHaveCount(0);
}
export async function signInVerifiedAccount(page: Page) {
  const account = { ...ACCOUNTS.user, username: LITE_ACCOUNTS[base.info().title] };
  await login(page, account.username, account.password);
  return account;
}
export async function openCalendar(page: Page, label: string) {
  const control = dateControl(page, label);
  const opensDialog = await control.getAttribute('aria-haspopup') === 'dialog';
  await control.click();
  // When the control declares a dialog, exclude any matching day in the results' date strip.
  return opensDialog ? page.getByRole('dialog').filter({ visible: true }) : page;
}
export async function chooseDate(page: Page, label: string, date: string) {
  const calendar = await openCalendar(page, label);
  const day = dayAction(calendar, date);
  const month = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'long', year: 'numeric' });
  const expectedMonth = month.format(new Date(`${date}T00:00:00Z`));
  // A date can fall outside the current month's displayed grid near a boundary.
  const selectedMonth = calendar.getByText(/^(January|February|March|April|May|June|July|August|September|October|November|December) \d{4}$/, { exact: true }).filter({ visible: true });
  await expect.poll(async () => await day.count() + await selectedMonth.count()).toBeGreaterThan(0);
  if (!(await day.count()) && await selectedMonth.count() === 1) {
    const displayed = await selectedMonth.innerText();
    if (displayed !== expectedMonth) {
      const direction = new Date(`${displayed} 1`).getTime() < new Date(`${expectedMonth} 1`).getTime() ? 'Next month' : 'Previous month';
      await action(calendar, direction).click();
      await expect(selectedMonth).toHaveText(expectedMonth);
    }
  }
  await day.click();
}
export async function submitFlightSearch(page: Page, origin = 'Chengdu', destination = 'Guangzhou', date = tripDate(page, 2)) {
  await field(page, 'Origin').fill(origin);
  await field(page, 'Destination').fill(destination);
  await chooseDate(page, 'Departure date', date);
  await button(page, 'Search flights').click();
}
export async function searchFlights(page: Page, origin?: string, destination?: string, date?: string) {
  await submitFlightSearch(page, origin, destination, date);
  await visible(flightList(page));
}
export const modifySearch = (page: Page) => action(page, 'Modify search');
export async function expectEmptyFlights(page: Page) {
  await textVisible(flightList(page), 'No flights found');
  await expect(flightRows(page)).toHaveCount(0);
  await visible(modifySearch(page));
}
export function economyFare(scope: Scope) {
  return preferredVisible(region(scope, 'Economy fare'), region(scope, 'Economy'),
    region(scope, '经济舱').or(region(scope, 'Economy class')));
}
export async function expectBookingForm(page: Page) {
  await visible(field(region(page, 'Passenger details'), 'Full name'));
  await visible(field(page, 'Contact mobile'));
  await visible(button(page, 'Submit order'));
}
export async function expectSelectedPassenger(page: Page, name: string, selected = true) {
  const scope = region(page, 'Selected passengers');
  const row = record(scope, name);
  const text = scope.getByText(name, { exact: true });
  const decorated = scope.getByText(new RegExp(`^[●•✓✔]\\s*${escape(name)}$`));
  if (selected) await preferredVisible(row, text, decorated);
  else await expect(row.or(text).or(decorated).filter({ visible: true })).toHaveCount(0);
}
export async function openBooking(page: Page) {
  if (await navigationLogin(page).isVisible()) await signInVerifiedAccount(page);
  await searchFlights(page);
  await button(flight(page, 'JD5162'), 'Show fares').click();
  await button(await economyFare(flight(page, 'JD5162')), 'Book').click();
  await expectBookingForm(page);
}
export async function submitBooking(page: Page) {
  const traveler = travelerInput('Passenger');
  await field(region(page, 'Passenger details'), 'Full name').fill(traveler.name);
  await field(region(page, 'Passenger details'), 'ID number').fill(traveler.id);
  await field(page, 'Contact mobile').fill(newMobile());
  await setChecked(checkbox(page, 'Agree to booking terms'));
  await button(page, 'Submit order').click();
}
export async function openOrders(page: Page, owner?: SeedAccount) {
  if (owner) await loginOwner(page, owner);
  await accountDestination(page, 'Orders');
}
export async function bookUnpaidOrder(page: Page) {
  await signInVerifiedAccount(page);
  await openBooking(page);
  await submitBooking(page);
  await heading(page, 'Payment');
  const number = await orderNumber(page);
  await openHome(page);
  await openOrders(page);
  const orders = region(page, 'Order list');
  const row = orderRecord(orders, number);
  await textVisible(row, textToken('JD5162'));
  await button(row, 'View details').click();
  await textVisible(region(page, 'Payment status'), 'Pending payment');
  return number;
}
const orderNumberPrefix = /^(?:Order (?:number|no\.?)|订单号)\s*[:：]\s*/i;
const orderNumberLabel = new RegExp(`${orderNumberPrefix.source}\\S+$`, 'i');
const visibleOrderNumber = (scope: Scope) => scope.getByText(orderNumberLabel).or(scope.getByText(/^CTRIP[0-9A-Z-]*\d[0-9A-Z-]*$/i)).filter({ visible: true });
export const orderRecord = (scope: Scope, number: string) => {
  const page = 'page' in scope ? scope.page() : scope;
  const fullNumber = new RegExp(`(?<![A-Z0-9-])${escape(number)}(?![A-Z0-9-])`, 'i');
  return record(scope, number).or(records(scope).filter({
    has: page.getByText(fullNumber).filter({ visible: true }),
  }));
};

export async function orderNumber(scope: Scope) {
  const value = visibleOrderNumber(scope);
  await expect(value).toBeVisible();
  return (await value.innerText()).replace(orderNumberPrefix, '').trim();
}
export async function displayedOrderNumber(scope: Scope) {
  if (await visibleOrderNumber(scope).count()) return orderNumber(scope);
}
export async function accountDestination(page: Page, name: string) {
  await action(nav(page), 'My account').click();
  const globalEntry = action(nav(page), name).filter({ visible: true });
  const fallback = page.locator('html').filter({ hasNot: globalEntry }).locator(action(page, name));
  await globalEntry.or(fallback).click();
}
export async function openPersonal(page: Page, owner?: SeedAccount) {
  if (owner) await loginOwner(page, owner);
  await accountDestination(page, 'Personal center');
}
export async function openCommon(page: Page, owner: SeedAccount | undefined, name: string) {
  await openPersonal(page, owner);
  await button(page, 'Common information').click();
  await action(page, name).click();
}
export async function createTraveler(page: Page, traveler: ReturnType<typeof travelerInput>) {
  await button(page, 'Add traveler').click();
  const form = region(page, 'Add traveler');
  await field(form, 'Full name').fill(traveler.name);
  await field(form, 'ID number').fill(traveler.id);
  await button(form, 'Save traveler').click();
  await visible(record(region(page, 'Traveler list'), traveler.name));
}

export async function countdownSeconds(timer: Locator) {
  const text = (await timer.innerText()).trim().replace(/^Time remaining\s*:?\s*/i, '');
  const units = text.match(unitDuration);
  if (units) return Number(units[1] ?? 0) * 3600 + Number(units[2]) * 60 + Number(units[3]);
  const match = text.match(clockDuration);
  if (!match) throw new Error(`Time remaining must render a duration: ${text}`);
  return match[3] ? Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3])
    : Number(match[1]) * 60 + Number(match[2]);
}
