import { test as scenarioTest } from '@playwright/test';
import { expect, type Page, type Locator } from '@playwright/test';
import { LITE_ACCOUNTS } from './fixtures/lite-accounts';

export { PASS, trains } from './fixtures/data';

import { PASS, trains } from './fixtures/data';

import { newPassenger, verifiedLogin, type BookingAccount, type Passenger } from './fixtures/data';

import { travelDate } from './fixtures/test';

import { button, link, navigationEntries, field, region, row, heading, dialog, tab as categoryTab, selectedTab, loginFields, selectChoice, expectChoice, picture } from './ui';

export * from './ui';
type Surface = Page | Locator;
const escapeText = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const exactText = (...labels: string[]) => new RegExp(`^\\s*(?:${labels.map(escapeText).join('|')})\\s*$`, 'i');
export const bookingLoginTitle = /^(?:.*\b12306\b.*)?Login$/;

function closestContent(scopes: Locator) {
    return scopes.filter({ visible: true, hasNot: scopes });
}
export async function text(page: Page, value: string, exact = true) {
    let message = page.getByText(value, { exact });
    if (exact) {
        // A status may contain the exact message as direct text plus an action
        // link. Do not require that link's label to be part of the message.
        const literal = value.includes("'")
            ? `concat(${value.split("'").map(part => `'${part}'`).join(', "\'", ')})`
            : `'${value}'`;
        const statusText = page.locator('[role=status], [role=alert], [aria-live=polite], [aria-live=assertive]')
            .locator(`xpath=self::*[text()[normalize-space(.)=${literal}]]`);
        message = message.or(statusText);
    }
    await expect(message).toBeVisible();
}
export function routeSummary(page: Page) {
    const names = /\bShanghai\s*\(上海\)\s*[-–—→>]?\s*Beijing\s*\(北京\)/;
    return page.getByText(names).filter({ visible: true });
}
export async function entry(page: Page) { await page.goto('/'); }
export async function home(page: Page) {
    const brand = /^(?:12306(?:\s+(?:logo|China Railway|home)\b.*)?|(?:中国铁路|China Railway)\s*12306\b.*)$/i;
    const image = picture(page, /\b12306\b|中国铁路|China Railway/i);
    const logo = link(page, brand).or(navigationEntries(page).filter({ has: image }));
    await logo.click();
    await text(page, 'Quick Guide');
}
export async function login(page: Page, user = verifiedLogin.username, password: string = PASS, success = true) {
    await link(page, 'Login').click();
    const form = loginFields(page);
    await form.account.fill(user);
    await form.password.fill(password);
    await form.submit.click();
    if (success)
        await expect(link(page, 'Sign Out')).toBeVisible();
}

export async function signInVerifiedAccount(page: Page) {
    await login(page, LITE_ACCOUNTS[scenarioTest.info().title], PASS);
    return { username: LITE_ACCOUNTS[scenarioTest.info().title], password: PASS, name: 'Verified Traveler', passport: 'P20260001', expiration: '2030-12-31', birth: '1993-02-18', gender: 'Male', email: verifiedLogin.email, mobile: verifiedLogin.mobile };
}

export function centerMenuEntry(menu: Surface, name: string) {
    const text = exactText(name);
    return link(menu, name).or(navigationEntries(menu).filter({ hasText: text }))
        .or(menu.locator('summary').filter({ hasText: text })).filter({ visible: true });
}

export function centerMenu(page: Page) {
    const name = 'Personal center menu';
    const sidebar = page.getByRole('complementary', { name, exact: true });
    const navigation = page.getByRole('navigation');
    return page.getByRole('navigation', { name, exact: true })
        .or(sidebar.getByRole('navigation'))
        .or(sidebar.filter({ hasNot: navigation }))
        .or(navigation.filter({ has: centerMenuEntry(page, 'Order center'), hasNot: link(page, 'Home') }))
        .filter({ visible: true });
}
export async function center(page: Page) { await home(page); await link(page, 'My 12306').click(); await expect(centerMenu(page)).toBeVisible(); }
export async function section(page: Page, parent: string, child: string) {
    await center(page);
    const menu = centerMenu(page);
    const destination = centerMenuEntry(menu, child);
    if (!await destination.isVisible()) await centerMenuEntry(menu, parent).click();
    await destination.click();
}
export async function orders(page: Page, tab: string) { await section(page, 'Order center', 'Ticket orders'); await categoryTab(page, tab).click(); await expect(selectedTab(page, tab)).toBeVisible(); }
export function stationOption(page: Page, name: string) {
    const bilingual = name.replace(' (', '(');
    return button(page, name).or(button(page, bilingual))
        .or(page.getByRole('option', { name, exact: true }))
        .or(page.getByRole('option', { name: bilingual, exact: true })).filter({ visible: true });
}

