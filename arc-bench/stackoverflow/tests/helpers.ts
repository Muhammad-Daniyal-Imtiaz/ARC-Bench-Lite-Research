import { choiceLabels,selectChoice } from './controls';
import { createHash,randomBytes } from 'node:crypto';
import { expect,test as base,type Page,type Locator,type Browser,type TestInfo } from '@playwright/test';
import { accountRoles,body,answerBody,identityFor,retryTitle } from './fixtures/data';
import { region,action,field,metric,navigation,owned,loginForm,signupForm,readInteger,searchField,directReadableTextCount,bodyContent,pageBanner,expectDisplayedTag } from './ui';
export { selectChoice, expectChoice } from './controls';
export { expect };
export { pageBanner, expectDisplayedTag, region, action, field, collection, loginForm, signupForm, displayTag, expectBrand, content, searchField, acceptedAnswer, minimumPasswordMessage } from './ui';
type Identity = {email: string; password: string; displayName: string};
type ActorState = {nonce: string; identities: Map<Account,Identity>; prepared: Map<Account,Promise<Identity>>};
const states = new WeakMap<TestInfo,ActorState>();
function state() {
  const info=base.info();
  let value=states.get(info);
  if (!value) { value={nonce:randomBytes(10).toString('hex'),identities:new Map(),prepared:new Map()};states.set(info,value); }
  return value;
}
export function actor(role: Account): Identity {
  const value=state();
  if (!value.identities.has(role)) value.identities.set(role,
    identityFor(role,value.nonce));
  return value.identities.get(role)!;
}
export const actorName = (role: Account) => actor(role).displayName;

