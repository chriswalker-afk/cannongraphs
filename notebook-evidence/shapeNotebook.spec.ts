import {test,expect,type Page} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {enterNotebookLevel,openNotebook,checkAnswer} from '../browser/helpers/navigator';
const root=process.env.NOTEBOOK_EVIDENCE_DIR;
const sizes=[{width:1440,height:900},{width:1366,height:768},{width:1280,height:720},{width:1024,height:600},{width:844,height:390},{width:390,height:844}];
test.skip(!!process.env.GRAPH_BASELINE_DIST,'PR59 does not contain this notebook');
async function graph(page:Page){return (await page.locator('[data-graph-plane]').boundingBox())!;}
async function capture(page:Page,state:string,initial:{width:number;height:number}){
 const v=page.viewportSize()!,dir=join(root!,v.width+'x'+v.height);await mkdir(dir,{recursive:true});
 await page.evaluate(()=>document.fonts.ready);
 const metrics=await page.evaluate(()=>{
  const box=(s:string)=>{const n=document.querySelector(s);if(!n||getComputedStyle(n).display==='none')return null;const r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};};
  const g=box('[data-graph-plane]')!,p=box('#linear-notebook')!,nav=box('.linear-note-nav')!,ret=box('#linear-note-return')!;
  const labels=Array.from(document.querySelectorAll('[data-guide-label-box]')).map(n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};});
  const overlap=Math.max(0,Math.min(g.x+g.w,p.x+p.w)-Math.max(g.x,p.x))*Math.max(0,Math.min(g.y+g.h,p.y+p.h)-Math.max(g.y,p.y));
  const collisions=labels.flatMap((a,i)=>labels.slice(i+1).filter(b=>Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>1&&Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>1)).length;
  const labelOverlap=labels.reduce((n,l)=>n+Math.max(0,Math.min(l.x+l.w,p.x+p.w)-Math.max(l.x,p.x))*Math.max(0,Math.min(l.y+l.h,p.y+p.h)-Math.max(l.y,p.y)),0);
  const mathOverflow=Array.from(document.querySelectorAll<HTMLElement>('#linear-notebook .tutorial-maths')).filter(n=>n.clientWidth>0).reduce((n,e)=>Math.max(n,e.scrollWidth-e.clientWidth),0);
  return {graph:g,panel:p,nav,ret,overlap,collisions,labelOverlap,mathOverflow,labels:labels.length,visibleGraph:g.y>=-1&&g.y+g.h<=innerHeight+1,width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,dock:document.querySelector('#linear-notebook')?.getAttribute('data-dock')};
 });
 await page.screenshot({path:join(dir,state+'.png'),animations:'disabled'});
 if(metrics.dock==='below')await page.screenshot({path:join(dir,state+'-full.png'),fullPage:true,animations:'disabled'});
 await writeFile(join(dir,state+'.json'),JSON.stringify(metrics,null,2));
 console.log(v.width+'x'+v.height+'/'+state+': '+JSON.stringify(metrics));
 expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.width+2);
 expect(Math.abs(metrics.graph.w-initial.width)).toBeLessThanOrEqual(1.5);
 expect(Math.abs(metrics.graph.h-initial.height)).toBeLessThanOrEqual(1.5);
 expect(metrics.overlap).toBeLessThan(.5);expect(metrics.collisions).toBe(0);expect(metrics.labelOverlap).toBeLessThan(.5);expect(metrics.mathOverflow).toBeLessThanOrEqual(1);
 expect(metrics.nav.y+metrics.nav.h).toBeLessThanOrEqual(metrics.panel.y+metrics.panel.h+1);
 expect(metrics.ret.y+metrics.ret.h).toBeLessThanOrEqual(metrics.panel.y+metrics.panel.h+1);
 expect(metrics.visibleGraph).toBe(true);
}
async function hint(page:Page){
 for(let i=0;i<5;i++)await page.locator('#linear-note-hint').click();
 await page.locator('[data-hint-maths]').scrollIntoViewIfNeeded();
}
for(const size of sizes){
 test('Quadratic notebook evidence '+size.width+'x'+size.height,async({page})=>{
  await page.setViewportSize(size);await enterNotebookLevel(page,3,0);const initial=await graph(page);
  await openNotebook(page);await page.locator('#linear-note-target').selectOption('exit');
  await page.locator('#quadratic-kind').selectOption('vertex');await page.locator('#quadratic-first').fill('1');await page.locator('#quadratic-second').fill('1');
  await capture(page,'quadratic-constraint',initial);
  await page.locator('#quadratic-constraint button').click();await hint(page);await capture(page,'quadratic-worked',initial);
  await checkAnswer(page,'2');await checkAnswer(page,'1');await checkAnswer(page,'9',false);
  await page.locator('[data-note-complete]').scrollIntoViewIfNeeded();await capture(page,'quadratic-checked',initial);
 });
 test('Locked Foundry notebook evidence '+size.width+'x'+size.height,async({page})=>{
  await page.setViewportSize(size);await enterNotebookLevel(page,7,6);const initial=await graph(page);
  await openNotebook(page,'B');await page.locator('#linear-note-target').selectOption('exit');
  await hint(page);await capture(page,'foundry-worked',initial);
  await checkAnswer(page,'-2');await checkAnswer(page,'6');await checkAnswer(page,'6',false);
  await page.locator('[data-note-complete]').scrollIntoViewIfNeeded();await capture(page,'foundry-checked',initial);
 });
 test('Locked Salvage notebook evidence '+size.width+'x'+size.height,async({page})=>{
  await page.setViewportSize(size);await enterNotebookLevel(page,8,6);
  await page.locator('[data-anchor-part="B"]').click();await page.locator('[data-mount-id="P"]').focus();await page.keyboard.press('Enter');
  await expect(page.locator('[data-mount-id="P"]')).toHaveAttribute('data-mount-occupied','B');
  const initial=await graph(page);
  await openNotebook(page,'B');await page.locator('#linear-note-target').selectOption('exit');
  await hint(page);await capture(page,'salvage-worked',initial);
  await checkAnswer(page,'-8');await checkAnswer(page,'2');await checkAnswer(page,'8',false);
  await page.locator('[data-note-complete]').scrollIntoViewIfNeeded();await capture(page,'salvage-checked',initial);
 });
}