export async function chooseDepartureDate(page: Page, date: string) {
    const input = field(page, 'Date');
    await expect(input).toBeVisible();
    if (await input.getAttribute('type') === 'date') {
        await input.fill(date);
    } else {
        await input.click();
        const picker = dialog(page, /^Date picker$/i);
        const calendar = await picker.isVisible() ? picker : page;
        const local = new Date(`${date}T00:00:00Z`);
        const monthNames = (['long', 'short'] as const).map(month =>
            new Intl.DateTimeFormat('en-US', { month, year: 'numeric', timeZone: 'UTC' }).format(local));
        const title = page.getByText(exactText(...monthNames));
        const dayNumber = exactText(String(local.getUTCDate()));
        const day = navigationEntries(page).filter({ hasText: dayNumber });
        const byDate = dateChoice(page, date);
        const panels = calendar.locator('section, fieldset, table, [role=group], [role=grid]')
            .filter({ has: title }).filter({ has: byDate.or(day), visible: true });
        const month = panels.filter({ hasNot: panels });
        if (await month.isVisible()) {
            const identified = dateChoice(month, date);
            const numberedDay = navigationEntries(month).filter({ hasText: dayNumber });
            await (await identified.count() ? identified : numberedDay).click();
        } else {
            await dateChoice(calendar, date).click();
        }
    }
    await expect(input).toHaveValue(date);
}

export function dateChoice(surface: Surface, date: string) {
    const local = new Date(`${date}T00:00:00Z`);
    const long = new Intl.DateTimeFormat('en-US', {
        year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC',
    }).format(local);
    const short = new Intl.DateTimeFormat('en-US', {
        weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC',
    }).format(local);
    const names = exactText(date, long, short, `Today, ${date}`, `Tomorrow, ${date}`);
    const entries = navigationEntries(surface);
    return link(surface, names).or(entries.filter({ hasText: names }))
        .or(entries.and(surface.locator(`[data-date="${date}"]`)))
        .filter({ visible: true });
}

export async function search(page: Page, from = 'Shanghai', to = 'Beijing', date = travelDate(page), omit = '') {
    const places: Record<string, [
        string,
        string
    ]> = { Shanghai: ['shang', 'Shanghai (上海)'], Beijing: ['bei', 'Beijing (北京)'], Yancheng: ['yan', 'Yancheng (盐城)'], Lhasa: ['lhasa', 'Lhasa (拉萨)'] };
    for (const [label, value] of [['From', from], ['To', to]]) {
        const input = field(page, label);
        if (omit === label) {
            await input.fill('');
            continue;
        }
        await input.fill(places[value][0]);
        await stationOption(page, places[value][1]).click();
    }
    await chooseDepartureDate(page, date);
    await button(page, 'Search').click();
    if (!omit)
        await expect(field(page, 'Date')).toHaveValue(date);
}
export async function checkHeaders(s: Surface, names: string[]) {
    for (const name of names)
        await expect(s.getByRole('columnheader', { name, exact: true })).toBeVisible();
}
export async function trainIds(page: Page) {
    const trainNumber = page.getByText(/^[GCDKZT]\d+$/, { exact: true });
    const rows = await page.getByRole('row').filter({ has: trainNumber, visible: true }).all();
    const transferPlans = region(page, 'Transfer plans').or(page.getByRole('table', { name: 'Transfer plans', exact: true }))
        .filter({ has: page.getByRole('row'), visible: true });
    const transferSections = await transferPlans.filter({ hasNot: transferPlans }).elementHandles();
    const result: string[] = [];
    try {
        for (const row of rows) {
            if (transferSections.length && await row.evaluate((element, sections) =>
                sections.some(section => section.contains(element)), transferSections)) continue;
            const cells = await row.getByRole('cell').allTextContents();
            const ids = [...new Set(cells.flatMap(s => s.match(/\b[GCDKZT]\d+\b/g) ?? []))];
            if (ids.length !== 1)
                throw new Error('Train result needs one distinct train identity in its cells');
            result.push(ids[0]);
        }
        return result;
    } finally {
        await Promise.all(transferSections.map(section => section.dispose()));
    }
}
export async function expectTrainIds(page: Page, ids: string[]) { await expect.poll(async () => (await trainIds(page)).sort()).toEqual([...ids].sort()); }

