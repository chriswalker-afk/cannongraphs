import {test,expect,type Page} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {enterNotebookLevel,openNotebook,checkAnswer} from '../browser/helpers/navigator';
import {openCannon} from '../browser/helpers/programming';
const root=process.env.NOTEBOOK_EVIDENCE_DIR;if(!root)throw Error('Set NOTEBOOK_EVIDENCE_DIR');
const baseline=!!process.env.GRAPH_BASELINE_DIST;
const sizes=[{width:1440,height:900},{width:1366,height:768},{width:1280,height:720},{width:1024,height:600},{width:844,height:390},{width:390,height:844}];
async function capture(page:Page,key:string){
 const v=page.viewportSize()!,dir=join(root!,v.width+'x'+v.height);await mkdir(dir,{recursive:true});
 await expect.poll(()=>page.evaluate(()=>{const stage=document.querySelector<HTMLElement>('.stage')!,b=stage.querySelector<SVGSVGElement>(':scope>svg')!.viewBox.baseVal;return Math.abs(b.width-stage.clientWidth)<=1&&Math.abs(b.height-stage.clientHeight)<=1;})).toBe(true);
 await page.evaluate(()=>document.fonts.ready);
 const metrics=await page.evaluate(()=>{
  const box=(s:string)=>{const n=document.querySelector(s);if(!n||getComputedStyle(n).display==='none')return null;const r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};};
  const g=box('[data-graph-plane]')!,p=box('#linear-notebook'),stage=box('.stage')!,nav=box('.linear-note-nav'),close=box('#linear-note-return');
  const visibleGraph=g.y>=-1&&g.y+g.h<=innerHeight+1;
  const overlap=p?Math.max(0,Math.min(g.x+g.w,p.x+p.w)-Math.max(g.x,p.x))*Math.max(0,Math.min(g.y+g.h,p.y+p.h)-Math.max(g.y,p.y)):0;
  const labels=Array.from(document.querySelectorAll('[data-guide-label-box]')).map(n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};});
  const colliding=labels.flatMap((a,i)=>labels.slice(i+1).filter(b=>Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>1&&Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>1));
  return {graph:g,panel:p,stage,nav,close,overlap,visibleGraph,labels:labels.length,collisions:colliding.length,width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,dock:document.querySelector('#linear-notebook')?.getAttribute('data-dock')};
 });
 expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.width+2);
 expect(Math.abs(metrics.graph.w/12-metrics.graph.h/10)).toBeLessThan(.02);
 if(metrics.panel){if(metrics.width===390&&metrics.height===844)expect(metrics.visibleGraph).toBe(true);expect(metrics.overlap).toBeLessThan(.5);expect(metrics.collisions).toBe(0);expect(metrics.nav!.y+metrics.nav!.h).toBeLessThanOrEqual(metrics.panel.y+metrics.panel.h+1);expect(metrics.close!.y+metrics.close!.h).toBeLessThanOrEqual(metrics.panel.y+metrics.panel.h+1);}
 await page.screenshot({path:join(dir,key+'.png'),animations:'disabled'});
 if(metrics.dock==='below')await page.screenshot({path:join(dir,key+'-full.png'),fullPage:true,animations:'disabled'});
 await writeFile(join(dir,key+'.json'),JSON.stringify(metrics,null,2));
 console.log(v.width+'x'+v.height+'/'+key+': graph '+Math.round(metrics.graph.w)+'×'+Math.round(metrics.graph.h)+', dock '+metrics.dock+', overlap '+metrics.overlap);
}
for(const size of sizes)test('Navigator exact help '+size.width+'x'+size.height,async({page})=>{
 await page.setViewportSize(size);await enterNotebookLevel(page,2,0);
 await capture(page,'idle');await openCannon(page,'A');await capture(page,'editor');
 if(!baseline){
 await page.locator('#navigator-help').click();await capture(page,'choose');
 await page.locator('#linear-note-target').selectOption('exit');await page.locator('#linear-note-answer').fill('7');await page.locator('#linear-note-form button').click();await page.locator('#linear-note-feedback').scrollIntoViewIfNeeded();await capture(page,'incorrect');
 await checkAnswer(page,'8');await checkAnswer(page,'4');await capture(page,'gradient-independent');
 for(let tier=1;tier<=5;tier++)await page.locator('#linear-note-hint').click();
 await page.locator('[data-hint-maths]').scrollIntoViewIfNeeded();await capture(page,'gradient-worked');
 await checkAnswer(page,'1/2');
 for(let tier=1;tier<=4;tier++)await page.locator('#linear-note-hint').click();
 await page.locator('[data-hint-maths]').scrollIntoViewIfNeeded();await capture(page,'intercept-partial');
 await checkAnswer(page,'0');await checkAnswer(page,'1');await checkAnswer(page,'5',false);
 await page.locator('[data-note-complete]').scrollIntoViewIfNeeded();await capture(page,'checked');
 await page.locator('#linear-note-return').click();await expect(page.locator('#parameter-boxes [data-parameter="m"]')).toHaveValue('');await capture(page,'return');
 }
 await page.locator('#parameter-boxes [data-parameter="m"]').fill('1/2');await page.locator('#parameter-boxes [data-parameter="c"]').fill('0');
 await page.locator('#popup-done').click();await page.locator('#launch').click();await expect(page.locator('#resolution-heading')).toHaveText('Level complete!',{timeout:30000});await capture(page,'complete');
});