export const test = base.extend<{_actorScope:void}>({
  _actorScope:[async({},use,info)=>{try{await use();}finally{states.delete(info);}}, {auto:true}],
});
export type Account = typeof accountRoles[number];
export const mainNav = (page: Page) => navigation(page,'Main navigation',['Home','Questions']);
export const post = (page: Page) => owned(region(page, 'Question post').or(
  page.locator(':is(article,section):has(> h1):has(> p)').filter({hasNot:field(page,'Title')})
).or(
  page.locator('article:not([aria-label="Question post"] *,article article)')
    .filter({has:page.getByRole('heading',{level:1})})
    .filter({has:page.locator('p:not([aria-label="Comments"] *,[aria-label="Author"] *,[aria-label="Answers"] *,article article *)')})
    .filter({hasNot:field(page,'Title')})
));
export const answer = (page: Page, author = actorName('helpful_user')) => {
  const answers=region(page,'Answers');
  const identity=JSON.stringify(author);
  return owned(region(answers,`Answer by ${author}`).or(answers.locator(`article:has(> header:text-is(${identity})):has(> p),article:has(> header :text-is(${identity})):has(> p)`)));
};
export const output = metric;
export async function readField(control: Locator) {
  return control.evaluate(element=>{
    if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement) return element.value;
    if (element instanceof HTMLElement && element.isContentEditable) return element.textContent === '' ? '' : element.innerText;
    throw new Error('Field has no readable editable value');
  });
}
export async function expectField(control: Locator, value: string) {
  await expect(control).toHaveCount(1);
  await expect.poll(()=>readField(control)).toBe(value);
}
export async function entry(page: Page) { await page.goto('/'); }
export async function expectAnonymous(page: Page) {
  await entry(page);
  await expect(action(pageBanner(page),'Log in')).toBeVisible();
  await expect(action(pageBanner(page),'Sign up')).toBeVisible();
}
export async function openLogin(page: Page) {
  await entry(page);
  await action(pageBanner(page), 'Log in').click();
  return loginForm(page);
}
export async function registerIdentity(page: Page, identity: Identity) {
  await entry(page);
  await action(pageBanner(page),'Sign up').click();
  const form=await signupForm(page);
  await field(form,'Email').fill(identity.email);
  await field(form,'Password').fill(identity.password);
  await action(form,'Create account').click();
  await expect(action(pageBanner(page),identity.email)).toBeVisible();
}
export async function prepareActor(page: Page, role: Account) {
  const value=state(),identity=actor(role);
  if (!value.prepared.has(role)) {
    // Registration adds real UI operations. Budget them once
    // per identity; action/assertion timeouts and retries remain unchanged.
    base.info().setTimeout(base.info().timeout+30_000);
    value.prepared.set(role,(async()=>{
      const browser=page.context().browser();
      if (!browser) throw new Error('Identity preparation needs an isolated browser context');
      const context=await browser.newContext({baseURL:base.info().project.use.baseURL,timezoneId:'UTC'});
      let failure:unknown;
      try {await registerIdentity(await context.newPage(),identity);return identity;}
      catch(error){failure=error;throw error;}
      finally {try{await context.close();}catch(error){if(failure)throw new AggregateError([failure,error],'Identity preparation and context cleanup failed');throw error;}}
    })());
  }
  return value.prepared.get(role)!;
}
export async function login(page: Page, account: Account) {
  const identity=await prepareActor(page,account);
  await loginIdentity(page,identity);
}
export async function loginIdentity(page: Page, identity: Identity) {
  const form = await openLogin(page);
  await field(form, 'Email').fill(identity.email);
  await field(form, 'Password').fill(identity.password);
  await action(form, 'Sign in').click();
  await expect(region(page, 'Question feed')).toBeVisible();
  await expect(action(pageBanner(page),identity.displayName)).toBeVisible();
}
export async function publicDiscovery(page:Page) {
  const current=await region(page,'Question feed').count()===1||await region(page,'Search results').count()===1;
  if(current&&await post(page).count()===0&&await region(page,'Public profile').count()===0&&await field(page,'Title').count()===0)return;
  const banner=pageBanner(page),brand=banner.getByRole('link',{name:/^(?:[▤≡]\s*)?Stack\s*Overflow$/i}).or(banner.getByRole('button',{name:/^(?:[▤≡]\s*)?Stack\s*Overflow$/i}));
  if(await brand.count()){await expect(brand).toHaveCount(1);await brand.click()}
  else{const home=action(mainNav(page),'Home');await expect(home).toHaveCount(1);await home.click()}
  await expect(region(page,'Question feed')).toHaveCount(1);await expect(region(page,'Question feed')).toBeVisible();
}
export async function openQuestion(page: Page, title: string) {
  await publicDiscovery(page);
  // Public Search is used rather than assuming the question is on page one.
  await searchField(page).fill(title);
  await searchField(page).press('Enter');
  await action(region(page, 'Search results'), title).click();
  await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
  await expect(post(page)).toBeVisible();
}
export function suffix(info: TestInfo) {
  const slug = createHash('sha256').update(info.title).digest('hex').slice(0, 10);
  return `${state().nonce}-${info.parallelIndex}-${slug}`;
}
export function titleFor(info: TestInfo, stem: string) { return `${stem} ${suffix(info)}`; }
export async function composeQuestion(page: Page, title: string, text = body, tags = 'node.js,http,retry') {
  await action(region(page, 'Question feed'), 'Ask Question').click();
  await field(page, 'Title').fill(title);
  await field(page, 'Body').fill(text);
  await field(page, 'Tags').fill(tags);
  await action(page, 'Post Your Question').click();
  await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
  await assertQuestion(page, title, text, tags);
}
export async function assertQuestion(page: Page, title: string, text: string, tags: string) {
  await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
  await expectBody(post(page),text);
  for (const tag of tags.split(',').map(value => value.trim()).filter(Boolean)) await expectDisplayedTag(post(page),tag);
}
export async function expectBody(scope: Locator, text: string, includeRecordRoot=false) {
  await expect(scope).toBeVisible();
  const exact=bodyContent(scope,text);
  if(await exact.count())await expect(exact).toBeVisible();
  else await expect.poll(()=>directReadableTextCount(scope,text,includeRecordRoot)).toBe(1);
}
export async function publishAnswer(page: Page, text = answerBody) {
  const before = await numeric(page, 'Answer count');
  await field(page, 'Your Answer').fill(text);
  await action(page, 'Post Your Answer').click();
  await expect(region(page, 'Answers').getByText(text, { exact: true })).toBeVisible();
  await expectNumeric(page, 'Answer count', before + 1);
}
export async function asUser(browser: Browser, account: Account, use: (page: Page) => Promise<void>) {
  const context = await browser.newContext({ baseURL: base.info().project.use.baseURL, timezoneId: 'UTC' });
  let failure:unknown;
  try {
    const page = await context.newPage();
    await login(page, account);
    await use(page);
  } catch(error) {failure=error;throw error;}
  finally {try{await context.close();}catch(error){if(failure)throw new AggregateError([failure,error],'Business operation and context cleanup failed');throw error;}}
}
export async function createQuestion(browser: Browser, info: TestInfo, owner: Account, stem: string, tags='node.js,http,retry') {
  const title = titleFor(info, stem);
  return createPublicQuestion(browser,owner,title,tags);
}
export async function createSearchControl(browser:Browser,owner:Account) {
  // Independent identity: a title derived from the target's nonce or old
  // title may itself legitimately match that target query.
  return createPublicQuestion(browser,owner,'Independently published search control '+randomBytes(16).toString('hex'));
}
async function createPublicQuestion(browser:Browser,owner:Account,title:string,tags='node.js,http,retry') {
  await asUser(browser, owner, async page => {
    await composeQuestion(page, title,body,tags);
    await verifySavedQuestion(page,title,body,tags);

  });
  return title;
}
export async function verifySavedQuestion(page: Page, title: string, text: string, tags: string) {
  // Wait for the saved public state before reloading; an asynchronous save must
  // not be aborted by navigation while the editor route is still active.
  await assertQuestion(page,title,text,tags);
  await page.reload();
  await assertQuestion(page,title,text,tags);
}
export async function createAnswer(browser: Browser, title: string, author: Account = 'helpful_user', text = answerBody) {
  await asUser(browser, author, async page => {
    await openQuestion(page, title); await publishAnswer(page, text);
    const count=await numeric(page,'Answer count');
    await page.reload();
    await expectBody(answer(page,actorName(author)),text);
    await expectNumeric(page,'Answer count',count);

  });
}
export async function expectQuestionAbsent(page: Page, title: string,controlTitle:string) {
  if(!controlTitle||controlTitle===title)throw new Error('Negative search requires a different, known published control');
  if(!title.trim()||controlTitle.toLowerCase().includes(title.trim().toLowerCase()))throw new Error('Negative search requires a control excluded by the target query');
  if(await post(page).count()||await region(page,'Public profile').count()||await field(page,'Title').count())await publicDiscovery(page);
  const search=searchField(page),results=region(page,'Search results').filter({visible:true});
  const empty=/^(?:No (?:matching )?(?:questions|results)(?: (?:found|match(?:ed)?(?: your search)?))?(?: for .+)?|Your search returned no results|0 (?:matching )?(?:questions|results))[.!]?$/i;
  const emptyText=page.getByText(empty).and(page.locator('*:not(aside *,nav *,form *,[aria-hidden="true"],[aria-hidden="true"] *,[aria-label^="Question "]:not([aria-label="Question feed"]) *,[aria-label^="Answer by "] *,[aria-label^="Comment "] *,[aria-label="Public profile"] *,[contenteditable]:not([contenteditable="false"]) *)')).filter({visible:true});
  const submit=async(query:string)=>{await search.fill(query);await search.press('Enter')};
  const control=async()=>{await submit(controlTitle);await expect(results).toHaveCount(1);await expect(action(results,controlTitle)).toHaveCount(1);await expect(action(results,controlTitle)).toBeVisible()};
  const outcome=async()=>{
    const groups=await results.count();if(groups>1)return {valid:false,empty:false};
    if(groups===0){const notices=await emptyText.allInnerTexts();const empty=notices.length===1&&await action(page,controlTitle).filter({visible:true}).count()===0;return {valid:empty,empty}}
    const notices=await emptyText.and(results.locator('*')).count();if(notices>1)return {valid:false,empty:false};
    const entries=results.getByRole('link').or(results.getByRole('button')).and(results.locator(':scope *:not(:scope nav *,:scope form *,:scope [role="toolbar"] *)'));
    const count=await entries.count(),text=(await results.innerText()).replace(/^\s*Search results\s*/i,'').trim();
    const noMatches=count===0&&(notices===1||text==='');
    return {valid:noMatches||count>0&&notices===0,empty:noMatches};
  };
  // Demonstrate a responsive search before accepting absence. An inert empty
  // page and an unchanged positive result must not pass a negative assertion.
  await control();await submit('search-probe-'+randomBytes(12).toString('hex'));
  await expect.poll(async()=>{const state=await outcome();return state.valid&&state.empty&&await action(results,controlTitle).count()===0},{message:'Search must visibly respond to a nonmatching query'}).toBe(true);
  await control();await submit(title);
  await expect.poll(async()=>{const state=await outcome();return state.valid&&await action(results,title).count()===0&&await action(results,controlTitle).count()===0},{message:'The target query must replace the unrelated positive control and exclude the rejected title'}).toBe(true);
}
export async function numeric(scope: Page | Locator, name: string) {
  return readInteger(scope,name);
}
export async function expectNumeric(scope: Page | Locator, name: string, value: number) {
  await expect.poll(()=>numeric(scope,name)).toBe(value);
}
export async function expectSavedModification(scope:Locator,period:{start:number;end:number}) {
  await expect(scope,'One current question must own its modification metadata').toHaveCount(1);
  const signals=metric(scope,'Modified').and(scope.locator(':scope *:not(:scope aside *,:scope nav *,:scope form *,:scope [aria-label="Answers"] *,:scope [aria-label^="Answer by "] *,:scope [aria-label="Comments"] *,:scope [aria-label="Author"] *)'));
  const interval=(raw:string):[number,number]|null=>{
    const text=raw.trim().replace(/^(?:Modified|Edited)\s*:?\s*/i,'');
    let date=text;
    const human=text.match(/^(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?) (\d{1,2}),? (\d{4})$/i);
    if(human){const month=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'].indexOf(human[1].slice(0,3).toLowerCase())+1;date=`${human[3]}-${String(month).padStart(2,'0')}-${human[2].padStart(2,'0')}`}
    if(/^\d{4}-\d{2}-\d{2}$/.test(date)){const start=Date.parse(date+'T00:00:00Z');if(!Number.isFinite(start)||new Date(start).toISOString().slice(0,10)!==date)return null;return [start,start+86400000-1]}
    const stamp=text.match(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::(\d{2})(?:\.(\d{1,3}))?)?(?:Z|[+-]\d{2}:\d{2})$/i);
    if(!stamp)return null;const start=Date.parse(text);if(!Number.isFinite(start))return null;
    const precision=stamp[2]?10**(3-stamp[2].length):stamp[1]?1000:60000;
    return [start,start+precision-1];
  };
  await expect.poll(async()=>{
    const values=await signals.evaluateAll(elements=>elements.filter(element=>!elements.some(other=>other!==element&&element.contains(other))).map(element=>(element as HTMLElement).innerText));
    if(!values.length)return false;
    let start=period.start,end=period.end;
    for(const value of values){const range=interval(value);if(!range)return false;start=Math.max(start,range[0]);end=Math.min(end,range[1])}
    return start<=end;
  },{message:'Current question modification metadata must agree with this saved revision'}).toBe(true);
}

