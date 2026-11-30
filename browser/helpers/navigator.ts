import {expect,type Page} from '@playwright/test';
import {worlds} from '../../src/levels/catalog';
import {bypassTutorial} from './tutorial';
import {openCannon} from './programming';
export async function enterNotebookLevel(page:Page,world:number,level:number,mode=0){
 await bypassTutorial(page);await page.goto('/');await page.locator('#home-play').click();
 if(world>=7)await page.getByRole('button',{name:'Broken cannons',exact:true}).click();
 await page.locator('[data-world-number="'+world+'"]').click();await page.locator('.mode-card').nth(mode).click();
 await page.locator('[data-level-id="'+worlds[world-1].levels[level].id+'"]').click();await page.locator('.selection-play').click();
}
export async function openNotebook(page:Page,id='A'){
 await openCannon(page,id);await page.locator('#navigator-help').click();await expect(page.locator('#linear-notebook')).toBeVisible();await expect(page.locator('#cannon-popup')).toBeHidden();
}
export async function checkAnswer(page:Page,value:string,advance=true){
 await page.locator('#linear-note-answer').fill(value);await page.locator('#linear-note-form button').click();
 await expect(page.locator('#linear-note-feedback')).toHaveAttribute('data-correct','true');
 if(advance)await page.locator('#linear-note-next').click();
}
