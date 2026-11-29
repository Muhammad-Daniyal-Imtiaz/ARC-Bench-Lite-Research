import { expect,type Locator,type Page,type ElementHandle } from '@playwright/test';
type Scope=Page|Locator;
const pageOf=(scope:Scope):Page=>'page' in scope?scope.page():scope;
const escape=(value:string)=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const openedChoices=new WeakMap<Page,{control:ElementHandle;popup:ElementHandle}>();
// Answer ordering may annotate its default option without changing its identity.
const choiceLabel=(name:string,label:string)=>name==='Sorted by'?label.trim().replace(/\s+\(default\)$/,''):label.trim();
const choicePattern=(name:string,label:string)=>new RegExp('^\\s*'+escape(label)+(name==='Sorted by'?'(?:\\s+\\(default\\))?':'')+'\\s*$');

function choice(scope:Scope,name:string){
 return scope.getByLabel(name,{exact:true}).or(scope.getByRole('combobox',{name,exact:true}))
  .or(scope.getByRole('button',{name,exact:true})).filter({visible:true});
}
async function choices(scope:Scope,name:string,control:Locator){
 const page=pageOf(scope),ids=(await control.getAttribute('aria-controls')||'').split(/\s+/).filter(Boolean);
 const controlled=ids.length?page.locator(ids.map(id=>'[id='+JSON.stringify(id)+']').join(',')).filter({visible:true}):page.locator(':not(*)');
 const local=control.getByRole('option').filter({visible:true});
 if(await local.count())return local;
 if(await controlled.count()){
  await expect(controlled,'One popup must belong to '+name).toHaveCount(1);
  return controlled.getByRole('option').or(controlled.getByRole('menuitemradio')).or(controlled.getByRole('button')).filter({visible:true});
 }
 // Opening a single fresh listbox proves the popup relationship when no
 // aria-controls is supplied; an unrelated already-open listbox is rejected.
 const lists=page.getByRole('listbox').filter({visible:true});
 const already=await lists.count();
 if(!ids.length&&already){
  const previous=openedChoices.get(page);
  if(!previous||already!==1||await control.getAttribute('aria-expanded')!=='true'||
    !await control.evaluate((element,owner)=>element===owner,previous.control)||
    !await lists.evaluate((element,popup)=>element===popup,previous.popup))throw new Error('Unrelated or ambiguous open choice popup');
  return lists.getByRole('option').filter({visible:true});
 }
 if(await control.getAttribute('aria-expanded')!=='true')await control.click();
 if(ids.length){const popup=page.locator(ids.map(id=>'[id='+JSON.stringify(id)+']').join(',')).filter({visible:true});await expect(popup).toHaveCount(1);return popup.getByRole('option').or(popup.getByRole('menuitemradio')).or(popup.getByRole('button')).filter({visible:true})}
 const nested=control.getByRole('option').filter({visible:true});if(await nested.count())return nested;
 await expect(lists,'One expanded choice popup').toHaveCount(1);
 await expect(control).toHaveAttribute('aria-expanded','true');
 const previous=openedChoices.get(page);await previous?.control.dispose();await previous?.popup.dispose();
 const owner=await control.elementHandle(),popup=await lists.elementHandle();
 if(!owner||!popup)throw new Error('Choice popup changed while associating its owner');
 openedChoices.set(page,{control:owner,popup});
 return lists.getByRole('option').filter({visible:true});
}
export async function expectChoice(scope:Scope,name:string,label:string){
 const control=choice(scope,name);await expect(control).toHaveCount(1);
 await expect.poll(async()=>{
  if(await control.evaluate(el=>el instanceof HTMLSelectElement))return (await control.locator('option:checked').allTextContents()).map(value=>choiceLabel(name,value));
  const explicit=await control.getAttribute('aria-valuetext');
  if(explicit!==null)return [choiceLabel(name,explicit)];
  const text=(await control.innerText()).trim().replace(new RegExp('^'+escape(name)+'\\s*:?\\s*'),'');
  return [choiceLabel(name,text)];
 }).toEqual([label]);
}
export async function selectChoice(scope:Scope,name:string,label:string){
 const control=choice(scope,name);await expect(control).toHaveCount(1);
 if(await control.evaluate(el=>el instanceof HTMLSelectElement)){
  const selected=control.locator('option').filter({hasText:choicePattern(name,label)});
  await expect(selected,'One choice must have this label').toHaveCount(1);
  await control.selectOption({index:await selected.evaluate(el=>(el as HTMLOptionElement).index)});
 }
 else{const options=await choices(scope,name,control);const selected=options.filter({hasText:choicePattern(name,label)});await expect(selected).toHaveCount(1);await selected.click()}
 await expectChoice(scope,name,label);
}
export async function choiceLabels(scope:Scope,name:string){
 const control=choice(scope,name);await expect(control).toHaveCount(1);
 const options=await control.evaluate(el=>el instanceof HTMLSelectElement)?control.locator('option:not(:disabled)'):await choices(scope,name,control);
 const labels=(await options.allTextContents()).map(x=>choiceLabel(name,x));
 if(!labels.length||labels.some(x=>!x)||new Set(labels).size!==labels.length)throw new Error('Choice labels must identify enabled alternatives uniquely');
 return labels;
}