export async function noUsableAction(scope: Page | Locator, name: string) {
  if ('locator' in scope && !('goto' in scope)) await expect(scope as Locator).toBeVisible();
  const legacy=/^(Edit|Delete) (question|answer|comment)$/.exec(name)?.[1];
  const controls = (legacy?action(scope,name).or(action(scope,legacy)):action(scope,name)).filter({ visible: true });
  // A hidden action or a visibly disabled action is unavailable to the user.
  for (const control of await controls.all()) await expect(control).toBeDisabled();
}
export async function openRevisionHistory(owner:Locator,expectedText?:string) {
 const page=owner.page();await expect(owner).toHaveCount(1);
 const before=await region(page,'Revision history').filter({visible:true}).allInnerTexts();
 await action(owner,'Timeline').click();
 let chosen:Locator|undefined;
 await expect.poll(async()=>{
  if(await owner.count()!==1)return false;
  const local=region(owner,'Revision history').filter({visible:true}),count=await local.count();
  if(count>1)return false;
  if(count===1){if(expectedText&&!(await local.innerText()).includes(expectedText))return false;chosen=local;return true}
  // A parallel history without an owner caption is safe only for a single
  // current answer in this question and a fresh, expected revision result.
  if(!expectedText)return false;
  const question=post(page);if(await question.count()!==1||await owner.and(question.locator('*')).count()!==1)return false;
  const layout=question.locator('xpath=parent::*');if(await region(layout,'Question post').count()!==1)return false;
  const answers=region(layout,'Answers');if(await answers.count()!==1)return false;
  const records=answers.locator('[aria-label^="Answer by "],article:has(> header):has(> p)')
    .and(answers.locator(':scope *:not(:scope [aria-label="Comments"] *,:scope [aria-label="Revision history"] *,:scope aside *,:scope nav *)'));
  if(await records.count()!==1||await records.and(owner).count()!==1)return false;
  const parallel=region(layout,'Revision history').and(layout.locator(':scope *:not(:scope aside *,:scope nav *,:scope form *,:scope [aria-label="Preview"] *)')).filter({visible:true});
  if(await parallel.count()!==1)return false;
  const text=await parallel.innerText(),normalized=text.replace(/\s+/g,' ').trim();if(!text.includes(expectedText)||before.some(old=>old.replace(/\s+/g,' ').trim()===normalized))return false;
  chosen=parallel;return true;
 },{message:'Revision history must belong to the triggered answer and show the expected saved revision'}).toBe(true);
 await expect(chosen!).toHaveCount(1);await expect(chosen!).toBeVisible();return chosen!;
}

