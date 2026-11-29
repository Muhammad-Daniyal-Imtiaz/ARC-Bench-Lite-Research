// requirement: REQ-3.1
import { test } from '@playwright/test';
import { enter, login, createBook, createPage, collection } from './helpers';
import { generateBookData, generatePageData } from './fixtures/data';

test("REQ-3.1: Show personal dashboard regions", async ({ page }) => {
  await enter(page);
  await login(page, true);
  for (const name of ['My Recent Drafts', 'My Recently Viewed', 'My Most Viewed Favourites', 'Recently Updated Pages']) await collection(page, name).expectVisible();
  const book = await createBook(page, generateBookData({ prefix: 'Dashboard book' }));
  const pageData = generatePageData({ prefix: 'Dashboard page', bookName: book });
  await createPage(page, pageData);
  await enter(page);
  await page.reload();
  await collection(page, 'My Recently Viewed').item(book).expectVisible();
  await collection(page, 'Recently Updated Pages').item(pageData.title).expectVisible();
});
