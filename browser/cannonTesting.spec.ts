import {test,expect,type Page} from '@playwright/test';
import {enterFree,openCannon,openFree} from './helpers/programming';
import {defaultPipLook,pipArtColours} from '../src/game/pipCosmetics';

async function enterLevel(page:Page,world:number,mode:number,index:number){
 await page.goto('/');
 await page.locator('#home-play').click();
 await page.locator('[data-world-number="'+world+'"]').click();
 await page.locator('.mode-card').nth(mode).click();
 await page.locator('.level-number').nth(index).click();
 await page.locator('.selection-play').click();
 await page.getByRole('button',{name:'Use reduced motion'}).click();
}

const cannon=(page:Page,id:string)=>page.locator('.cannon-target[data-inspect="'+id+'"]');
const dottedGraph=(page:Page)=>page.locator('[data-layer="last-attempt"] path[stroke="#a12531"]').first();

test('a relay cannon can be tested first and only failed flights use a Pip',async({page})=>{
 await enterLevel(page,1,1,3);
 const input=page.locator('#equation-input'),testButton=page.getByRole('button',{name:'Test cannon B'});
 const feedback=page.locator('#flight-result'),equation=page.locator('#last-attempt-equation math'),queue=page.locator('#pip-queue');
 const launch=page.getByRole('button',{name:'▶ Launch route',exact:true});
 await openFree(page,'B');
 await expect(testButton).toBeDisabled();
 await input.fill('x²');await expect(testButton).toBeDisabled();
 await input.fill('x');await expect(testButton).toBeEnabled();
 await page.getByRole('button',{name:'Use boxes',exact:true}).click();
 await expect(page.locator('[data-parameter="m"]')).toHaveValue('1');
 await expect(page.locator('[data-parameter="c"]')).toHaveValue('0');
 await expect(testButton).toHaveAccessibleDescription('Misses cost 1 Pip');
 await expect(launch).toBeDisabled();
 await testButton.press('Enter');
 await expect(feedback).toContainText('Misfire');
 await expect(queue).toContainText('4 waiting');
 await expect(cannon(page,'B')).toHaveAttribute('data-status','revise');
 await expect(cannon(page,'A')).toHaveAttribute('data-status','empty');
 await expect(page.locator('#last-attempt-label')).toHaveText('Last attempt · Cannon B');
 await expect(equation).toHaveText('y=x');
 await expect(equation).toHaveAccessibleName('y equals x');
 await expect(dottedGraph(page)).toHaveAttribute('stroke-dasharray','0.5 6');
 const failedPath=await dottedGraph(page).getAttribute('d');
 await openFree(page,'B');await input.fill('11-x');
 await expect(equation).toHaveAccessibleName('y equals x');
 await expect(dottedGraph(page)).toHaveAttribute('d',failedPath!);
 await testButton.click();
 await expect(feedback).toContainText('reached the exit and returned to the queue');
 await expect(page.locator('#feedback-pip .pip-body > path').first()).toHaveAttribute('fill',pipArtColours(defaultPipLook,1).fur);
 await expect(queue).toContainText('4 waiting');
 await expect(cannon(page,'B')).toHaveAttribute('data-status','tested');
 await expect(cannon(page,'A')).toHaveAttribute('data-status','empty');
 await expect(page.locator('#last-attempt')).toBeHidden();
 await expect(dottedGraph(page)).toHaveCount(0);
 await expect(page.locator('#level-resolution')).toBeHidden();
 await expect(launch).toBeDisabled();

 await openFree(page,'A');await input.fill('x+1');
 await page.getByRole('button',{name:'Test cannon A'}).click();
 await expect(feedback).toContainText('reached cannon B');
 await expect(queue).toContainText('4 waiting');
 await expect(cannon(page,'A')).toHaveAttribute('data-status','tested');

 await enterFree(page,'y = (1)*x+(2)','B');
 await launch.click();
 await expect(feedback).toContainText('Cannon B');
 await expect(equation).toHaveText('y=x+2');
 await expect(queue).toContainText('3 waiting');
 await expect(cannon(page,'A')).toHaveAttribute('data-status','tested');
 await expect(cannon(page,'B')).toHaveAttribute('data-status','revise');
 await enterFree(page,'11-x','B');await launch.click();
 await expect(page.locator('#resolution-heading')).toHaveText('Level complete!');
 await expect(page.locator('#resolution-stars')).toHaveAttribute('aria-label','2 out of 3 stars');
 await expect(dottedGraph(page)).toHaveCount(0);
});

test('the fired Pip reports the failed equation inside the scene without covering the grid',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await enterLevel(page,3,2,0);
 await openFree(page,'A');
 await page.locator('#equation-input').fill('x²/2 + 1');
 const testButton=page.getByRole('button',{name:'Test cannon A'});
 await testButton.click();
 const panel=page.locator('.stage > #flight-feedback');
 const equation=panel.locator('#last-attempt-equation math');
 await expect(equation).toHaveAccessibleName('y equals fraction 1 over 2 end fraction x to the power 2 plus 1');
 await expect(equation.locator('mfrac')).toBeVisible();
 await expect(equation.locator('msup')).toBeVisible();
 await expect(panel.locator('#feedback-pip .pip-body')).toBeVisible();
 await expect(page.locator('#flight-hint')).toBeHidden();
 await expect(page.locator('#graph-preview')).toBeHidden();
 await expect(dottedGraph(page)).toBeVisible();
 for(const viewport of [{width:390,height:844},{width:844,height:390},{width:320,height:568}]){
  await page.setViewportSize(viewport);
  await expect(page.locator('.stage')).toHaveAttribute('data-feedback-placement',viewport.width>=660?'beside':'below');
  await panel.scrollIntoViewIfNeeded();
  await expect(panel).toBeInViewport();
  const sceneBox=(await page.locator('.stage').boundingBox())!,feedbackBox=(await panel.boundingBox())!;
  expect(feedbackBox.x).toBeGreaterThanOrEqual(sceneBox.x);
  expect(feedbackBox.y).toBeGreaterThanOrEqual(sceneBox.y);
  expect(feedbackBox.x+feedbackBox.width).toBeLessThanOrEqual(sceneBox.x+sceneBox.width);
  expect(feedbackBox.y+feedbackBox.height).toBeLessThanOrEqual(sceneBox.y+sceneBox.height);
  for(const element of [page.locator('[data-graph-plane]'),page.locator('.stage > svg').getByText('x',{exact:true}),cannon(page,'A'),page.locator('[data-inspect="exit"]')]){
   const box=(await element.boundingBox())!;
   const clear=box.x+box.width<=feedbackBox.x||box.y+box.height<=feedbackBox.y;
   expect(clear).toBe(true);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
 }
 for(const waiting of [1,0]){
  await openCannon(page,'A');await testButton.click();
  await expect(page.locator('#flight-result')).toContainText('Misfire');
  await expect(page.locator('#pip-queue')).toContainText(waiting+' waiting');
 }
 await expect(page.locator('#resolution-heading')).toHaveText('Out of Pips!');
 await page.locator('#replay-level').click();
 await expect(panel).toBeHidden();
 await expect(dottedGraph(page)).toHaveCount(0);
 await expect(page.locator('#pip-queue')).toContainText('3 waiting');
});