export async function expectSecondClassFare(train: Locator, price: number) {
    const label = 'Second-class seat';
    const fare = new RegExp(`\\b${label}\\s*[:(]?\\s*(?:CNY|[¥￥])\\s*${price}(?:\\.0{1,2})?(?![\\d.])`, 'i');
    await expect(train).toContainText(fare, { useInnerText: true });
}
export async function passengerPage(page: Page) { await section(page, 'Information management', 'My Passengers'); }
export function passengerRow(page: Page, name: string) {
    const idHeader = page.getByRole('columnheader', { name: 'ID number', exact: true });
    return row(page.getByRole('table').filter({ has: idHeader }), name);
}

export async function expectMaskedPassenger(page: Page, passenger: Pick<Passenger, 'name' | 'passport'>) {
    const { name, passport } = passenger;
    const masked = passport.length <= 4
        ? '*'.repeat(passport.length)
        : passport.slice(0, 2) + '*'.repeat(passport.length - 4) + passport.slice(-2);
    const record = passengerRow(page, name);
    await expect(record).toHaveCount(1);
    await expect(record.getByRole('cell', { name: masked, exact: true })).toBeVisible();
    await expect(record).not.toContainText(passport, { useInnerText: true });
    return record;
}

const passengerAction = /^(?:[+＋]\s*)?Add new passengers$/i;
export function addPassengerEntry(page: Page) {
    const action = link(page, passengerAction).and(page.locator(':not(footer *, [role=contentinfo] *)'));
    const passengerList = page.getByRole('columnheader', { name: 'ID type', exact: true });
    const passengerSearch = field(page, 'Please enter passenger name', 'Passenger name');
    const nearby = page.locator(':not(html, body)').filter({ has: passengerList.or(passengerSearch) });
    const scopes = region(page, 'My Passengers').or(page.getByRole('main')).or(nearby).filter({ has: action });
    return action.and(closestContent(scopes).locator('*'));
}

export function passengerForm(page: Page) {
    const forms = dialog(page, 'Add new passengers').or(region(page, 'Add new passengers'))
        .or(region(page, 'Essential information')).filter({ visible: true, has: field(page, 'Passenger type') });
    return forms.filter({ hasNot: forms });
}

export async function addPassenger(page: Page, passenger: Passenger, success = true) {
    await addPassengerEntry(page).click();
    const form = passengerForm(page);
    await selectChoice(field(form, 'Nationality'), 'China');
    const values = {
        'Name': passenger.name, 'Passport number': passenger.passport, 'Passport expiration date': passenger.expiration,
        'Date of birth': passenger.birth, 'Email address': passenger.email, 'Mobile number': passenger.mobile,
    };
    for (const [label, value] of Object.entries(values))
        await field(form, label).fill(value);
    await form.getByRole('radio', { name: passenger.gender, exact: true }).check();
    await selectChoice(field(form, 'Passenger type'), 'Adult');
    await button(form, 'Confirm').click();
    if (success) {
        await text(page, 'Passenger added successfully.');
        if (await form.isVisible()) await link(form, /^(Cancel|Close)$/i).click();
        await expect(passengerRow(page, passenger.name)).toBeVisible();
    }
}

export async function manager(page: Page) {
    const account = await signInVerifiedAccount(page);
    await passengerPage(page);
    return account;
}

