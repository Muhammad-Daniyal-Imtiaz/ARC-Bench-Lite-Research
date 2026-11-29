import { expectDisplayedTag,test,expect,login,openQuestion,action,region,post,output,expectNumeric,numeric,expectBody,prepareReadingQuestion,noUsableAction,mainNav,utcDatePattern } from './helpers';
import { body } from './fixtures/data';
// requirement: REQ-3.2

test('REQ-3.2: Read a published question',async({page,browser},info)=>{
  const data=await prepareReadingQuestion(browser,info);
  await login(page,'stack_user');await openQuestion(page,data.title);
  await expectBody(post(page),body);
  for(const name of ['node.js','http','retry'])await expectDisplayedTag(post(page),name);
  await noUsableAction(post(page),'Edit');await noUsableAction(post(page),'Delete question');
  await expect(output(page,'Asked')).toContainText(utcDatePattern(data.asked.start,data.asked.end));
  await expect(output(page,'Modified')).toContainText(utcDatePattern(data.modified.start,data.modified.end));
  const views=await numeric(page,'View count');expect(views).toBeGreaterThanOrEqual(1);
  const answers=await numeric(page,'Answer count');
  const author=region(post(page),'Author');await expect(author).toContainText(data.author.displayName);
  await action(mainNav(page),'Questions').click();
  const summary=region(region(page,'Question feed'),`Question ${data.title}`);
  await expectNumeric(summary,'Answer count',answers);
  for(const name of ['node.js','http','retry'])await expectDisplayedTag(summary,name);
  await openQuestion(page,data.title);await page.reload();
  expect(await numeric(page,'View count')).toBeGreaterThanOrEqual(views);
});
