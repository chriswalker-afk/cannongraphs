import {test,expect,type Page} from '@playwright/test';
import {bypassTutorial} from './helpers/tutorial';
import {openFree} from './helpers/programming';
import {worlds} from '../src/levels/catalog';

async function enter(page:Page,world=1,level=0,mode=0){
 await page.goto('/');await page.locator('#home-play').click();
 if(world>=7)await page.getByRole('button',{name:'Broken cannons',exact:true}).click();
 await page.locator('[data-world-number="'+world+'"]').click();await page.locator('.mode-card').nth(mode).click();
 await page.locator('[data-level-id="'+worlds[world-1].levels[level].id+'"]').click();await page.locator('.selection-play').click();
}
const plane=async(page:Page)=>page.locator('[data-graph-plane]').boundingBox();
async function stable(page:Page){
 await expect.poll(()=>page.evaluate(()=>{const s=document.querySelector<HTMLElement>('.stage')!,svg=s.querySelector<SVGSVGElement>(':scope>svg')!,v=svg.viewBox.baseVal;return Math.abs(v.width-s.clientWidth)<=1&&Math.abs(v.height-s.clientHeight)<=1;})).toBe(true);
}
test('laptop objective and status disclosures do not resize the graph; focus preserves a draft and is reversible',async({page})=>{
 await page.setViewportSize({width:1024,height:600});await bypassTutorial(page);await enter(page);
 await stable(page);const before=await plane(page);expect(before).not.toBeNull();
 const stage=await page.locator('.stage').boundingBox();expect(stage!.height).toBeGreaterThanOrEqual(420);
 for(const selector of ['.salvage-objective','.salvage-status-key']){
  await page.locator(selector+' summary').click();await expect(page.locator(selector)).toHaveAttribute('open','');
  await expect(page.locator(selector+' .graph-disclosure-content')).toBeVisible();
  expect(await plane(page)).toEqual(before);
  await page.keyboard.press('Escape');await expect(page.locator(selector)).not.toHaveAttribute('open','');
  await expect(page.locator(selector+' summary')).toBeFocused();
 }
 await openFree(page,'A');await page.locator('#equation-input').fill('x+1');
 await page.locator('#popup-done').click();
 await page.getByRole('button',{name:'Enter focus view'}).click();await expect(page.locator('main')).toHaveAttribute('data-focus-view','true');
 await stable(page);await openFree(page,'A');await expect(page.locator('#equation-input')).toHaveValue('x+1');
 await page.keyboard.press('Escape');await expect(page.locator('#cannon-popup')).toBeHidden();
 await expect(page.locator('main')).toHaveAttribute('data-focus-view','true');
 await page.keyboard.press('Escape');await expect(page.locator('main')).toHaveAttribute('data-focus-view','false');
 await expect(page.locator('#focus-view')).toBeFocused();
 await page.locator('#zoom-in').click();await expect(page.locator('#pan-left')).toBeVisible();
 await page.locator('#zoom-reset').click();await expect(page.locator('#pan-left')).toBeHidden();
});
test('focus preference is session-local across levels; all tray parts and Ace coordinate notes remain accessible',async({page})=>{
 await page.setViewportSize({width:390,height:844});await enter(page,8,11,2);
 await page.locator('#focus-view').click();await expect(page.locator('#focus-view')).toHaveAccessibleName('Exit focus view');
 await expect(page.locator('#pip-queue')).toContainText('3 waiting');
 await page.locator('.salvage-objective summary').click();await expect(page.locator('#level-objective')).toContainText('Exact non-integer points');await expect(page.locator('#level-objective')).toBeVisible();
 await page.keyboard.press('Escape');await expect(page.locator('#focus-view')).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('[data-anchor-part]')).toHaveCount(3);
 await page.locator('[data-anchor-part="B"]').click();await page.locator('[data-mount-id="P"]').focus();await page.keyboard.press('Enter');
 await expect(page.locator('[data-mount-id="P"]')).toHaveAttribute('data-mount-occupied','B');
 await page.locator('#level-menu').click();await page.locator('[data-level-id="'+worlds[7].levels[0].id+'"]').click();await page.locator('.selection-play').click();
 await expect(page.locator('#focus-view')).toHaveAttribute('aria-pressed','true');await expect(page.locator('#graph-preview')).toBeHidden();
 await page.getByRole('button',{name:'Exit focus view'}).click();await expect(page.locator('#focus-view')).toHaveAttribute('aria-pressed','false');
});

test('short landscape keeps Flight School and the cannon editor in the rail, with Launch in view',async({page})=>{
 await page.setViewportSize({width:844,height:390});await enter(page);
 await page.locator('#tutorial-continue').click();await page.locator('#tutorial-continue').click();
 await stable(page);const before=await plane(page);
 await page.locator('.cannon-target[data-inspect="A"]').focus();await page.keyboard.press('Enter');
 await expect(page.locator('#cannon-popup')).toHaveAttribute('data-rail','true');
 await expect(page.locator('#tutorial-coach')).toHaveAttribute('data-editor-docked','true');
 const popup=(await page.locator('#cannon-popup').boundingBox())!,stage=(await page.locator('.stage').boundingBox())!,done=(await page.locator('#popup-done').boundingBox())!;
 expect(done.y+done.height).toBeLessThanOrEqual(popup.y+popup.height+1);
 expect(popup.x).toBeGreaterThanOrEqual(stage.x+stage.width-1);expect(await plane(page)).toEqual(before);
 await page.locator('#popup-done').click();await expect(page.locator('#tutorial-coach')).toBeVisible();
 const launch=(await page.locator('#launch').boundingBox())!;expect(launch.y+launch.height).toBeLessThanOrEqual(392);
 await page.locator('#tutorial-skip').click();await expect(page.locator('#tutorial-coach')).toHaveCount(0);
});
test('wide short Salvage tray relocates without resetting placements or equations on resize',async({page})=>{
 await page.setViewportSize({width:844,height:390});await enter(page,8,11);
 await expect(page.locator('main')).toHaveAttribute('data-tray-rail','true');
 await page.locator('[data-anchor-part="B"]').click();await page.locator('[data-mount-id="P"]').focus();await page.keyboard.press('Enter');
 await expect(page.locator('[data-mount-id="P"]')).toHaveAttribute('data-mount-occupied','B');
 const text=await page.locator('[data-anchor-part="B"] .anchor-part-equation').textContent();
 const launch=(await page.locator('#launch').boundingBox())!;expect(launch.y+launch.height).toBeLessThanOrEqual(392);
 await page.setViewportSize({width:390,height:844});await expect(page.locator('main')).toHaveAttribute('data-tray-rail','false');
 await expect(page.locator('[data-mount-id="P"]')).toHaveAttribute('data-mount-occupied','B');
 await expect(page.locator('[data-anchor-part="B"] .anchor-part-equation')).toHaveText(text!);
 await page.setViewportSize({width:844,height:390});await expect(page.locator('main')).toHaveAttribute('data-tray-rail','true');await expect(page.locator('[data-mount-id="P"]')).toHaveAttribute('data-mount-occupied','B');
});