export type Journey = { train: string; date: string; passenger: Passenger; state: 'booking' | 'unpaid' | 'paid' | 'closed' };
export const confirmationDialog = (page: Page) => dialog(page, 'Please confirm the following information.');
export const bookingPassengers = (page: Page) => page.getByRole('table', { name: 'Booking passengers', exact: true })
    .or(page.getByRole('table').filter({ has: page.getByRole('columnheader', { name: 'Ticket class', exact: true }) }));
export const payAction = (surface: Surface) => link(surface, /^Pay(?:\s*\(\s*\d{1,2}:\d{2}\s*\))?$/);

export function paymentCountdown(page: Page) {
    const duration = /^\d{2}:\d{2}$/;
    const notice = page.getByText(/\bSeats are locked\b/i).filter({ visible: true });
    const countdown = region(page, 'Payment countdown');
    const candidates = countdown.filter({ hasText: duration })
        .or(countdown.getByText(duration)).or(notice.getByText(duration))
        .filter({ visible: true });
    // A plain wrapper and its value can both have text "19:59". Keep the
    // innermost value while leaving two independent timers ambiguous.
    const nestedValue = page.locator('*').filter({ hasText: duration }).filter({ visible: true });
    return candidates.filter({ hasNot: nestedValue });
}

export function orderRow(page: Page, journey: Journey) {
    return row(page, journey.train).filter({ has: page.getByText(journey.passenger.name, { exact: true }) });
}

export async function availableBookAction(trainRow: Locator) {
    await expect(trainRow).toHaveCount(1);
    const enabled = trainRow.locator(':not(:disabled, [aria-disabled="true"], [aria-disabled="true"] *)');
    // These flows accept any available seat class for the identified train.
    return link(trainRow, 'Book').and(enabled).first();
}

export async function booking(page: Page, user: BookingAccount, date = travelDate(page, 1), train: string = trains[0].number, existing?: Journey) {
    const journey: Journey = existing ?? { train, date, passenger: newPassenger(), state: 'booking' };
    if (!existing) {
        await login(page, LITE_ACCOUNTS[scenarioTest.info().title]);
        await passengerPage(page);
        await addPassenger(page, journey.passenger);
    }
    await home(page);
    await search(page, 'Shanghai', 'Beijing', journey.date);
    await (await availableBookAction(row(page, journey.train))).click();
    await expect(heading(page, /^Train Information:?$/i)).toBeVisible();
    return journey;
}

export async function selectPassenger(page: Page, passenger: Passenger) {
    const checkbox = page.getByRole('checkbox', { name: passenger.name, exact: true }).filter({ visible: true });
    const toggle = button(page, passenger.name).and(page.locator('[aria-pressed]'));
    await expect(checkbox.or(toggle)).toBeVisible();
    if (await checkbox.isVisible()) {
        await checkbox.check();
    } else {
        if (await toggle.getAttribute('aria-pressed') === 'false') await toggle.click();
        await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    }
    const selected = row(bookingPassengers(page), passenger.passport);
    await expect(selected).toContainText(passenger.name);
    return selected;
}

export async function confirmation(page: Page, user: BookingAccount, date?: string, train?: string, existing?: Journey) {
    const journey = await booking(page, user, date, train, existing);
    const selected = await selectPassenger(page, journey.passenger);
    await selectChoice(field(selected, 'Ticket class'), 'Business-class seat');
    await button(page, 'Place order').click();
    await expect(confirmationDialog(page)).toContainText(journey.passenger.name);
    await expect(confirmationDialog(page)).toContainText(journey.train);
    return journey;
}

export async function payment(page: Page, user: BookingAccount, date?: string, train?: string) {
    const journey = await confirmation(page, user, date, train);
    await submitOrder(page, journey);
    return journey;
}

export async function submitOrder(page: Page, journey: Journey) {
    await button(confirmationDialog(page), 'Confirm').click();
    journey.state = 'unpaid';
    const details = region(page, 'Order details');
    await expect(details).toContainText(journey.train);
    await expect(details).toContainText(journey.passenger.name);
}

export async function payOrder(page: Page, journey: Journey) {
    await payAction(page).click();
    journey.state = 'paid';
    await text(page, 'Payment successful.');
}

export async function orderSetup(page: Page, user: BookingAccount, date?: string, paid = false, train?: string) {
    const journey = await payment(page, user, date, train);
    if (paid) await payOrder(page, journey);
    return journey;
}
