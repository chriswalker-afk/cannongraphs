import {test,expect} from '@playwright/test';
import {enterNotebookLevel,openNotebook,checkAnswer} from './helpers/navigator';
import {openCannon,openFree,enterFree} from './helpers/programming';
test('Cadet solves six exact steps with progressive hints, returns to unchanged draft and launches an independent equation',async({page})=>{
 await page.setViewportSize({width:1366,height:768});await enterNotebookLevel(page,2,0);
 const plot=page.locator('[data-graph-plane]'),before=await plot.boundingBox();
 await openFree(page,'A');await page.locator('#equation-input').fill('x+1');
 await page.locator('#navigator-help').click();const book=page.locator('#linear-notebook');
 await expect(book).toBeVisible();await expect(book.locator('math')).toHaveCount(0);
 await page.locator('#linear-note-target').selectOption('exit');await expect(book.locator('[data-linear-page]')).toHaveAttribute('data-step','0');
 await expect(page.locator('[data-guide-label="run"]')).toHaveText('Δx = ?');await expect(page.locator('[data-guide-label="rise"]')).toHaveText('Δy = ?');
 await page.locator('#linear-note-answer').fill('8.0000000000000001');await page.locator('#linear-note-form button').click();await expect(page.locator('#linear-note-feedback')).toHaveAttribute('data-correct','false');
 await expect(page.locator('#linear-note-next')).toBeDisabled();
 for(let tier=1;tier<=5;tier++){
  await page.locator('#linear-note-hint').click();await expect(book.locator('[data-linear-page]')).toHaveAttribute('data-hint-tier',String(tier));
  if(tier===1)await expect(book.locator('[data-hint-maths] math')).toHaveCount(0);else if(tier<5)expect(await book.locator('[data-hint-maths] math').getAttribute('aria-label')).not.toMatch(/Δx equals 8$/);
 }
 await expect(book.locator('[data-hint-maths] math')).toHaveAttribute('aria-label',/Δx equals 8$/);
 await expect(page.locator('#linear-note-answer')).toHaveValue('8.0000000000000001');await checkAnswer(page,'16/2');
 await expect(page.locator('[data-guide-label="run"]')).toHaveText('Δx = 8');
 await checkAnswer(page,'4');await expect(book.locator('[data-linear-page]')).toHaveAttribute('data-step','2');
 await page.locator('#linear-note-answer').fill('2/4');await page.keyboard.press('Escape');
 await expect(book).toBeHidden();await expect(page.locator('#equation-input')).toHaveValue('x+1');await expect(page.locator('[data-gradient-triangle]')).toHaveCount(0);
 await page.locator('#navigator-help').click();await expect(page.locator('#linear-note-answer')).toHaveValue('2/4');
 await page.locator('#linear-note-back').click();await expect(page.locator('#linear-note-answer')).toHaveValue('4');await page.locator('#linear-note-next').click();
 await checkAnswer(page,'1/2');await checkAnswer(page,'0');await checkAnswer(page,'1');await checkAnswer(page,'5',false);
 await expect(book.locator('[data-note-complete]')).toBeVisible();await expect(book.locator('[data-note-equation] math')).toHaveAttribute('aria-label','y equals fraction 1 over 2 end fraction x');
 await page.locator('#linear-note-return').click();await expect(page.locator('#equation-input')).toHaveValue('x+1');
 expect((await plot.boundingBox())!.width).toBeCloseTo(before!.width,1);
 await page.locator('#equation-input').fill('x/2');await page.locator('#popup-done').click();await page.locator('#launch').click();
 await expect(page.locator('#resolution-heading')).toHaveText('Level complete!',{timeout:25000});
});
test('learner chooses decoy targets without route recommendations; switching cannon or restarting invalidates notebook',async({page})=>{
 await enterNotebookLevel(page,1,3);await openNotebook(page);
 const target=page.locator('#linear-note-target');expect(await target.locator('option').evaluateAll(n=>n.map(x=>({v:(x as HTMLOptionElement).value,text:x.textContent})))).toEqual([{v:'',text:'Select a marked point…'},{v:'B',text:'Cannon B (5, 6)'},{v:'exit',text:'Exit (10, 1)'}]);
 await target.selectOption('exit');await checkAnswer(page,'9');await page.locator('#linear-note-answer').fill('-1');
 await target.selectOption('B');await expect(page.locator('[data-linear-page]')).toHaveAttribute('data-step','0');await expect(page.locator('#linear-note-answer')).toHaveValue('');
 await checkAnswer(page,'4');await page.locator('#linear-note-return').click();await page.locator('#next-cannon').click();await page.locator('#navigator-help').click();
 await expect(target).toHaveValue('');await target.selectOption('A');await expect(page.locator('#linear-note-availability')).toContainText('Behind');await expect(page.locator('[data-linear-page]')).toBeHidden();await expect(page.locator('#linear-notebook math')).toHaveCount(0);
 await target.selectOption('exit');await checkAnswer(page,'5');await page.locator('#linear-note-return').click();await page.locator('#popup-done').click();await page.locator('#restart-level').click();
 await openNotebook(page,'A');await expect(target).toHaveValue('');
});
test('leftward flight uses signed changes and a genuinely fractional gradient',async({page})=>{
 await enterNotebookLevel(page,2,5);await openNotebook(page);
 await page.locator('#linear-note-target').selectOption('B');
 for(const a of ['-12','4','-1/3','11/3','1'])await checkAnswer(page,a);
 await checkAnswer(page,'5',false);await expect(page.locator('[data-note-equation] math')).toHaveAttribute('aria-label','y equals minus fraction 1 over 3 end fraction x plus fraction 11 over 3 end fraction');
 await page.locator('#linear-note-return').click();await expect(page.locator('#parameter-boxes [data-parameter="m"]')).toHaveValue('');
});
test('moving a Foundry destination invalidates stored notebook; locked mechanism has its own calculation',async({page})=>{
 await enterNotebookLevel(page,7,0);await openNotebook(page);
 const target=page.locator('#linear-note-target');await target.selectOption('B');await page.locator('#linear-note-answer').fill('4');
 await page.locator('#linear-note-return').click();await page.locator('#popup-done').click();
 const lift=page.locator('[data-lift-handle="B"]');await lift.focus();await page.keyboard.press('ArrowUp');
 await openNotebook(page);await expect(target).toHaveValue('');
 await page.locator('#linear-note-return').click();await page.locator('#next-cannon').click();await expect(page.locator('#navigator-help')).toBeVisible();await page.locator('#navigator-help').click();await expect(page.locator('[data-locked-constraint]')).toBeVisible();await expect(page.locator('#quadratic-constraint')).toBeHidden();
});
for(const mode of [1,2])test('Pilot/Ace never mount calculation help — mode '+mode,async({page})=>{
 await enterNotebookLevel(page,1,0,mode);await openCannon(page,'A');await expect(page.locator('#navigator-help')).toHaveCount(0);await expect(page.locator('#linear-notebook')).toHaveCount(0);
});
test('quadratic cannon requires an explicit constraint rather than exposing straight-line steps',async({page})=>{
 await enterNotebookLevel(page,3,0);await openCannon(page,'A');await expect(page.locator('#navigator-help')).toBeVisible();await page.locator('#navigator-help').click();await page.locator('#linear-note-target').selectOption('exit');await expect(page.locator('#quadratic-constraint')).toBeVisible();await expect(page.locator('[data-linear-page]')).toBeHidden();await expect(page.locator('#linear-notebook math')).toHaveCount(0);
});
test.describe('native touch notebook',()=>{
 test.use({hasTouch:true});
 test('mobile touch selection, hints, preserved draft, and resize leave the graph intact',async({page})=>{
  await page.setViewportSize({width:390,height:844});await enterNotebookLevel(page,1,0);const plot=page.locator('[data-graph-plane]'),before=await plot.boundingBox();
  await page.locator('#edit-cannons').tap();await page.locator('#navigator-help').tap();await expect(page.locator('#linear-notebook')).toHaveAttribute('data-dock','below');
  await page.locator('#linear-note-target').selectOption('exit');await page.locator('#linear-note-hint').tap();await page.locator('#linear-note-answer').fill('5');await page.locator('#linear-note-form button').tap();
  await page.locator('#linear-note-next').tap();await page.locator('#linear-note-answer').fill('5');
  const after=await plot.boundingBox();expect(after!.width).toBeCloseTo(before!.width,1);expect(after!.height).toBeCloseTo(before!.height,1);
  await page.setViewportSize({width:844,height:390});await expect(page.locator('#linear-note-answer')).toHaveValue('5');await page.locator('#linear-note-return').tap();
  await expect(page.locator('#cannon-popup')).toBeVisible();await expect(page.locator('#parameter-boxes [data-parameter="m"]')).toHaveValue('');
 });
});
