import {test,expect,type Page} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {worlds} from '../src/levels/catalog';
import {firstFlightTutorial} from '../src/levels/firstFlightTutorial';
import {TUTORIAL_KEY} from '../src/game/firstFlightTutorial';
import type {Level} from '../src/levels/schema';

const root=process.env.GRAPH_EVIDENCE_DIR;
if(!root)throw Error('Set GRAPH_EVIDENCE_DIR for original-resolution screenshot capture.');
const baseline=!!process.env.GRAPH_BASELINE_DIST;
const sizes=[{width:1440,height:900},{width:1366,height:768},{width:1280,height:720},{width:1024,height:600},{width:844,height:390},{width:390,height:844}];
async function enter(page:Page,level:Level,mode=0){
 await page.goto('/');
 await page.locator('#home-play').click();
 if(level.world>=7)await page.getByRole('button',{name:'Broken cannons',exact:true}).click();
 await page.locator('[data-world-number="'+level.world+'"]').click();
 await page.locator('.mode-card').nth(mode).click();
 await page.locator('[data-level-id="'+level.id+'"]').click();
 await page.locator('.selection-play').click();
 await expect(page.locator('.stage [data-graph-plane]')).toBeVisible();
}
async function settled(page:Page){
 await expect.poll(()=>page.evaluate(()=>{
  const stage=document.querySelector<HTMLElement>('.stage')!,svg=stage.querySelector<SVGSVGElement>(':scope > svg')!,v=svg.viewBox.baseVal;
  return Math.abs(v.width-stage.clientWidth)<=1&&Math.abs(v.height-stage.clientHeight)<=1;
 })).toBe(true);
}
async function capture(page:Page,level:Level,key:string,focus=false){
 await settled(page);
 await page.evaluate(()=>document.fonts.ready);
 const size=page.viewportSize()!,name=size.width+'x'+size.height+'/'+key+(focus?'-focus':'');
 const dir=join(root!,size.width+'x'+size.height);
 await mkdir(dir,{recursive:true});
 const metrics=await page.evaluate(()=>{
  const rect=(s:string)=>{const r=document.querySelector(s)!.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};};
  const graph=rect('[data-graph-plane]'),stage=rect('.stage');
  const visibleWidth=Math.max(0,Math.min(innerWidth,graph.x+graph.w)-Math.max(0,graph.x));
  const visibleHeight=Math.max(0,Math.min(innerHeight,graph.y+graph.h)-Math.max(0,graph.y));
  return {graph,stage,header:rect('.game-screen>header'),footer:rect('.planning-footer'),launch:rect('#launch'),width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight,visibleGraphArea:visibleWidth*visibleHeight};
 });
 const scaleX=metrics.graph.w/(level.bounds.maxX-level.bounds.minX),scaleY=metrics.graph.h/(level.bounds.maxY-level.bounds.minY);
 expect(Math.abs(scaleX-scaleY)).toBeLessThan(.01);
 expect(metrics.graph.x).toBeGreaterThanOrEqual(metrics.stage.x-.5);
 expect(metrics.graph.y).toBeGreaterThanOrEqual(metrics.stage.y-.5);
 expect(metrics.graph.x+metrics.graph.w).toBeLessThanOrEqual(metrics.stage.x+metrics.stage.w+.5);
 expect(metrics.graph.y+metrics.graph.h).toBeLessThanOrEqual(metrics.stage.y+metrics.stage.h+.5);
 expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.width+2);
 const filename=join(dir,key+(focus?'-focus':''));
 await page.screenshot({path:filename+'.png',fullPage:false,animations:'disabled'});
 // Short/portrait layouts may intentionally scroll. Also retain the full
 // original-resolution capture where the viewport cannot contain the dock.
 if(metrics.scrollHeight>metrics.height+2)await page.screenshot({path:filename+'-full.png',fullPage:true,animations:'disabled'});
 await writeFile(filename+'.json',JSON.stringify({name,level:level.id,focus,...metrics,scaleX,scaleY},null,2));
 console.log(name+': stage '+Math.round(metrics.stage.w)+'×'+Math.round(metrics.stage.h)+', graph '+Math.round(metrics.graph.w)+'×'+Math.round(metrics.graph.h)+', '+scaleX.toFixed(2)+' px/unit');
}
for(const size of sizes){
 test('eight-world original-resolution evidence '+size.width+'x'+size.height,async({page})=>{
  await page.setViewportSize(size);
  await page.addInitScript(key=>localStorage.setItem(key,'seen'),TUTORIAL_KEY);
  for(const w of worlds){
   // Use the complex final layouts in the two broken worlds; first level
   // elsewhere for a stable cross-world comparison.
   const l=w.levels[w.number>=7?11:0];
   await enter(page,l);await capture(page,l,'world-'+w.number);
   if(!baseline&&[1,7,8].includes(w.number)){
    await page.locator('#focus-view').click();await expect(page.locator('#focus-view')).toHaveAttribute('aria-pressed','true');
    await capture(page,l,'world-'+w.number,true);
    await page.keyboard.press('Escape');await expect(page.locator('#focus-view')).toHaveAttribute('aria-pressed','false');
   }
  }
 });
 test('Flight School worked-step evidence '+size.width+'x'+size.height,async({page})=>{
  await page.setViewportSize(size);
  await enter(page,worlds[0].levels[0]);await expect(page.locator('#tutorial-coach')).toHaveAttribute('data-step','aim');
  await page.locator('#tutorial-continue').click();await page.locator('#tutorial-continue').click();
  await expect(page.locator('#tutorial-coach')).toHaveAttribute('data-step','first');
  await page.evaluate(()=>window.scrollTo(0,0));
  await capture(page,firstFlightTutorial,'tutorial');
  // Preserve an actual editor screenshot, not a static mockup. The plot
  // remains the same size while the real cannon panel is open.
  await page.locator('.cannon-target[data-inspect="A"]').focus();await page.keyboard.press('Enter');
  await expect(page.locator('#cannon-popup')).toBeVisible();
  await capture(page,firstFlightTutorial,'tutorial-editor');
  await page.locator('#popup-done').click();
 });
}