export async function expectBodyAbsent(scope:Locator,text:string) {
 await expect(scope).toHaveCount(1);await expect(scope).toBeVisible();
 await expect(bodyContent(scope,text)).toHaveCount(0);
 await expect.poll(()=>directReadableTextCount(scope,text)).toBe(0);
}

/** Reading setup uses only registration, question creation and editing. */
export async function prepareReadingQuestion(browser: Browser, info: TestInfo) {
  const title=titleFor(info,retryTitle), author=actor('question_creator');
  const asked={start:0,end:0},modified={start:0,end:0};
  await asUser(browser,'question_creator',async owner=>{
    asked.start=Date.now();await composeQuestion(owner,title);asked.end=Date.now();
    await verifySavedQuestion(owner,title,body,'node.js,http,retry');
    await action(post(owner),'Edit').click();
    await field(owner,'Edit Summary').fill('Clarified retry safety.');
    modified.start=Date.now();await action(owner,'Save edits').click();
    await expectBody(post(owner),body);modified.end=Date.now();
  });
  return {title,author,asked,modified};
}

export function utcDatePattern(start:number,end:number){
  if(!Number.isFinite(start)||!Number.isFinite(end)||end<start||end-start>86400000)throw new Error('Invalid operation time interval');
  const days=new Set([new Date(start).toISOString().slice(0,10),new Date(end).toISOString().slice(0,10)]);
  const months=['Jan(?:uary)?','Feb(?:ruary)?','Mar(?:ch)?','Apr(?:il)?','May','Jun(?:e)?','Jul(?:y)?','Aug(?:ust)?','Sep(?:tember)?','Oct(?:ober)?','Nov(?:ember)?','Dec(?:ember)?'];
  const alternatives=[...days].flatMap(day=>{const d=new Date(day);return [day,months[d.getUTCMonth()]+'\\s+'+d.getUTCDate()+',?\\s+'+d.getUTCFullYear()];});
  return new RegExp('(?<![0-9])(?:'+alternatives.join('|')+')(?![0-9])');
}

