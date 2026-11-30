import {test,expect,type Page} from '@playwright/test';
import {enterNotebookLevel,openNotebook,checkAnswer} from './helpers/navigator';
import {openFree} from './helpers/programming';
async function choose(page:Page,kind:string,first:string,second?:string){
 await page.locator('#quadratic-kind').selectOption(kind);
 await page.locator('#quadratic-first').fill(first);
 if(second!==undefined)await page.locator('#quadratic-second').fill(second);
 await page.locator('#quadratic-constraint button').click();
}
test('learner chooses expanded constraint, requests exact hints and independently launches',async({page})=>{
 await page.setViewportSize({width:1366,height:768});await enterNotebookLevel(page,3,0);
 await openFree(page,'A');await page.locator('#equation-input').fill('2x^2');
 await page.locator('#navigator-help').click();await page.locator('#linear-note-target').selectOption('exit');
 await expect(page.locator('#quadratic-constraint')).toContainText('do not determine a unique quadratic');
 await choose(page,'leading','0');await expect(page.locator('#quadratic-status')).toContainText('nonzero');
 await choose(page,'leading','1');await expect(page.locator('[data-linear-page]')).toBeVisible();
 await page.locator('#linear-note-answer').fill('1');await page.locator('#linear-note-form button').click();await expect(page.locator('#linear-note-next')).toBeDisabled();
 for(let tier=1;tier<=5;tier++){
  await page.locator('#linear-note-hint').click();await expect(page.locator('[data-linear-page]')).toHaveAttribute('data-hint-tier',String(tier));
  if(tier===4)await expect(page.locator('[data-hint-maths] math')).toHaveAttribute('aria-label',/unknown$/);
 }
 await checkAnswer(page,'0');await checkAnswer(page,'0');
 await page.locator('#linear-note-answer').fill('1');await page.keyboard.press('Escape');await expect(page.locator('#equation-input')).toHaveValue('2x^2');
 await page.locator('#navigator-help').click();await expect(page.locator('#linear-note-answer')).toHaveValue('1');
 await checkAnswer(page,'1');await checkAnswer(page,'9',false);
 await expect(page.locator('[data-note-equation] math')).toHaveAttribute('aria-label','y equals x to the power 2');
 await page.locator('#linear-note-return').click();await expect(page.locator('#equation-input')).toHaveValue('2x^2');
 await page.locator('#equation-input').fill('x^2');await page.locator('#popup-done').click();await page.locator('#launch').click();await expect(page.locator('#resolution-heading')).toHaveText('Level complete!',{timeout:30000});
});
test('factorised and completed-square constraints can be rejected, corrected and changed without answer leakage',async({page})=>{
 await enterNotebookLevel(page,3,0);await openNotebook(page);await page.locator('#linear-note-target').selectOption('exit');
 await choose(page,'root','1');await expect(page.locator('#quadratic-status')).toContainText('contradicts');
 await choose(page,'roots','0','0');await checkAnswer(page,'1');await checkAnswer(page,'1');await checkAnswer(page,'9',false);
 await expect(page.locator('[data-note-equation] math')).toBeVisible();
 await page.locator('#quadratic-second').fill('2');await expect(page.locator('[data-linear-page]')).toBeHidden();await expect(page.locator('[data-note-equation] math')).toHaveCount(0);
 await choose(page,'vertex','1','1');await checkAnswer(page,'2');await checkAnswer(page,'1');await checkAnswer(page,'9',false);
 await expect(page.locator('[data-note-equation] math msup')).toHaveCount(1);
 await choose(page,'root','0');await checkAnswer(page,'1');await checkAnswer(page,'0');await checkAnswer(page,'1');await checkAnswer(page,'9',false);
 await expect(page.locator('[data-note-equation] math')).toBeVisible();
});
test('Foundry locked line checks a mismatched destination without moving or programming',async({page})=>{
 await enterNotebookLevel(page,7,0);await openNotebook(page,'B');
 await expect(page.locator('[data-locked-math] math')).toHaveAttribute('aria-label','f open bracket x close bracket equals x');
 await page.locator('#linear-note-target').selectOption('exit');
 await checkAnswer(page,'2');await checkAnswer(page,'5');await checkAnswer(page,'10',false);
 await expect(page.locator('[data-completion-title]')).toHaveText('Chosen point does not match.');
 await page.locator('#linear-note-return').click();await expect(page.locator('.lift-equation')).toHaveText('y = x + 2');
 await page.locator('#popup-done').click();await page.locator('[data-lift-handle="B"]').focus();await page.keyboard.press('ArrowUp');
 await openNotebook(page,'B');await expect(page.locator('#linear-note-target')).toHaveValue('');
 await page.locator('#linear-note-target').selectOption('exit');await expect(page.locator('#linear-note-answer')).toHaveValue('');
 await checkAnswer(page,'3');
});
test.describe('touch constraints and mounted salvage',()=>{
 test.use({hasTouch:true});
 test('learner-selected salvage mount, locked quadratic and geometry invalidation',async({page})=>{
  await page.setViewportSize({width:390,height:844});await enterNotebookLevel(page,8,6);
  await page.locator('[data-anchor-part="B"]').tap();await page.locator('[data-mount-id="P"]').tap();
  await openNotebook(page,'B');await page.locator('#linear-note-target').selectOption('exit');
  await page.locator('#linear-note-hint').tap();await page.locator('#linear-note-answer').fill('-8');await page.locator('#linear-note-form button').tap();await expect(page.locator('#linear-note-feedback')).toHaveAttribute('data-correct','true');
  await page.locator('#linear-note-next').tap();await checkAnswer(page,'2');await checkAnswer(page,'8',false);await expect(page.locator('[data-completion-title]')).toHaveText('Chosen point does not match.');
  await page.setViewportSize({width:844,height:390});
  await expect(page.locator('#linear-notebook')).toHaveAttribute('data-tray-dock','true');
  await expect(page.locator('#anchor-tray')).toHaveAttribute('inert','');
  await expect(page.locator('[data-completion-title]')).toHaveText('Chosen point does not match.');
  await page.locator('#linear-note-return').tap();await expect(page.locator('.anchor-equation')).toHaveText('y = -1/2x^2 + 6x - 8');
  await expect(page.locator('#anchor-tray')).not.toHaveAttribute('inert','');await expect(page.locator('#anchor-tray')).toBeVisible();
  await page.locator('#popup-done').tap();await page.locator('[data-anchor-part="B"]').tap();await page.locator('[data-mount-id="R"]').tap();
  await openNotebook(page,'B');await expect(page.locator('#linear-note-target')).toHaveValue('');await page.locator('#linear-note-target').selectOption('exit');
  await checkAnswer(page,'-13');await checkAnswer(page,'3');await checkAnswer(page,'3',false);await expect(page.locator('[data-completion-title]')).toHaveText('Chosen point matches!');
 });
});
