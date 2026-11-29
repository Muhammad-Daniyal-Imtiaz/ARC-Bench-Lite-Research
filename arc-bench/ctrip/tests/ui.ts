import { expect, type Locator, type Page } from '@playwright/test';
type Scope = Page | Locator;
const pageOf = (scope: Scope) => 'page' in scope ? scope.page() : scope;
const exact = (name: string | RegExp) => ({ name, exact: true });
const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const action = (scope: Scope, name: string | RegExp) => {
  const label = name === 'Add return' ? /^(?:\+\s*)?Add return$/ : name;
  const summaryText = typeof label === 'string' ? new RegExp(`^${escape(label)}$`) : label;
  return scope.getByRole('button', exact(label)).or(scope.getByRole('link', exact(label)))
    .or(scope.getByRole('menuitem', exact(label)))
    .or(scope.locator('details > summary').filter({ hasText: summaryText }));
};

// Resolve one visible candidate at a time so a fallback cannot shadow an exact match.
export async function preferredVisible(...candidates: Locator[]): Promise<Locator> {
  const visible = candidates.map(candidate => candidate.filter({ visible: true }));
  let match: Locator | undefined;
  await expect.poll(async () => {
    match = undefined;
    for (const candidate of visible) {
      if (await candidate.count()) {
        match = candidate;
        return true;
      }
    }
    return false;
  }, { message: `Expected a visible match for ${candidates.map(String).join(' or ')}` }).toBe(true);
  await expect(match!).toHaveCount(1);
  return match!;
}

export const field = (scope: Scope, name: string) =>
  scope.getByLabel(name, { exact: true }).and(scope.locator('input:not([type="radio"], [type="checkbox"], [type="hidden"], [type="button"], [type="submit"], [type="reset"]), textarea, select, [contenteditable], [role="combobox"]'))
    .or(scope.getByRole('textbox', exact(name))).or(scope.getByRole('combobox', exact(name)))
    .or(scope.getByRole('searchbox', exact(name)));

export const checkbox = (scope: Scope, name: string) => scope.getByRole('checkbox', exact(name));
export const radio = (scope: Scope, name: string) => {
  const bilingual = name === 'Round trip' ? /^(?:往返(?:\s+Round trip)?|Round trip)$/
    : name === 'One way' ? /^(?:单程(?:\s+One way)?|One way)$/
    : name === 'Multi-city' ? /^(?:Multi[ -]city|多程(?:\s*\([含可]?缺口程\))?(?:\s+Multi[ -]city)?)$/i : name;
  return scope.getByRole('radio', exact(bilingual));
};

export async function setChecked(control: Locator, checked = true) {
  await expect(control).toBeVisible();
  if (await control.evaluate(element => element.matches('input[type="checkbox"], input[type="radio"]'))) {
    await control.setChecked(checked);
  } else {
    const state = await control.getAttribute('aria-checked');
    if (state !== 'true' && state !== 'false' && state !== 'mixed') {
      throw new Error('The selection control does not expose a readable state');
    }
    if (state !== String(checked)) await control.click();
    await expect(control).toHaveAttribute('aria-checked', String(checked));
  }
  if (checked) await expect(control).toBeChecked();
  else await expect(control).not.toBeChecked();
}

export async function expectFieldValue(control: Locator, value: string | RegExp) {
  await expect(control).toBeVisible();
  if (await control.evaluate(element => element instanceof HTMLElement && element.isContentEditable)) {
    await expect(control).toHaveText(value);
  } else {
    await expect(control).toHaveValue(value);
  }
}

const titledContainer = 'section, article, fieldset, form, dialog, [role="dialog"], [role="tabpanel"], details';
export const region = (scope: Scope, name: string) => {
  const page = pageOf(scope);
  const title = page.getByRole('heading', exact(name))
    .or(page.locator('legend').and(page.getByText(name, { exact: true })));
  return scope.getByRole('region', exact(name)).or(scope.getByRole('group', exact(name)))
    .or(scope.getByRole('form', exact(name))).or(scope.getByRole('dialog', exact(name)))
    .or(scope.getByRole('list', exact(name)))
    .or(scope.getByRole('table', exact(name)))
    .or(scope.locator(`div[aria-label=${JSON.stringify(name)}]`))
    .or(scope.locator(titledContainer).filter({
      has: title,
      hasNot: page.locator(titledContainer).filter({ has: title }),
    }));
};

const recordSelector = 'tr:has(td), [role="row"]:has([role="cell"], [role="gridcell"]), li, [role="listitem"], article, [role="article"]';
const emptyLabel = /^(?:No (?:flights|travelers|contacts|addresses|invoice titles) found|No (?:orders|vouchers) available|No orders)$/;