export async function expectTagField(control:Locator,tags:string){
  const expected=tags.split(/[,\s]+/).filter(Boolean).sort();
  await expect(control).toHaveCount(1);
  await expect.poll(async()=>(await readField(control)).split(/[,\s]+/).filter(Boolean).sort()).toEqual(expected);
}

export function editGuidance(page:Page){
  // Prove editing purpose from its controls. A main landmark is optional;
  // layouts above separate mains cannot join an editor to another page's text.
  const editor=page.locator('main,section,article,form,div').filter({has:field(page,'Title')})
    .filter({has:field(page,'Body')}).filter({has:field(page,'Edit Summary')})
    .filter({has:action(page,'Save edits')}).filter({has:action(page,'Cancel')})
    .and(page.locator(':not(:has(main))'));
  // Preserve the established standalone-instructions contract in a unique
  // main. This does not join guidance in a second main to an active editor.
  const standalone=page.getByRole('main').locator('xpath=self::*[count(//main | //*[@role="main"])=1]');
  return page.getByText(/^How to Edit(?:\s*[:：]\s*\S[\s\S]*)?$/)
    .and(editor.or(standalone).locator('*:not(input,textarea,select,nav *,[aria-label="Preview"] *,[aria-label="Question post"] *,[aria-label="Question content"] *,[aria-label^="Answer by "] *,[aria-label^="Comment "] *,[contenteditable]:not([contenteditable="false"]),[contenteditable]:not([contenteditable="false"]) *)')).filter({visible:true});
}

