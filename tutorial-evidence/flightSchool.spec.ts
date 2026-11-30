import {test,expect,type Page} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
const root=process.env.TUTORIAL_EVIDENCE_DIR;if(!root)throw Error('Set TUTORIAL_EVIDENCE_DIR');
const sizes=[{width:1440,height:900},{width:1366,height:768},{width:1280,height:720},{width:1024,height:600},{width:844,height:390},{width:390,height:844}];
const baseline=!!process.env.GRAPH_BASELINE_DIST;
async function activate(page:Page,id:string){await page.locator('.cannon-target[data-inspect="'+id+'"]').focus();await page.keyboard.press('Enter');}
async function setLine(page:Page,m:string,c:string){await page.locator('#parameter-boxes [data-parameter="m"]').fill(m);await page.locator('#parameter-boxes [data-parameter="c"]').fill(c);}
async function capture(page:Page,key:string){
 const size=page.viewportSize()!,dir=join(root!,size.width+'x'+size.height);await mkdir(dir,{recursive:true});
 await expect.poll(()=>page.evaluate(()=>{const stage=document.querySelector<HTMLElement>('.stage')!,v=stage.querySelector<SVGSVGElement>(':scope>svg')!.viewBox.baseVal;return Math.abs(v.width-stage.clientWidth)<=1&&Math.abs(v.height-stage.clientHeight)<=1;})).toBe(true);
 await page.evaluate(()=>document.fonts.ready);
 await page.evaluate(()=>window.scrollTo(0,0));
 const metrics=await page.evaluate(()=>{
  const box=(s:string)=>{const r=document.querySelector(s)!.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};};
  const graph=box('[data-graph-plane]'),stage=box('.stage'),footer=box('.planning-footer');
  const boxes=Array.from(document.querySelectorAll('[data-guide-label-box]')).map(n=>{const r=n.getBoundingClientRect();return {kind:n.getAttribute('data-guide-label-box'),x:r.x,y:r.y,w:r.width,h:r.height};});
  const collisions=boxes.flatMap((a,i)=>boxes.slice(i+1).filter(b=>Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>.5&&Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>.5).map(b=>[a.kind,b.kind]));
  const pips=Array.from(document.querySelectorAll('[data-waiting-pip]')).filter(n=>getComputedStyle(n).display!=='none').map(n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};});
  const pipCollisions=boxes.flatMap(a=>pips.filter(b=>Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>1&&Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>1).map(()=>a.kind));
  const dock=document.querySelector('#cannon-popup[data-rail="true"]:not([hidden])')?.getBoundingClientRect();
  const dockOverlap=dock?Math.max(0,Math.min(graph.x+graph.w,dock.right)-Math.max(graph.x,dock.left))*Math.max(0,Math.min(graph.y+graph.h,dock.bottom)-Math.max(graph.y,dock.top)):0;
  const cabin=document.querySelector('#tutorial-coach')!.getBoundingClientRect(),skip=document.querySelector('#tutorial-skip')!.getBoundingClientRect();
  return {graph,stage,footer,width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight,guideBoxes:boxes.length,collisions,pipCollisions,dockOverlap,skipContained:skip.height===0||skip.bottom<=cabin.bottom+1};
 });
 expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.width+2);
 expect(Math.abs(metrics.graph.w/10-metrics.graph.h/8)).toBeLessThan(.02);
 if(!baseline){expect(metrics.collisions).toEqual([]);expect(metrics.pipCollisions).toEqual([]);expect(metrics.dockOverlap).toBeLessThan(.5);expect(metrics.skipContained).toBe(true);if(size.width>=780)expect(metrics.footer.y+metrics.footer.h).toBeLessThanOrEqual(size.height+2);}
 await page.screenshot({path:join(dir,key+'.png'),animations:'disabled'});
 if(metrics.scrollHeight>metrics.height+2)await page.screenshot({path:join(dir,key+'-full.png'),fullPage:true,animations:'disabled'});
 await writeFile(join(dir,key+'.json'),JSON.stringify(metrics,null,2));
 console.log(size.width+'x'+size.height+'/'+key+': plot '+Math.round(metrics.graph.w)+'×'+Math.round(metrics.graph.h)+'; label collisions '+metrics.collisions.length);
}
async function showNotebook(page:Page,selector='#lesson-notebook'){
 const book=page.locator(selector),math=book.locator('.tutorial-maths');
 await math.scrollIntoViewIfNeeded();await expect(math.locator('math')).toBeVisible();
}
for(const size of sizes)test('Flight School journey '+size.width+'x'+size.height,async({page})=>{
 await page.setViewportSize(size);await page.goto('/');await page.locator('#home-play').click();await page.locator('.world-card').first().click();
 await page.locator('.mode-card').nth(1).click();await page.locator('.level-number').first().click();await page.locator('.selection-play').click();
 const coach=page.locator('#tutorial-coach');
 await expect(coach).toHaveAttribute('data-step','aim');await capture(page,'aim');
 await page.locator('#tutorial-continue').click();await expect(coach).toHaveAttribute('data-step','coordinates');await capture(page,'coordinates');
 await page.locator('#tutorial-continue').click();await expect(coach).toHaveAttribute('data-step','first');
 if(!baseline)await showNotebook(page);
 await capture(page,'gradient');
 if(!baseline){
  await page.locator('#lesson-notebook [data-note-next]').click();await showNotebook(page);await capture(page,'intercept');
  await page.locator('#lesson-notebook [data-note-next]').click();await showNotebook(page);await capture(page,'check');
 }
 await activate(page,'A');await expect(page.locator('#cannon-popup')).toBeVisible();await capture(page,'editor');
 await setLine(page,'1','2');await page.locator('#next-cannon').click();await expect(coach).toHaveAttribute('data-step','splat');
 if(!baseline){
  await page.locator('#popup-notebook summary').first().click();await showNotebook(page,'#popup-notebook-pages');await capture(page,'guided');
  await page.locator('#popup-notebook-pages .notebook-mistake summary').click();await page.locator('#popup-notebook-pages [data-mistake-maths]').scrollIntoViewIfNeeded();await capture(page,'optional-mistake');
  await page.locator('#popup-notebook summary').first().click();
 }
 await setLine(page,'-2','14');await page.locator('#popup-done').click();await page.locator('#launch').click();
 await expect(coach).toHaveAttribute('data-step','flying');await capture(page,'flying');
 await expect(coach).toHaveAttribute('data-step','recover',{timeout:30000});await expect(page.locator('#flight-result')).toContainText('Splat!');
 if(!baseline)await showNotebook(page);
 await capture(page,'recovery');
 if(!baseline){await page.locator('#lesson-notebook [data-note-reveal]').click();await showNotebook(page);await capture(page,'recovery-worked');}
 await activate(page,'B');await setLine(page,'-1','10');await page.locator('#popup-done').click();
 await page.getByRole('button',{name:'Use reduced motion'}).click();await page.locator('#launch').click();
 await expect(page.locator('#resolution-heading')).toHaveText('Tutorial complete!',{timeout:30000});await capture(page,'finish');
});