export function records(scope: Scope) {
  const named = scope.getByRole('listitem', { name: /^Record / })
    .or(scope.getByRole('row', { name: /^Record / })).or(scope.getByRole('group', { name: /^Record / }));
  // Plain rows, list items and cards also count. Ignore groups that only wrap multiple records.
  const plain = scope.locator(recordSelector).filter({ hasNot: pageOf(scope).locator(recordSelector) })
    .filter({ hasNotText: emptyLabel });
  return named.or(plain).filter({ visible: true });
}

export function record(scope: Scope, name: string) {
  const legacy = scope.getByRole('listitem', exact(`Record ${name}`))
    .or(scope.getByRole('row', exact(`Record ${name}`))).or(scope.getByRole('group', exact(`Record ${name}`)));
  const page = pageOf(scope);
  const identity = page.getByText(name, { exact: true })
    .or(page.getByRole('checkbox', exact(name)))
    .or(page.getByText(`Record ${name}`, { exact: true }));
  const rows = records(scope);
  return legacy.or(rows.and(identity)).or(rows.filter({ has: identity.filter({ visible: true }) }))
    .or(scope.getByRole('group', exact(name))).filter({ visible: true });
}

const flightNumber = /^[A-Z0-9]{2}\d{3,4}$/;
export function flights(scope: Scope) {
  return scope.getByRole('listitem', { name: /^Flight [A-Z0-9]{2}\d{3,4}$/ })
    .or(records(scope).filter({
      has: pageOf(scope).getByText(flightNumber).or(action(pageOf(scope), 'Show fares')),
    })).filter({ visible: true });
}

export const flightEntry = (scope: Scope, number: string) =>
  scope.getByRole('listitem', exact(`Flight ${number}`))
    .or(flights(scope).filter({ has: pageOf(scope).getByText(number, { exact: true }) })).filter({ visible: true });

export const recordCheckbox = (scope: Scope, name: string) =>
  scope.getByRole('checkbox', exact(name)).or(record(scope, name).getByRole('checkbox', exact('Select')))
    .or(record(scope, name).getByRole('checkbox', { name: new RegExp(`^(?:Select|选择)\\s+${escape(name)}$`, 'i') }))
    .or(record(scope, name).getByRole('checkbox', exact('')));

const dateDisplay = (date: string) => {
  const instant = new Date(`${date}T00:00:00Z`);
  const longDate = new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric',
  }).format(instant);
  return `(?:${escape(date)}|${escape(longDate)})`;
};

const shortDate = (date: string) => new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric',
}).format(new Date(`${date}T00:00:00Z`));

export const dateText = (date: string) => `(?:${dateDisplay(date)}|${escape(shortDate(date))})`;

export async function expectDateField(control: Locator, date: string) {
  await expect(control).toBeVisible();
  if (await control.evaluate(element => element.matches('input, textarea, select'))) {
    await expectFieldValue(control, new RegExp(`^${dateText(date)}$`));
  } else {
    const label = await control.getAttribute('aria-label');
    const prefix = label ? `(?:${escape(label)}\\s*:?\\s*)?` : '';
    await expect(control).toHaveText(new RegExp(`^${prefix}${dateText(date)}$`));
  }
}

export const dateControl = (scope: Scope, name: string) => field(scope, name).or(action(scope, name)).filter({ visible: true });

export function dayAction(scope: Scope, date: string) {
  // Keep the full date anchored. A weekday, fare, or calendar annotation may follow it.
  const label = new RegExp(`^${dateDisplay(date)}(?=$|[\\s,])`);
  return scope.getByRole('button', { name: label }).or(scope.getByRole('gridcell', { name: label })).filter({ visible: true });
}

export const clockDuration = /^(\d{1,3}):([0-5]\d)(?::([0-5]\d))?$/;
export const unitDuration = /^(?:(\d+)\s*(?:h|hours?)\s+)?(\d+)\s*(?:min|minutes?)\s+([0-5]?\d)\s*(?:sec|seconds?)$/i;
const durationText = `(?:${clockDuration.source.slice(1, -1)}|${unitDuration.source.slice(1, -1)})`;
export const timer = (scope: Scope) => {
  const label = 'Time remaining';
  const separateText = scope.getByText(label, { exact: true }).locator('..').filter({
    has: pageOf(scope).getByText(new RegExp(`^${durationText}$`, 'i')).filter({ visible: true }),
  });
  return scope.getByRole('timer', exact(label))
    .or(scope.getByLabel(label, { exact: true }))
    .or(scope.getByText(new RegExp(`^${label}\\s*:?\\s*${durationText}$`, 'i')))
    .or(separateText)
    .or(region(scope, label));
};