export async function inspectOriginalRevision(page:Page,originalBody:string){
  const choices=await choiceLabels(page,'Rev');
  expect(choices.length).toBeGreaterThanOrEqual(1);
  const candidates=choices;
  const errors:unknown[]=[];
  for(const value of candidates){
    await selectChoice(page,'Rev',value);
    try{await expectField(field(page,'Body'),originalBody);return;}catch(error){errors.push(error);}
  }
  throw new AggregateError(errors,'No offered prior revision loaded the original body');
}

export async function expectFormattedPreview(page:Page,text:string,kind:'Bold'|'Italic'|'Code') {
  const preview=region(page,'Preview');await expect(preview).toHaveCount(1);await expect(preview).toBeVisible();
  await expect.poll(()=>preview.evaluate((root,args)=>{
    const normalize=(value:string)=>value.replace(/\s+/g,' ').trim();
    if(root instanceof HTMLElement&&root.isContentEditable)return false;
    const excluded='input,textarea,select,aside,nav,[contenteditable]:not([contenteditable="false"]),[aria-hidden="true"]';
    const local=(element:Element)=>{for(let owner:Element|null=element;owner&&owner!==root;owner=owner.parentElement)if(owner.matches(excluded))return false;return true};
    const visible=(element:Element)=>{const rect=element.getBoundingClientRect(),style=getComputedStyle(element);return rect.width>0&&rect.height>0&&style.visibility!=='hidden'&&style.display!=='none'&&local(element)};
    const matches=[...root.querySelectorAll('*')].filter(element=>element instanceof HTMLElement&&visible(element)&&normalize(element.innerText)===normalize(args.text));
    const leaves=matches.filter(element=>!matches.some(other=>element!==other&&element.contains(other)));
    if(leaves.length!==1)return false;
    const walker=document.createTreeWalker(leaves[0],NodeFilter.SHOW_TEXT),texts:Element[]=[];
    for(let node=walker.nextNode();node;node=walker.nextNode())if(node.textContent?.trim()&&node.parentElement&&visible(node.parentElement))texts.push(node.parentElement);
    if(!texts.length)return false;
    const canvas=document.createElement('canvas'),context=canvas.getContext('2d');
    return texts.every(element=>{
      const style=getComputedStyle(element);
      if(args.kind==='Bold')return Number(style.fontWeight)>=600;
      if(args.kind==='Italic')return /^(?:italic|oblique)/.test(style.fontStyle);
      if(!context)return false;
      context.font=`${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const narrow=context.measureText('iiii').width,wide=context.measureText('WWWW').width;
      return narrow>0&&Math.abs(narrow-wide)<0.1;
    });
  },{text,kind}),{message:'The selected body must render its formatting in its own Preview'}).toBe(true);
}
