import { randomBytes, randomInt } from 'node:crypto';
export function uniqueName(prefix: string): string {
  return `${prefix} ${randomBytes(5).toString('hex')}`;
}

export function newMobile(): string {
  return `139${randomInt(100_000_000).toString().padStart(8, '0')}`;
}

export function travelerInput(prefix: string) {
  // Preserve the mainland ID checksum and the mask exercised by the original specs.
  const date = new Date(Date.UTC(1990, 0, 1 + randomInt(3650))).toISOString().slice(0, 10).replaceAll('-', '');
  const digits = `110101${date}${randomInt(1, 1000).toString().padStart(3, '0')}`;
  const weights = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
  const checksum = [...digits].reduce((sum, digit, index) => sum + Number(digit) * weights[index], 0);
  const id = digits + '10X98765432'[checksum % 11];
  return { name: uniqueName(prefix), id, maskedId: `${id.slice(0, 6)}********${id.slice(-4)}` };
}
