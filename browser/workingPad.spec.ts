import {test,expect,type Page,type TestInfo} from '@playwright/test';
import {enterNotebookLevel,openNotebook} from './helpers/navigator';
import {openCannon,enterFree} from './helpers/programming';
import {WORKING_PAD_PREFIX} from '../src/game/workingPad';
import {PROGRESS_KEY} from '../src/game/progressStore';

const pad=(page:Page)=>page.locator('#pilot-working-pad');
const input=(page:Page)=>pad(page).locator('[data-working-input]');
const workingPage=(page:Page)=>page.locator('#working-pad-page');
const toggle=(page:Page)=>page.locator('#working-pad-toggle');
const open=async(page:Page)=>{await toggle(page).click();await expect(pad(page)).toBeVisible();};
const close=async(page:Page)=>{await page.locator('#working-pad-close').click();await expect(pad(page)).toBeHidden();};
const choose=async(page:Page,id:string)=>workingPage(page).selectOption(id);
const edit=async(page:Page,index:number)=>pad(page).locator('[data-edit-working-line="'+index+'"]').click();
const field=(page:Page,name:string)=>page.locator('#parameter-boxes [data-parameter="'+name+'"]');
async function stable(page:Page){
 await expect.poll(()=>page.evaluate(()=>{const s=document.querySelector<HTMLElement>('.stage')!,svg=s.querySelector<SVGSVGElement>(':scope>svg')!,v=svg.viewBox.baseVal;return Math.abs(v.width-s.clientWidth)<=1&&Math.abs(v.height-s.clientHeight)<=1;})).toBe(true);
}
async function evidence(page:Page,info:TestInfo,state:string){
 const {width,height}=page.viewportSize()!;
 const path='working-pad-evidence/'+width+'x'+height+'/'+state+'.png';
 const png=await page.screenshot({path,animations:'disabled'});
 await info.attach(state,{body:png,contentType:'image/png'});
}
async function visibleWorking(page:Page){
 await expect.poll(()=>page.evaluate(()=>{
  const panel=document.querySelector('#pilot-working-pad')!.getBoundingClientRect(),paper=document.querySelector('.pad-rows')!.getBoundingClientRect();
  const contained=(el:Element|null,outer:DOMRect)=>{if(!el)return false;const r=el.getBoundingClientRect();return r.top>=outer.top-1&&r.bottom<=outer.bottom+1&&r.left>=outer.left-1&&r.right<=outer.right+1;};
  return contained(document.querySelector('.pad-rows mfrac'),paper)&&contained(document.querySelector('[data-working-input]'),paper)&&contained(document.querySelector('#working-pad-clear'),panel)&&contained(document.querySelector('.pad-storage-status'),panel);
 })).toBe(true);
}
async function noIntersection(page:Page,a:string,b:string){
 const one=await page.locator(a).boundingBox(),two=await page.locator(b).boundingBox();expect(one).not.toBeNull();expect(two).not.toBeNull();
 expect(Math.max(0,Math.min(one!.x+one!.width,two!.x+two!.width)-Math.max(one!.x,two!.x))*Math.max(0,Math.min(one!.y+one!.height,two!.y+two!.height)-Math.max(one!.y,two!.y))).toBeLessThanOrEqual(1);
}
async function storeCannon(page:Page,id='A'){
 await openCannon(page,id);
 const bubble=page.locator('.coordinate-bubble');
 // A mouse activation also opens the coordinate inspection bubble in modes
 // with coordinate access; keyboard activation remains available to all.
 if(!await bubble.isVisible())await page.locator('.cannon-target[data-inspect="'+id+'"]').click();
 await expect(bubble).toBeVisible();
 const text=await bubble.locator('strong').innerText(),pair=text.slice(text.indexOf('('));
 await bubble.getByRole('button',{name:'Store co-ordinates'}).click();
 await expect(page.locator('.coordinate-notes li')).toContainText(text);
 await page.locator('#popup-done').click();return {text,pair,x:pair.slice(1,-1).split(',')[0].trim(),y:pair.slice(1,-1).split(',')[1].trim()};
}
async function cursor(page:Page,start:number,end=start){
 await input(page).focus();
 await input(page).evaluate((el,positions)=>{(el as HTMLInputElement).setSelectionRange(positions[0],positions[1]);el.dispatchEvent(new Event('select'));},[start,end]);
}
const sizes=[{width:1440,height:900},{width:1366,height:768},{width:1280,height:720},{width:1024,height:600},{width:844,height:390},{width:390,height:844}] as const;
for(const size of sizes){
 test('working pad layout and mathematical evidence '+size.width+'x'+size.height,async({page},info)=>{
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setViewportSize(size);await enterNotebookLevel(page,3,0,1);await stable(page);
  const before=await page.locator('[data-graph-plane]').boundingBox();
  await open(page);await expect(pad(page)).toHaveAttribute('data-dock',size.width>=1000?'rail':'sheet');
  if(size.width>=1000){await stable(page);await noIntersection(page,'#pilot-working-pad','[data-graph-plane]');
   if(size.width===1024){const docked=await page.locator('[data-graph-plane]').boundingBox();expect(docked!.width).toBeGreaterThanOrEqual(before!.width-1);expect(docked!.height).toBeGreaterThanOrEqual(before!.height-1);}
  }
  else await expect(page.locator('dialog.pilot-pad-sheet')).toHaveJSProperty('open',true);
  await expect(input(page)).toBeFocused();await expect(pad(page)).toContainText('Write your own calculations here.');
  await evidence(page,info,'empty');
  await input(page).fill('a = frac(9-4,5)');await input(page).press('Enter');await input(page).fill('y = x^2 + sqrt(9)');
  await expect(pad(page).locator('mfrac')).toHaveCount(1);await expect(pad(page).locator('msup')).toHaveCount(1);await expect(pad(page).locator('msqrt')).toHaveCount(1);
  if(size.width===1024)await visibleWorking(page);
  await evidence(page,info,'quadratic');
  await page.locator('#working-pad-expand').click();await expect(pad(page)).toHaveAttribute('data-dock','sheet');await expect(input(page)).toHaveValue('y = x^2 + sqrt(9)');
  await evidence(page,info,'expanded');
  await page.locator('#working-pad-expand').click();
  if(size.width>=1000){
   await page.locator('#working-pad-move').click();await stable(page);await noIntersection(page,'#pilot-working-pad','[data-graph-plane]');
   await page.locator('#working-pad-move').click();await stable(page);
   await openCannon(page,'A');await noIntersection(page,'#pilot-working-pad','#cannon-popup');
   await evidence(page,info,'editor');await page.locator('#popup-done').click();
  }
  await close(page);await stable(page);expect(await page.locator('[data-graph-plane]').boundingBox()).toEqual(before);
  await expect(toggle(page)).toBeFocused();await evidence(page,info,'graph-restored');
  await open(page);await expect(input(page)).toHaveValue('y = x^2 + sqrt(9)');await close(page);
  expect(errors).toEqual([]);
 });
 test('working pad Foundry and Salvage evidence '+size.width+'x'+size.height,async({page},info)=>{
  await page.setViewportSize(size);await enterNotebookLevel(page,1,3,1);
  await open(page);await input(page).fill('m = frac(6-2,5-1) = 1');await input(page).press('Enter');await input(page).fill('c = 2 - 1 = 1');await input(page).press('Enter');await input(page).fill('y = x + 1');
  await expect(pad(page).locator('mfrac')).toHaveCount(1);if(size.width===1024)await visibleWorking(page);await evidence(page,info,'linear');await close(page);
  await enterNotebookLevel(page,7,0,0);
  const pips=await page.locator('#pip-queue').innerText();await open(page);await input(page).fill('c = 2 - 3');await input(page).press('Enter');await input(page).fill('# platform height');
  await evidence(page,info,'foundry');await close(page);await expect(page.locator('#pip-queue')).toHaveText(pips);
  await enterNotebookLevel(page,8,0,0);await open(page);await choose(page,'general');await input(page).fill('# compare two mounts');
  await choose(page,'cannon:B');await input(page).fill('m = frac(3,2)');await expect(pad(page).locator('mfrac')).toHaveCount(1);
  await evidence(page,info,'salvage');await close(page);await expect(page.locator('#anchor-tray')).toBeVisible();await expect(page.locator('[data-anchor-part="B"]')).toBeVisible();
  await open(page);await choose(page,'general');await expect(input(page)).toHaveValue('# compare two mounts');await close(page);
 });
}
test('cursor coordinate insertion, separate cannon pages, line history and safe clear',async({page},info)=>{
 await page.setViewportSize({width:1366,height:768});await enterNotebookLevel(page,1,3,1);
 const point=await storeCannon(page);
 await page.locator('.coordinate-notes .coordinate-note-entry').click();
 await expect(pad(page)).toBeVisible();await expect(page.locator('#working-pad-coordinate')).toHaveValue('0');
 await expect(page.locator('.coordinate-notes')).toBeHidden();await stable(page);
 const initialButton=await page.locator('#working-pad-insert-x').boundingBox();
 // Wait for successive animation frames, not a fixed timing delay. A hidden
 // duplicate coordinate list must never migrate between graph and footer.
 await page.evaluate(()=>new Promise<void>(resolve=>{let frames=0;const tick=()=>{if(++frames===12)resolve();else requestAnimationFrame(tick);};requestAnimationFrame(tick);}));
 expect(await page.locator('#working-pad-insert-x').boundingBox()).toEqual(initialButton);
 await input(page).fill('m = + 4');await cursor(page,4);await page.locator('#working-pad-insert-x').click();await expect(input(page)).toHaveValue('m = '+point.x+'+ 4');
 await page.locator('#working-pad-undo').click();await expect(input(page)).toHaveValue('m = + 4');
 await page.locator('#working-pad-redo').click();await expect(input(page)).toHaveValue('m = '+point.x+'+ 4');
 await input(page).fill('A = xx');await cursor(page,4,6);await page.locator('#working-pad-insert-pair').click();await expect(input(page)).toHaveValue('A = '+point.pair);
 await input(page).press('Enter');await input(page).fill('y = ');await cursor(page,4);await page.locator('#working-pad-insert-y').click();await expect(input(page)).toHaveValue('y = '+point.y);
 await evidence(page,info,'coordinates');
 await input(page).press('Enter');await input(page).fill('y = 2x + 1');
 await edit(page,0);await page.locator('#working-pad-add').click();await input(page).fill('m = frac(4,2)');await expect(pad(page).locator('[data-working-line]')).toHaveCount(4);
 await page.locator('#working-pad-delete').click();await expect(pad(page).locator('[data-working-line]')).toHaveCount(3);
 await page.locator('#working-pad-undo').click();await expect(pad(page).locator('[data-working-line]')).toHaveCount(4);
 await choose(page,'general');await input(page).fill('# shared route');
 await openCannon(page,'B');await expect(workingPage(page)).toHaveValue('cannon:B');await input(page).fill('m = -1');await evidence(page,info,'multiple-cannons');
 await page.locator('#popup-done').click();await page.locator('#working-pad-clear').click();await expect(page.locator('#working-pad-clear-no')).toBeFocused();
 await page.locator('#working-pad-clear-no').click();await expect(input(page)).toHaveValue('m = -1');
 await page.locator('#working-pad-clear').click();await page.locator('#working-pad-clear-yes').click();await expect(input(page)).toHaveValue('');
 await page.locator('#working-pad-undo').click();await expect(input(page)).toHaveValue('m = -1');
 await choose(page,'general');await expect(input(page)).toHaveValue('# shared route');
 await choose(page,'cannon:A');await expect(pad(page).locator('[data-working-line]')).toHaveCount(4);
 await close(page);await expect(page.locator('.coordinate-notes')).toBeVisible();await expect(page.locator('.coordinate-notes li')).toContainText(point.text);
});
test('student notes survive splat, retry, restart, refresh, zoom and focus without scoring or mode leakage',async({page},info)=>{
 await page.setViewportSize({width:1366,height:768});await enterNotebookLevel(page,1,3,1);
 const progress=await page.evaluate(key=>localStorage.getItem(key),PROGRESS_KEY);
 await open(page);await input(page).fill('m = frac(2,2)');await input(page).press('Enter');await input(page).fill('y = x + 1');
 await close(page);await page.locator('#zoom-in').click();await page.locator('#focus-view').click();await page.locator('#zoom-reset').click();
 await open(page);await expect(input(page)).toHaveValue('y = x + 1');await close(page);await page.locator('#focus-view').click();
 await page.getByRole('button',{name:'Use reduced motion'}).click();
 for(const id of ['A','B']){await openCannon(page,id);await field(page,'m').fill('1');await field(page,'c').fill('1');await page.locator('#popup-done').click();}
 await page.locator('#launch').click();await expect(page.locator('#phase-label')).toHaveText('Adjust and retry',{timeout:20000});
 await open(page);await choose(page,'cannon:A');await expect(pad(page).locator('mfrac')).toHaveCount(1);await evidence(page,info,'failed-launch');
 expect(await page.evaluate(key=>localStorage.getItem(key),PROGRESS_KEY)).toBe(progress);
 await close(page);await page.locator('#restart-level').click();await open(page);await expect(pad(page).locator('mfrac')).toHaveCount(1);await close(page);
 await page.reload();await enterNotebookLevel(page,1,3,1);await open(page);await expect(pad(page).locator('mfrac')).toHaveCount(1);await close(page);
 await enterNotebookLevel(page,1,3,2);await open(page);await expect(input(page)).toHaveValue('');await expect(page.locator('.pad-coordinates')).toBeHidden();
 await expect(page.locator('.coordinate-notes')).toHaveCount(0);await input(page).fill('# read axes');await close(page);
 await enterNotebookLevel(page,1,4,1);await open(page);await expect(input(page)).toHaveValue('');await close(page);
 await enterNotebookLevel(page,1,3,1);await open(page);await expect(pad(page).locator('mfrac')).toHaveCount(1);await close(page);
});
test('Navigator and independent working preserve each other without copying answers',async({page})=>{
 await page.setViewportSize({width:1366,height:768});await enterNotebookLevel(page,2,0,0);await open(page);
 await input(page).fill('# independent calculation');await openNotebook(page);
 await expect(pad(page)).toBeHidden();await page.locator('#linear-note-target').selectOption('exit');
 await page.locator('#linear-note-answer').fill('4/2');await page.locator('#linear-note-hint').click();
 await open(page);await expect(page.locator('#linear-notebook')).toBeHidden();await expect(input(page)).toHaveValue('# independent calculation');
 await close(page);await openNotebook(page);await expect(page.locator('#linear-note-answer')).toHaveValue('4/2');
 await page.locator('#linear-note-return').click();await expect(page.locator('#cannon-popup')).toBeVisible();
 await expect(page.locator('#parameter-boxes input').first()).toHaveValue('');
 await page.locator('#popup-done').click();
});
test('touch toolbar, Escape focus restoration and blocked storage preserve the in-session pad',async({browser})=>{
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 const page=await context.newPage();
 await page.addInitScript(prefix=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k.startsWith(prefix))throw new DOMException('Quota','QuotaExceededError');return original.call(this,k,v);};},WORKING_PAD_PREFIX);
 try{
  await enterNotebookLevel(page,1,3,1);await toggle(page).tap();await expect(pad(page)).toBeVisible();
  await input(page).fill('m = ');await cursor(page,4);await page.locator('[data-pad-token="fraction"]').tap();
  await expect(input(page)).toHaveValue('m = frac(,)');await input(page).fill('m = frac(3,2)');await expect(pad(page).locator('mfrac')).toHaveCount(1);
  await expect(pad(page)).toContainText('storage unavailable');await page.keyboard.press('Escape');await expect(pad(page)).toBeHidden();await expect(toggle(page)).toBeFocused();
  await toggle(page).tap();await expect(input(page)).toHaveValue('m = frac(3,2)');await close(page);
  await page.locator('#restart-level').tap();await toggle(page).tap();await expect(input(page)).toHaveValue('m = frac(3,2)');
 }finally{await context.close();}
});
