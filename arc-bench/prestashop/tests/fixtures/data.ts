import { randomBytes,randomInt } from 'node:crypto';

export type Customer = {
  firstName: string; lastName: string; email: string; password: string; birthdate: string;
};

export function addressInput(customer: Customer, prefix = 'Residence') {
  return {
    alias: prefix + ' ' + randomBytes(6).toString('hex'),
    'First name': customer.firstName,
    'Last name': customer.lastName,
    Address: randomInt(100, 900) + ' Harbor Road',
    'Postal code': '200000',
    City: 'Shanghai',
    Country: 'China',
    Phone: '138' + String(randomInt(10_000_000, 100_000_000)),
  };
}

export type Address = ReturnType<typeof addressInput>;

export function storefrontInput() {
  return {
    search: ['detail', 'Hummingbird detail', 't-shirt'][randomInt(3)],
    quantity: randomInt(4, 7),
    beyondStock: randomInt(51, 100),
  };
}

export const catalog = [
  ['Hummingbird detail t-shirt', 24, 'White'], ['Hummingbird cart t-shirt', 25, 'White'],
  ['Hummingbird checkout-step t-shirt', 26, 'White'], ['Hummingbird order-confirmation t-shirt', 27, 'White'],
  ['Hummingbird order-complete t-shirt', 28, 'White'],
] as const;

// Existing verified accounts for sign-in and independent checkout scenarios.
const verifiedAccounts = [
  'user',
  'checkout_user', 'checkout_new_address_user', 'checkout_invoice_user',
  'checkout_6_6_user', 'checkout_6_7_user',
] as const;

export type VerifiedAccount = typeof verifiedAccounts[number];

export function verifiedCustomer(account: VerifiedAccount): Customer {
  return {
    firstName: 'Store', lastName: 'User', birthdate: '1995-08-21',
    email: 'prestashop_' + account + '@example.com', password: 'ShopPass123!',
  };
}
