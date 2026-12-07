import './style.css';
import {browserWorkingPadStore,workingScope} from './game/workingPad';
import {mountWorkingPad} from './ui/workingPad';
import {firstFlightTutorial} from './levels/firstFlightTutorial';
import {browserTutorialStore,type TutorialIntro} from './game/firstFlightTutorial';
import {mountFirstFlightTutorial} from './ui/firstFlightTutorial';
import {mountLinearHelpNotebook} from './ui/linearHelpNotebook';
import {mountGameplayChrome} from './ui/gameplayChrome';
import {worldForLevel,levelPosition,nextLevel,worlds} from './levels/catalog';
import {browserCustomWorkshopStore,type CustomRun} from './game/customLevels';
import {mountCustomWorkshop} from './ui/customWorkshop';
import {mountCustomLibrary} from './ui/customLibrary';
import {mountScene} from './rendering/scene';
import {createPip,type PipSprite} from './rendering/pip';
import {mountCannonParameterEditor,type EditorMemory} from './ui/cannonParameterEditor';
import {popupPosition,foundryPopupWidth,foundryPopupPosition} from './ui/popupPosition';
import {cannonTypes} from './game/cannons';
import {mountPipQueue} from './ui/pipQueue';
import {simulateCannonTest,simulateRoute,routeLegs} from './engine/simulation/linearRoute';
import {reachedDestination,type AttemptResult} from './engine/simulation/linearAttempt';
import type {CannonEquation} from './engine/equations/advanced';
import {createLevelFlightPlan,getPlanEntry,editPlan,countReady,snapshotPlan,recordFlightEvidence,clearEvidence} from './game/flightPlan';
import type {Level} from './levels/schema';
import {liftDemos} from './levels/liftDemos';
import {anchorDemos} from './levels/anchorDemos';
import {initialSalvagePlan} from './levels/salvage';
import {moveAnchorInPlanning,canLaunchAnchorPuzzle} from './game/anchorPlacement';
import {mountAnchorTray} from './ui/anchorTray';
import {initialFoundryPlan} from './levels/foundry';
import {moveLiftInPlanning} from './game/movableCannons';
import {modeAttemptFeedback} from './game/modeFeedback';
import {modePolicy,modeBudget,modeObjective,type LearningMode} from './game/learningModes';
import {graphPreview} from './engine/trajectories/graphPreview';
import {createFeedbackHistory,recordAttemptFeedback} from './game/flightDiagnosis';
import {mountFlightHint} from './ui/flightHint';
import {flightEquationNotation} from './game/flightEquationNotation';
import {renderInlineEquation} from './ui/mathNotation';
import {createLevelState,canPlan,canLaunch,beginAttempt,finishAttempt,restartLevel,isTerminal,advanceCelebration,finishCelebration,type AttemptScope} from './game/levelState';
import {levelStars} from './game/scoring';
import {bankedGems} from './animations/gemTimeline';
import {mountHomeScreen} from './ui/homeScreen';
import {mountLevelSelection} from './ui/levelSelection';
import type {WorldCategory} from './game/levelSelection';
import {browserProgressStore,type ProgressUpdate} from './game/progressStore';
import {mountFlightLog} from './ui/flightLog';
import {getRecord,recordStars} from './game/progress';
import {earnedAchievementIds} from './game/achievements';
import {browserPipLookStore} from './game/pipLookStore';
import {cosmeticsForAchievement} from './game/pipCosmetics';
import {mountCreatureWorkshop} from './ui/creatureWorkshop';
import {browserCannonLookStore} from './game/cannonLookStore';
import {cannonRewardsForAchievement} from './game/cannonCosmetics';
import {mountCannonWorkshop} from './ui/cannonWorkshop';
import {browserAudioPlayback} from './audio/webAudio';
import {createAudioSettingsDialog} from './ui/audioSettings';
import type {MusicTheme} from './audio/music';
const app=document.querySelector<HTMLDivElement>('#app')!,progressStore=browserProgressStore(),lookStore=browserPipLookStore(),cannonStore=browserCannonLookStore();
const audio=browserAudioPlayback(),audioDialog=createAudioSettingsDialog(audio),tutorialStore=browserTutorialStore(),customStore=browserCustomWorkshopStore();
const workingStore=browserWorkingPadStore();
let cleanup:()=>void=()=>{};
function bindAudioButton(){const b=app.querySelector<HTMLButtonElement>('#sound-settings');return b?audioDialog.bind(b):()=>{};}
function addMenuAudio(){const top=app.querySelector<HTMLElement>('.selection-top'),end=top?.querySelector('.selection-top-end');if(!top||!end)return;const b=document.createElement('button');b.type='button';b.id='sound-settings';b.className='sound-settings workshop-sound-settings';b.textContent='♪ Off';end.replaceWith(b);top.classList.add('has-audio');addAudioCleanup();}
function addAudioCleanup(){const prior=cleanup,unbind=bindAudioButton();cleanup=()=>{unbind();prior();};}
let lastLevel:Level|undefined,lastMode:LearningMode='pilot';
// Full animation is the default on every device. A deliberate reduced-motion
// choice is retained during this page session, independently of OS settings.
let reducedOverride=false;
let focusView=false;
let worldCategory:WorldCategory='normal';
function showHome(focusPlay=false){
 cleanup();audio.setTheme('menu');const progress=progressStore.read();cleanup=mountHomeScreen(app,()=>showSelection(),focusPlay,{progress,persisted:progressStore.persisted(),onOpen:showFlightLog,look:lookStore.read(earnedAchievementIds(progress)),onWorkshop:showWorkshop,cannonLook:cannonStore.read(earnedAchievementIds(progress)),onCannonWorkshop:showCannonWorkshop,onLevelWorkshop:showCustomWorkshop,onCustomLibrary:()=>showCustomLibrary(),reducedMotion:reducedOverride});addAudioCleanup();
}
function showLiftDemos(){
 cleanup();audio.setTheme('menu');
 app.innerHTML='<main class="lift-demo-menu"><header><button type="button" id="lift-demo-back">← Worlds</button><h1>Broken Foundry</h1></header><p>Vertical translations · separate practice, no curriculum records.</p><h2>Flight tests</h2><div class="lift-demo-choices"></div></main>';
 const choices=app.querySelector<HTMLElement>('.lift-demo-choices')!;
 for(const demo of liftDemos){
  const card=document.createElement('section');const title=document.createElement('h2');title.textContent=demo.title;card.dataset.foundryLevel=demo.id;card.append(title);
  const description=document.createElement('p');description.textContent=demo.objective;card.append(description);
  for(const mode of ['cadet','pilot','ace'] as const){const button=document.createElement('button');button.type='button';button.textContent=modePolicy(mode).name;button.addEventListener('click',()=>mountLevel(demo,mode,undefined,undefined,true));card.append(button);}
  choices.append(card);
 }
 app.querySelector<HTMLButtonElement>('#lift-demo-back')!.onclick=()=>showSelection(false,'broken');
 cleanup=()=>{};
}
function showAnchorDemos(){
 cleanup();audio.setTheme('menu');worldCategory='broken';
 app.innerHTML='<main class="lift-demo-menu salvage-demo-menu"><header><button type="button" id="anchor-demo-back">← Worlds</button><h1>Salvage Yard flight tests</h1></header><p>Two experimental puzzles. These do not count towards the official world records.</p><div class="lift-demo-choices salvage-flight-tests"></div></main>';
 const choices=app.querySelector<HTMLElement>('.salvage-flight-tests')!;
 for(const demo of anchorDemos){
  const card=document.createElement('section');card.dataset.anchorDemo=demo.id;
  const title=document.createElement('h2');title.textContent=demo.title;card.append(title);
  const description=document.createElement('p');description.textContent=demo.objective;card.append(description);
  for(const mode of ['cadet','pilot','ace'] as const){const b=document.createElement('button');b.type='button';b.textContent=modePolicy(mode).name;b.onclick=()=>mountLevel(demo,mode,undefined,undefined,false,true);card.append(b);}
  choices.append(card);
 }
 app.querySelector<HTMLButtonElement>('#anchor-demo-back')!.onclick=()=>showSelection(false,'broken');
 cleanup=()=>{};
}
function showWorkshop(){cleanup();audio.setTheme('menu');cleanup=mountCreatureWorkshop(app,earnedAchievementIds(progressStore.read()),lookStore,()=>{showHome();app.querySelector<HTMLButtonElement>('#home-workshop')?.focus();});addMenuAudio();}
function showCannonWorkshop(){cleanup();audio.setTheme('menu');cleanup=mountCannonWorkshop(app,earnedAchievementIds(progressStore.read()),cannonStore,()=>{showHome();app.querySelector<HTMLButtonElement>('#home-cannon-workshop')?.focus();},()=>audio.play('fire'),()=>reducedOverride);addAudioCleanup();}
function showCustomWorkshop(){customStore.ensureActive();cleanup();audio.setTheme('menu');cleanup=mountCustomWorkshop(app,customStore,()=>showHome(true),test=>{mountLevel(test.level,'cadet',undefined,test);app.querySelector<HTMLButtonElement>('#level-menu')?.focus();},()=>showCustomLibrary(customStore.read().id??undefined));}
function showCustomLibrary(preferredId?:string,preferredMode?:LearningMode){
 cleanup();audio.setTheme('menu');cleanup=mountCustomLibrary(app,customStore,{preferredId,preferredMode,onHome:()=>showHome(true),onEdit:id=>{customStore.select(id);showCustomWorkshop();},onPlay:run=>{mountLevel(run.level,run.mode,undefined,run);app.querySelector<HTMLButtonElement>('#level-menu')?.focus();}});
}
function showFlightLog(){cleanup();audio.setTheme('menu');const progress=progressStore.read();cleanup=mountFlightLog(app,progress,progressStore.persisted(),()=>showHome(true));addMenuAudio();}
function showSelection(openCurrentWorld=false,category:WorldCategory=worldCategory){
 cleanup();audio.setTheme('menu');cleanup=mountLevelSelection(app,{bindAudio:audioDialog.bind,progress:progressStore.read(),preferredId:lastLevel?.id,preferredMode:lastMode,openCurrentWorld,preferredCategory:category,onCategoryChange:value=>{worldCategory=value;},...(new URLSearchParams(location.search).get('flight-tests')==='1'?{onLiftDemos:showLiftDemos,onAnchorDemos:showAnchorDemos}:{}),onHome:()=>showHome(true),onPlay:(level,mode)=>startLevel(level,mode)});
}
type TutorialReturn={level:Level;mode:LearningMode};
function startLevel(level:Level,mode:LearningMode,forceTutorial=false){
 const intro=level.id==='1-01',progress=intro?progressStore.read():undefined;
 const played=progress&&(['cadet','pilot','ace'] as const).some(m=>getRecord(progress,level.id,m));
 if(intro&&(forceTutorial||(!tutorialStore.seen()&&!played))){
  mountLevel(firstFlightTutorial,'cadet',{level,mode});app.querySelector<HTMLButtonElement>('#tutorial-continue')?.focus();
 }else{mountLevel(level,mode);app.querySelector<HTMLButtonElement>('#level-menu')?.focus();}
}
function mountLevel(level:Level,mode:LearningMode,tutorialReturn?:TutorialReturn,customRun?:CustomRun,liftDemo=false,anchorDemo=false){
 const authoredLevel=level,practiceDemo=liftDemo||anchorDemo,hasAnchors=!!level.anchorPuzzle;
 const theme=()=>audio.setTheme(level.world as MusicTheme);
 cleanup();theme();if(!customRun&&!practiceDemo){lastLevel=tutorialReturn?.level??level;lastMode=tutorialReturn?.mode??mode;worldCategory=lastLevel.world===7||lastLevel.anchorPuzzle?'broken':'normal';}
 const policy=modePolicy(mode),budget=modeBudget(mode,level),look=lookStore.read(earnedAchievementIds(progressStore.read())),cannonLook=cannonStore.read(earnedAchievementIds(progressStore.read()));
const feedbackMarkup=`<div id="flight-feedback" class="flight-feedback" hidden>
 ${tutorialReturn?'':'<svg id="feedback-pip" class="feedback-pip" viewBox="-.31 -.35 .62 .63" aria-hidden="true" focusable="false"></svg>'}
 <div class="feedback-bubble">
  <div class="feedback-copy">
   <div class="flight-summary" role="status" aria-label="Pip flight report">
    <p id="flight-result" class="flight-result"></p>
    <p id="last-attempt" class="last-attempt" hidden>
     <span id="last-attempt-label" class="last-attempt-label"></span>
     <strong id="last-attempt-equation"></strong>
     <small id="last-attempt-visibility" hidden>No curve in the grid</small>
    </p>
   </div>
   <aside id="flight-hint" class="flight-hint" aria-label="Mathematical feedback" hidden></aside>
  </div>
 </div>
</div>`;
const stageMarkup=`<section class="stage" aria-label="Game scene">
  <div id="level-resolution" class="level-resolution" role="region" aria-labelledby="resolution-heading" hidden><div class="resolution-icon" aria-hidden="true" id="resolution-icon"></div><h2 id="resolution-heading" tabindex="-1"></h2><div id="resolution-stars" class="resolution-stars" role="img" aria-label=""></div><p id="resolution-detail"></p><p id="resolution-gems" class="resolution-gems" hidden></p><p id="resolution-record" class="resolution-record" hidden></p><p id="resolution-achievements" class="resolution-achievements" hidden></p><div class="resolution-actions"><button id="replay-level" type="button"></button><button id="next-level" type="button" hidden>Next level →</button></div></div>
  ${tutorialReturn?'':feedbackMarkup}
 </section>`;
app.innerHTML=`<main class="game-screen"><header><div class="brand"><button class="brand-mark home-return" id="home-return" type="button" aria-label="Return to home" title="Return to home (leaves this run)"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 11 12 3l9 8M5.5 10v10h5v-6h3v6h5V10" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg></button><div><h1>Cannon Graphs!</h1><p id="world-label"></p><p id="level-objective" class="level-objective"></p></div></div><div id="pip-queue" class="pip-queue" role="group" aria-label="Pips ready"></div><button class="game-level-menu" id="level-menu" type="button" title="Choose levels (leaves this run)"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="3" width="7" height="7" rx="1.4" fill="currentColor"/><rect x="14" y="3" width="7" height="7" rx="1.4" fill="currentColor"/><rect x="3" y="14" width="7" height="7" rx="1.4" fill="currentColor"/><rect x="14" y="14" width="7" height="7" rx="1.4" fill="currentColor"/></svg><span>Levels</span></button><button class="sound-settings game-sound-settings" id="sound-settings" type="button" aria-label="Sound settings">♪ Off</button></header><div class="toolbar"><div id="inspect-info" role="status" tabindex="0" aria-label="Coordinate inspection">Click a cannon to program it. Hover or focus an object to inspect it.</div><button type="button" id="graph-preview" class="graph-preview-toggle" aria-pressed="false" hidden>Show graph</button><span id="gem-readout" class="gem-readout" role="status" hidden></span><button id="tutorial-help" class="motion-mode" type="button" hidden>Flight School tutorial</button><button id="motion-mode" class="motion-mode" type="button">Motion</button><div class="camera-tools" role="group" aria-label="View controls"><button id="pan-left" aria-label="Pan left" title="Pan left">←</button><button id="pan-up" aria-label="Pan up" title="Pan up">↑</button><button id="pan-down" aria-label="Pan down" title="Pan down">↓</button><button id="pan-right" aria-label="Pan right" title="Pan right">→</button><button id="zoom-out" aria-label="Zoom out" title="Zoom out">−</button><output id="zoom-readout">100%</output><button id="zoom-in" aria-label="Zoom in" title="Zoom in">+</button><button id="zoom-reset" aria-label="Reset view" title="Reset view">↺</button></div></div>${stageMarkup}<section id="cannon-popup" class="cannon-popup" role="dialog" aria-modal="false" aria-labelledby="popup-title" hidden><div class="popup-heading"><h2 id="popup-title" tabindex="0" title="Drag to move, or use the arrow keys"></h2><button type="button" id="popup-close" aria-label="Close cannon editor">×</button></div><div id="popup-editor"></div>
 <div id="cannon-test-actions" class="cannon-test-actions"${tutorialReturn?' hidden':''}>
  <button id="test-cannon" type="button" aria-describedby="cannon-test-cost" disabled>Test cannon</button>
  <small id="cannon-test-cost"${policy.unlimited?' hidden':''}>Misses cost 1 Pip</small>
 </div><div class="popup-nav"><button type="button" id="previous-cannon">← Previous cannon</button><button type="button" id="next-cannon">Next cannon →</button><button type="button" id="popup-done">Done ✓</button></div></section><footer class="planning-footer"><div class="planning-editor"><div class="program-summary"><button type="button" id="edit-cannons">Edit cannons</button><span id="plan-ready" role="status"></span><div class="halo-legend" aria-label="Cannon programming status"><span data-status="empty">Unprogrammed</span><span data-status="ready">Programmed</span><span data-status="revise">Failed</span><span data-status="tested">Successful</span></div></div>${tutorialReturn?feedbackMarkup:''}</div><div class="launch-panel"><button id="launch" class="launch" disabled>▶ Launch</button><button id="restart-level" class="restart-level" type="button">↺ Restart</button><small id="phase-label" aria-live="polite">Planning</small></div></footer></main>`;
const world=anchorDemo||customRun||liftDemo?worlds[level.world-1]:worldForLevel(lastLevel!.id)!,position=customRun||practiceDemo?{index:0,total:0}:levelPosition(lastLevel!.id)!,following=practiceDemo||customRun?undefined:tutorialReturn?.level??nextLevel(level.id);
app.querySelector('main')!.dataset.world=String(world.number);app.querySelector('main')!.dataset.mode=mode;
if(level.cannons.some(c=>c.lift))app.querySelector('main')!.dataset.hasLifts='true';
if(hasAnchors)app.querySelector('main')!.dataset.hasAnchors='true';
app.querySelector<HTMLElement>('#world-label')!.textContent=anchorDemo?'The Salvage Yard · '+level.title+' · '+policy.name:liftDemo?'Broken Foundry · '+level.title+' · '+policy.name:customRun?(customRun.kind==='test'?'Playtest · '+level.title+' · Free practice':'Custom level · '+level.title+' · '+policy.name):tutorialReturn?'Flight School tutorial · Free practice':world.name+' · '+position.index+' / '+position.total+' · '+policy.name+(level.world>=7?' · '+level.title:'');
if(tutorialReturn)app.querySelector('main')!.dataset.tutorial='true';
if(customRun)app.querySelector('main')!.dataset.customTest=customRun.kind;
app.querySelector<HTMLElement>('#level-objective')!.textContent=modeObjective(mode,level);
 const chrome=mountGameplayChrome(app.querySelector<HTMLElement>('main')!,focusView,value=>{focusView=value;});
const button=(id:string)=>document.querySelector<HTMLButtonElement>('#'+id)!;
const reducedMotion=()=>reducedOverride,motionButton=button('motion-mode');
function paintMotion(){const reduced=reducedMotion();app.querySelector('main')!.dataset.motion=reduced?'reduced':'full';motionButton.textContent=reduced?'Motion: reduced':'Motion: full';motionButton.title=reduced?'Enable full flight animations':'Use reduced motion';motionButton.setAttribute('aria-label',motionButton.title);}
paintMotion();
let repositionPopup=()=>{},refreshCoach=()=>{};
let linearHelp:ReturnType<typeof mountLinearHelpNotebook>|undefined;
let workingPad:ReturnType<typeof mountWorkingPad>|undefined;
const stage=app.querySelector<HTMLElement>('.stage')!;
const feedback=app.querySelector<HTMLElement>('#flight-feedback')!;
const feedbackPip=feedback.querySelector<SVGSVGElement>('#feedback-pip');
let speakingPip:PipSprite|undefined;
const scene=mountScene(stage,level,{in:button('zoom-in'),out:button('zoom-out'),reset:button('zoom-reset'),left:button('pan-left'),right:button('pan-right'),up:button('pan-up'),down:button('pan-down'),readout:document.querySelector('#zoom-readout')!,info:document.querySelector('#inspect-info')!,feedback:tutorialReturn?undefined:feedback,onCannonSelect:chooseCannon,onLiftMove:movePlatform,onAnchorSelect:id=>anchorTray?.chooseMount(id),onAnchorPartSelect:id=>anchorTray?.choosePart(id),mode,look,cannonLook,onSound:audio.play,budget,reducedMotion,onCoordinateStored:coordinate=>workingPad?.addCoordinate(coordinate),onCoordinateUse:coordinate=>workingPad?.useCoordinate(coordinate),onViewChange:()=>{repositionPopup();refreshCoach();linearHelp?.position();workingPad?.position();}});

const levelMenu=button('level-menu');levelMenu.setAttribute('aria-label',customRun?(customRun.kind==='test'?'Return to Level Workshop':'Return to Custom Levels'):'Choose levels; current level '+position.index+' of '+world.name+'. Leaves this run.');if(anchorDemo){levelMenu.querySelector('span')!.textContent='Salvage';levelMenu.setAttribute('aria-label','Return to Salvage Yard tests');levelMenu.title='Return to Salvage Yard tests';}if(liftDemo){levelMenu.querySelector('span')!.textContent='Foundry';levelMenu.setAttribute('aria-label','Return to Broken Foundry');levelMenu.title='Return to Broken Foundry';}if(customRun){levelMenu.querySelector('span')!.textContent=customRun.kind==='test'?'Workshop':'Custom levels';levelMenu.title=levelMenu.getAttribute('aria-label')!;}
const editorRoot=app.querySelector<HTMLElement>('#popup-editor')!,popup=app.querySelector<HTMLElement>('#cannon-popup')!,popupTitle=app.querySelector<HTMLElement>('#popup-title')!;
const previousCannon=button('previous-cannon'),nextCannon=button('next-cannon'),editCannons=button('edit-cannons'),testCannon=button('test-cannon'),planReady=app.querySelector<HTMLElement>('#plan-ready')!;
if(policy.unlimited)testCannon.removeAttribute('aria-describedby');
const mountedIds=()=>level.cannons.map(c=>c.id),memory=new Map<string,EditorMemory>();
 const freshPlan=()=>anchorDemo||!customRun&&level.world===8?initialSalvagePlan(level):liftDemo||!customRun&&level.world===7?initialFoundryPlan(level):createLevelFlightPlan(level);
let plan=freshPlan(),selected=level.startId,switching=false,previewOn=false;
 const scope=workingScope(customRun?'custom-'+customRun.kind:tutorialReturn?'tutorial':anchorDemo?'anchor-demo':liftDemo?'lift-demo':'campaign',customRun?.id??level.id,mode,customRun?String(customRun.revision)+':'+customRun.key:undefined);
 workingPad=mountWorkingPad(app.querySelector<HTMLElement>('main')!,{book:workingStore.book(scope),cannonIds:Array.from(new Set([...level.cannons.map(c=>c.id),...(level.anchorPuzzle?.inventory.map(c=>c.id)??[])])),initialCannon:selected,plotAspect:(level.bounds.maxX-level.bounds.minX)/(level.bounds.maxY-level.bounds.minY),onOpen:()=>linearHelp?.close(),onLayout:()=>repositionPopup()});
const previewButton=button('graph-preview');previewButton.hidden=!!tutorialReturn||!policy.preview;
function clearPreview(){previewOn=false;scene.setGraphPreview([]);previewButton.textContent='Show graph';previewButton.setAttribute('aria-pressed','false');}
let editor=mountCannonParameterEditor(editorRoot,level.cannons.find(c=>c.id===selected)!,level,mode,getPlanEntry(plan,selected)?.text??'',undefined,movePlatform);
function selectCannon(id:string,force=false){
 const c=level.cannons.find(c=>c.id===id);if(!c||(!force&&id===selected))return;
 clearPreview();switching=true;selected=id;workingPad?.followCannon(id);
 editor=mountCannonParameterEditor(editorRoot,c,level,mode,getPlanEntry(plan,id)?.text??'',memory.get(id),movePlatform);
 switching=false;
}
function movePlatform(id:string,y:number){
 if(!canPlan(state))return;
 try{
  const next=moveLiftInPlanning(level,plan,state,id,y);
  if(next.level===level)return;
  level=next.level;plan=next.plan;
  feedbackHistory=createFeedbackHistory();refreshAfterEdit();
  // Keep the chosen preview active; update its curve after moving the anchor.
  scene.setLevelGeometry(level);
  if(selected===id){editor.updateLift?.(level.cannons.find(c=>c.id===id)!);}
  if(previewOn){const equation=getPlanEntry(plan,selected)?.equation;if(equation)scene.setGraphPreview(graphPreview(equation,level.bounds));}
  sync();positionPopup();
 }catch(error){
  const info=app.querySelector<HTMLElement>('#inspect-info')!;
  info.textContent=error instanceof Error?error.message:'This platform position is unavailable.';
 }
}
function moveAnchor(id:string,mount:string|null):boolean{
 if(!canPlan(state))return false;
 const next=moveAnchorInPlanning(level,plan,state,id,mount);if(next.level===level)return true;
 const oldSelected=selected,wasPreview=previewOn,wasOpen=!popup.hidden;
 level=next.level;plan=next.plan;feedbackHistory=createFeedbackHistory();refreshAfterEdit();
 // A moved ordinary cannon needs a fresh editor bound to the new source;
 // preserve its draft and the user's chosen form. Recalculate locked text.
 const retained=level.cannons.some(c=>c.id===oldSelected);
 if(!retained||id!==oldSelected)closePopup();
 scene.setLevelGeometry(level);
 selectCannon(retained?oldSelected:level.startId,true);
 if(wasOpen&&retained&&id===oldSelected){popup.hidden=false;updatePopupHeading();}
 if(wasPreview&&retained){const equation=getPlanEntry(plan,selected)?.equation;if(equation)try{const paths=graphPreview(equation,level.bounds);if(paths.length){scene.setGraphPreview(paths);previewOn=true;previewButton.textContent='Hide graph';previewButton.setAttribute('aria-pressed','true');}}catch{clearPreview();}}
 sync();positionPopup();return true;
}
let manualPosition: {left:number; top:number} | undefined;
let drag: {id:number; offsetX:number; offsetY:number} | undefined;

function movePopup(left:number,top:number){
 const viewport=window.visualViewport;
 const x=viewport?.offsetLeft??0, y=viewport?.offsetTop??0;
 const size=popup.getBoundingClientRect();
 const rail=workingPad?.rail?stage.getBoundingClientRect():undefined;
 const minX=rail&&rail.width>=size.width?Math.max(x,rail.left):x;
 const right=rail&&rail.width>=size.width?Math.min(x+(viewport?.width??innerWidth)-size.width,rail.right-size.width):x+(viewport?.width??innerWidth)-size.width;
 const bottom=y+(viewport?.height??innerHeight)-size.height;
 manualPosition={left:Math.max(minX,Math.min(left,right)),top:Math.max(y,Math.min(top,bottom))};
 popup.style.left=manualPosition.left+'px';
 popup.style.top=manualPosition.top+'px';
}

popupTitle.onpointerdown=event=>{
 if(!event.isPrimary||event.button!==0)return;
 const rect=popup.getBoundingClientRect();
 drag={id:event.pointerId,offsetX:event.clientX-rect.left,offsetY:event.clientY-rect.top};
 popupTitle.setPointerCapture(event.pointerId);
 event.preventDefault();
};
popupTitle.onpointermove=event=>{
 if(drag?.id===event.pointerId)movePopup(event.clientX-drag.offsetX,event.clientY-drag.offsetY);
};
popupTitle.onlostpointercapture=()=>{drag=undefined;};
popupTitle.onkeydown=event=>{
 const delta:Record<string,[number,number]>={ArrowLeft:[-16,0],ArrowRight:[16,0],ArrowUp:[0,-16],ArrowDown:[0,16]};
 const step=delta[event.key];
 if(!step)return;
 event.preventDefault();
 event.stopPropagation();
 const rect=popup.getBoundingClientRect();
 movePopup(rect.left+step[0],rect.top+step[1]);
};

function positionPopup(){
 if(popup.hidden)return;
 const area=stage.getBoundingClientRect(),viewport=window.visualViewport;
 const vx=viewport?.offsetLeft??0,vy=viewport?.offsetTop??0,vw=viewport?.width??innerWidth,vh=viewport?.height??innerHeight;
 const margin=8,left=Math.max(vx+margin,area.left+margin),top=Math.max(vy+margin,area.top+margin);
 let right=Math.min(vx+vw-margin,area.right-margin),bottom=Math.min(vy+vh-margin,area.bottom-margin);
 if(!tutorialReturn&&!feedback.hidden){
  const bubble=feedback.getBoundingClientRect();
  if(stage.dataset.feedbackPlacement==='beside'&&bubble.left-margin-left>=220)right=Math.min(right,bubble.left-margin);
  if(stage.dataset.feedbackPlacement==='below'&&bubble.top-margin-top>=180)bottom=Math.min(bottom,bubble.top-margin);
 }
 const lessonPanel=app.querySelector<HTMLElement>('#tutorial-coach'),lessonBox=lessonPanel?.getBoundingClientRect();
 const docked=!!lessonBox&&(lessonBox.left>=area.right-2||lessonBox.top>=area.bottom-2)&&lessonBox.width>=245&&lessonBox.height>=180&&lessonBox.top>=vy-1&&lessonBox.bottom<=vy+vh+1;
 popup.dataset.rail=String(docked);
 if(lessonPanel){lessonPanel.inert=docked;lessonPanel.dataset.editorDocked=String(docked);}
 if(docked&&lessonBox){
  popup.style.width=lessonBox.width+'px';popup.style.height=lessonBox.height+'px';popup.style.maxHeight=lessonBox.height+'px';
  if(manualPosition){movePopup(manualPosition.left,manualPosition.top);return;}
  popup.style.left=lessonBox.left+'px';popup.style.top=lessonBox.top+'px';return;
 }
 popup.style.height='';
 const usable=bottom-top,box=usable>=180&&right-left>=220?{left,right,top,bottom}:{left:vx+margin,right:vx+vw-margin,top:vy+margin,bottom:vy+vh-margin};
 const graph=scene.graphRect(),locked=!!getPlanEntry(plan,selected)?.locked;
 popup.dataset.locked=String(locked);
 popup.style.width=(graph?foundryPopupWidth(box,graph,locked):Math.min(locked?302:435,Math.max(180,box.right-box.left)))+'px';
 popup.style.maxHeight=Math.max(120,box.bottom-box.top)+'px';
 if(manualPosition){movePopup(manualPosition.left,manualPosition.top);return;}
 const target=scene.cannonRect(selected)??{left:box.left,top:box.top,right:box.left,bottom:box.top},size=popup.getBoundingClientRect();
 const pos=graph?foundryPopupPosition(target,box,graph,scene.occupiedRects(),size.width,size.height):popupPosition(target,box,size.width,size.height);popup.style.left=pos.left+'px';popup.style.top=pos.top+'px';
}
repositionPopup=positionPopup;
function updatePopupHeading(){
 const c=level.cannons.find(c=>c.id===selected)!,ids=mountedIds(),index=ids.indexOf(selected);
 popupTitle.textContent='Cannon '+c.id+' · '+cannonTypes[c.type].label+' ('+(index+1)+'/'+ids.length+')';
 testCannon.textContent='Test cannon '+c.id;
 popup.style.setProperty('--popup-family',cannonTypes[c.type].color);previousCannon.disabled=index<=0;nextCannon.disabled=index>=ids.length-1;
}
function chooseCannon(id:string){
 if(!canPlan(state)||!mountedIds().includes(id))return;linearHelp?.close();anchorTray?.clearSelection();if(tutorialReturn)tutorialIntro='practice';selectCannon(id);scene.revealCannon(id);popup.hidden=false;updatePopupHeading();sync();positionPopup();editor.focus();
}
function closePopup(returnFocus=false){
 if(popup.hidden)return;manualPosition=undefined;drag=undefined;popup.hidden=true;popup.style.height='';popup.dataset.rail='false';
 const lessonPanel=app.querySelector<HTMLElement>('#tutorial-coach');if(lessonPanel){lessonPanel.inert=false;lessonPanel.dataset.editorDocked='false';}
 scene.setPlanningSelection(selected,canPlan(state),false);
 if(returnFocus)scene.focusCannon(selected);refreshCoach();
}
previousCannon.addEventListener('click',()=>{const ids=mountedIds(),id=ids[ids.indexOf(selected)-1];if(id)chooseCannon(id);});
nextCannon.addEventListener('click',()=>{const ids=mountedIds(),id=ids[ids.indexOf(selected)+1];if(id)chooseCannon(id);});
button('popup-close').addEventListener('click',()=>closePopup(true));button('popup-done').addEventListener('click',()=>closePopup(true));
editCannons.addEventListener('click',()=>chooseCannon(plan.find(e=>!e.equation&&!e.unplaced)?.id??selected));
popup.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closePopup(true);}});
stage.addEventListener('pointerdown',e=>{if(!(e.target as Element).closest('.flight-feedback,.coordinate-bubble,.coordinate-notes,[data-inspect],[data-lift-handle],[data-anchor-move],[data-mount-id]'))closePopup();});
const popupObserver=new ResizeObserver(positionPopup);popupObserver.observe(popup);
window.addEventListener('resize',positionPopup);window.addEventListener('scroll',positionPopup,true);window.visualViewport?.addEventListener('resize',positionPopup);window.visualViewport?.addEventListener('scroll',positionPopup);
const queue=mountPipQueue(app.querySelector<HTMLElement>('#pip-queue')!,budget,look);
const homeButton=button('home-return'),launchButton=button('launch'),restartButton=button('restart-level'),replay=button('replay-level'),advance=button('next-level');
const status=app.querySelector<HTMLElement>('#flight-result')!,phaseLabel=app.querySelector<HTMLElement>('#phase-label')!;
const lastAttempt=app.querySelector<HTMLElement>('#last-attempt')!,attemptLabel=app.querySelector<HTMLElement>('#last-attempt-label')!;
const attemptEquation=app.querySelector<HTMLElement>('#last-attempt-equation')!,attemptVisibility=app.querySelector<HTMLElement>('#last-attempt-visibility')!;
const resolution=app.querySelector<HTMLElement>('#level-resolution')!,heading=app.querySelector<HTMLElement>('#resolution-heading')!,detail=app.querySelector<HTMLElement>('#resolution-detail')!,icon=app.querySelector<HTMLElement>('#resolution-icon')!;
const stars=app.querySelector<HTMLElement>('#resolution-stars')!;
let state=createLevelState(budget,1,policy.unlimited),feedbackHistory=createFeedbackHistory(),liveGemCount=0;
const trayRoot=hasAnchors?document.createElement('section'):undefined;
if(trayRoot){trayRoot.id='anchor-tray';app.querySelector('.planning-editor')!.prepend(trayRoot);chrome.mountTray(trayRoot,(level.bounds.maxX-level.bounds.minX)/(level.bounds.maxY-level.bounds.minY));}
const anchorTray=trayRoot?mountAnchorTray(trayRoot,stage,{getLevel:()=>level,editable:()=>canPlan(state),mode,move:moveAnchor,highlight:scene.setAnchorSelection,onSelect:()=>closePopup()}):undefined;
let completion:ProgressUpdate|undefined,customSubmitted=false,customPassed=false,customResult:ReturnType<typeof customStore.completePlay>;
let tutorialIntro:TutorialIntro='aim';
function leaveTutorial(){if(!tutorialReturn||state.phase==='launching'||state.phase==='celebrating')return;tutorialStore.remember();mountLevel(tutorialReturn.level,tutorialReturn.mode);app.querySelector<HTMLButtonElement>('#level-menu')?.focus();}
const coach=tutorialReturn?mountFirstFlightTutorial(app.querySelector('main')!,()=>{tutorialIntro=tutorialIntro==='aim'?'coordinates':'practice';sync();if(tutorialIntro==='practice')scene.focusCannon('A');},()=>{if(canPlan(state)){closePopup();tutorialIntro=tutorialIntro==='coordinates'?'aim':'coordinates';sync();}},leaveTutorial,scene.setTutorialGuides,chooseCannon):undefined;
refreshCoach=()=>coach?.update({intro:tutorialIntro,state,plan,selected,popupOpen:!popup.hidden});
if(!tutorialReturn&&mode==='cadet')linearHelp=mountLinearHelpNotebook(app.querySelector('main')!,editorRoot,{mode,onOpen:()=>{workingPad?.collapse();closePopup();},onReturn:chooseCannon,guide:scene.setTutorialGuides,graphRect:scene.graphRect});
const tutorialHelp=button('tutorial-help');tutorialHelp.hidden=!!tutorialReturn||level.id!=='1-01';tutorialHelp.addEventListener('click',()=>{if(canPlan(state)||isTerminal(state))startLevel(level,mode,true);});
const recordText=app.querySelector<HTMLElement>('#resolution-record')!,achievementText=app.querySelector<HTMLElement>('#resolution-achievements')!;
function updateCompletion(){
 if(customRun){
  achievementText.hidden=true;
  if(state.phase==='success'&&!customSubmitted){
   customSubmitted=true;
   if(customRun.kind==='test')customPassed=customStore.completeTest(customRun,state,level);
   else customResult=customStore.completePlay(customRun,state,level);
  }
  recordText.hidden=state.phase!=='success'||!customResult;
  if(customResult&&state.phase==='success'){
   const rating=recordStars(customResult.record,level,mode);
   recordText.textContent=(customResult.improved?'New custom record! ':'Custom best retained. ')+(rating===null?'Practice complete':rating+'/3 best stars')+(customStore.library().persisted?' · Saved locally':' · Session only');
  }
  return;
 }
 if(tutorialReturn||practiceDemo){recordText.hidden=true;achievementText.hidden=true;return;}
 if(state.phase==='success'&&!completion){completion=progressStore.complete(authoredLevel,mode,state,level);audio.play(completion.unlocked.length?'achievement':'complete');}
 const update=state.phase==='success'?completion:undefined;
 recordText.hidden=!update;achievementText.hidden=!update?.unlocked.length;
 if(!update)return;
 const best=getRecord(update.after,level.id,mode),rating=recordStars(best,level,mode);
 recordText.textContent=(update.improved?'New record! ':'Best record retained. ')+(rating===null?'Practice complete':rating+'/3 best stars')+(update.persisted?' · Saved':' · Session only (not saved)');
 const newParts=update.unlocked.flatMap(a=>[...cosmeticsForAchievement(a.id),...cannonRewardsForAchievement(a.id)]).length;
 achievementText.textContent=update.unlocked.length?'✦ '+update.unlocked.map(a=>a.title).join(' · ')+(newParts?' · '+newParts+' workshop '+(newParts===1?'part':'parts')+' unlocked':''):'';
}
const gemTotal=level.gems?.length??0,gemReadout=app.querySelector<HTMLElement>('#gem-readout')!,gemResult=app.querySelector<HTMLElement>('#resolution-gems')!;
function updateGemReadout(){
 gemReadout.hidden=gemTotal===0;if(!gemTotal)return;
 const n=state.active?liveGemCount:bankedGems(state.lastResult).length;
 const text='◆ '+n+' / '+gemTotal+' gems';if(gemReadout.textContent!==text)gemReadout.textContent=text;
 gemReadout.title=state.active?'Provisional gems — reach the exit to keep them':'Optional gems; independent of stars';
}
const hintView=mountFlightHint(app.querySelector<HTMLElement>('#flight-hint')!);
function sync(){
 const editable=canPlan(state),terminal=isTerminal(state),success=state.phase==='success';
 updateCompletion();
 const ready=countReady(plan);
 if(!editable&&(document.activeElement===launchButton||document.activeElement===testCannon))stage.querySelector<SVGSVGElement>(':scope > svg')?.focus({preventScroll:true});
 if(!editable)closePopup();
 linearHelp?.update(level,selected,editable);
 const readyText=ready+' / '+plan.length+' programmed';if(planReady.textContent!==readyText)planReady.textContent=readyText;
 editCannons.disabled=!editable;scene.setPlanStatuses(plan);scene.setPlanningSelection(selected,editable,!popup.hidden);
 tutorialHelp.disabled=!editable&&!terminal;
 previewButton.disabled=!!tutorialReturn||!policy.preview||!editable||!editor.getDraft().equation;if(!editable&&previewOn)clearPreview();
 testCannon.disabled=!!tutorialReturn||!canLaunch(state)||!getPlanEntry(plan,selected)?.equation;
 launchButton.disabled=hasAnchors?!canLaunchAnchorPuzzle(level,plan,state):!canLaunch(state)||ready!==level.cannons.length;
 anchorTray?.update();
levelMenu.disabled=state.phase==='launching'||state.phase==='celebrating';homeButton.disabled=levelMenu.disabled;
 const relay=!tutorialReturn&&plan.length>1;
 launchButton.textContent=relay?'▶ Launch route':tutorialReturn&&state.phase==='retry'?'▶ Try again':'▶ Launch';
 editorRoot.querySelectorAll<HTMLInputElement|HTMLButtonElement|HTMLSelectElement>('input,button,select').forEach(e=>{e.disabled=!editable;});
 restartButton.disabled=state.phase==='launching'||state.phase==='celebrating';
 queue.update(state);scene.setWaitingCrew(state.waiting);motionButton.disabled=state.phase==='launching'||state.phase==='celebrating';updateGemReadout();
 const phaseText=state.active?.scope==='cannon'?'Testing '+state.active.result.cannonId+'…':
  ({planning:'Planning',launching:'Launching…',retry:'Adjust and retry',celebrating:'Rapid fire!',success:'Level complete',gameOver:'No Pips left'} as const)[state.phase];
 if(phaseLabel.textContent!==phaseText)phaseLabel.textContent=phaseText;
 resolution.hidden=!terminal;
 advance.hidden=!success||(!following&&!customRun&&!practiceDemo);
 advance.textContent=anchorDemo?(following?'Next puzzle →':'More puzzles →'):liftDemo?(following?'Next puzzle →':'More puzzles →'):customRun?(customRun.kind==='test'?'Return to workshop →':'Return to custom levels →'):tutorialReturn?'Start level 1 →':following&&following.world!==level.world?'Next world →':'Next level →';
 if(terminal){
  resolution.dataset.outcome=success?'success':'failure';
  icon.textContent=success?'✦':'↻';
  const rating=levelStars(state)??0;stars.hidden=policy.unlimited;
  stars.replaceChildren(...Array.from({length:3},(_,i)=>{const star=document.createElement('span');star.textContent='★';star.className=i<rating?'earned':'unearned';star.setAttribute('aria-hidden','true');return star;}));
  stars.setAttribute('aria-label',rating+' out of 3 stars');
  heading.textContent=success?(customRun?.kind==='test'?'Playtest complete!':tutorialReturn?'Tutorial complete!':'Level complete!'):'Out of Pips!';
  detail.textContent=success&&policy.unlimited?'Practice complete! '+state.saved+' Pips reached the exit after '+(state.failed+1)+' test '+(state.failed===0?'flight.':'flights.') :success
   ?state.saved+' of '+state.total+' Pips reached the exit!'+(state.failed?' '+state.failed+' unsuccessful '+(state.failed===1?'attempt.':'attempts.'):' Perfect first flight!')
   :'All '+state.total+' Pips have used their attempts. Try the level again with a revised equation.';
  gemResult.hidden=!success||!gemTotal;
  gemResult.textContent=success&&gemTotal?'◆ '+bankedGems(state.lastResult).length+' / '+gemTotal+' optional gems collected':'';
  if(tutorialReturn&&success){detail.textContent='All '+state.saved+' practice Pips arrived. Start the real level with a fresh crew.';tutorialStore.remember();}
  if(customRun?.kind==='test'&&success)detail.textContent=customPassed?'The current design has passed its playtest. Return to the workshop to confirm it.':'The flight finished, but the current design could not be verified. Return to the workshop and test again.';
  replay.textContent=tutorialReturn?'Practice again':success?'Play again':'Retry level';
 }
 refreshCoach();
}
function celebrate(){
 const batch=state.celebration;if(!batch)return;
 const id=batch.id;
 showStatus('success','Route verified! Here come the remaining Pips…');sync();
 const started=scene.playRapidFire(batch.result,batch.count,state.unlimited?state.saved:state.failed+state.saved,counts=>{
  const next=advanceCelebration(state,id,counts.dispatched,counts.arrived);if(next===state)return;
  state=next;status.textContent=state.saved+' of '+state.total+' Pips have reached the exit!';sync();
 },()=>{
  const next=finishCelebration(state,id);if(next===state)return;
  state=next;status.textContent=state.saved+' of '+state.total+' Pips reached the exit!';sync();heading.focus();
 });
 // This can only fail if the scene is unexpectedly out of sync. Never award unplayed arrivals.
 if(!started){
  state=createLevelState(state.total,state.nextAttemptId,state.unlimited);plan=clearEvidence(plan);feedbackHistory=createFeedbackHistory();hideStatus();scene.clearFlight();
  showStatus('failure','The level reset after an interrupted celebration. Launch again.');sync();chooseCannon(selected);
 }
}
function showStatus(outcome:'flying'|'success'|'failure',message:string){
 feedback.hidden=false;feedback.dataset.outcome=outcome;status.textContent=message;
 speakingPip?.setPose(outcome==='failure'?'disappointed':'excited');
 if(!tutorialReturn)scene.layoutFlightFeedback();
}
function hideStatus(){
 feedback.hidden=true;delete feedback.dataset.outcome;status.textContent='';
 lastAttempt.hidden=true;scene.setLastAttemptGraph([]);hintView.update(null);
 if(!tutorialReturn)scene.layoutFlightFeedback();
}
function refreshAfterEdit(){
 scene.clearFlight();
 if(tutorialReturn||feedback.dataset.outcome!=='failure')hideStatus();
}
function showFailedEquation(cannonId:string,launched:typeof plan){
 const entry=getPlanEntry(launched,cannonId);
 if(!entry?.equation)return;
 attemptLabel.textContent='Last attempt · Cannon '+cannonId;
 attemptEquation.replaceChildren(renderInlineEquation(flightEquationNotation(entry.equation,entry.text)));
 let paths:ReturnType<typeof graphPreview>=[];
 try{paths=graphPreview(entry.equation,level.bounds);}catch{/* The submitted equation can still be shown. */}
 scene.setLastAttemptGraph(paths);
 lastAttempt.dataset.plotted=String(paths.length>0);
 attemptVisibility.hidden=paths.length>0;
 lastAttempt.hidden=false;
}
function reset(keepEquation:boolean){
 const next=restartLevel(state);if(next===state)return;
 state=next;if(tutorialReturn)tutorialIntro='aim';theme();completion=undefined;customSubmitted=false;customPassed=false;customResult=undefined;clearPreview();feedbackHistory=createFeedbackHistory();scene.clearFlight();hideStatus();
 linearHelp?.reset();closePopup();if(!keepEquation){memory.clear();level=authoredLevel;scene.setLevelGeometry(level);}
 plan=keepEquation?clearEvidence(plan):freshPlan();selectCannon(level.startId,true);anchorTray?.clearSelection();
 sync();editCannons.focus();
}
editorRoot.addEventListener('equationchange',()=>{
 if(switching||!canPlan(state)||getPlanEntry(plan,selected)?.locked)return;
 memory.set(selected,editor.getMemory());
 const next=editPlan(plan,selected,editor.getDraft());if(next!==plan){plan=next;clearPreview();refreshAfterEdit();}sync();
});
previewButton.addEventListener('click',()=>{
 if(tutorialReturn||!policy.preview||!canPlan(state)||previewButton.disabled)return;
 if(previewOn){clearPreview();return;}
 const equation=getPlanEntry(plan,selected)?.equation;if(!equation)return;
 try{const paths=graphPreview(equation,level.bounds);scene.setGraphPreview(paths);if(!paths.length){previewButton.textContent='Graph outside view';return;}previewOn=true;previewButton.textContent='Hide graph';previewButton.setAttribute('aria-pressed','true');}catch{clearPreview();}
});
motionButton.addEventListener('click',()=>{if(motionButton.disabled)return;reducedOverride=!reducedMotion();paintMotion();});
levelMenu.addEventListener('click',()=>{if(!levelMenu.disabled){if(anchorDemo){showAnchorDemos();return;}if(liftDemo){showLiftDemos();return;}if(customRun){if(customRun.kind==='test'){customStore.select(customRun.id);showCustomWorkshop();}else showCustomLibrary(customRun.id,mode);}else showSelection(true);}});
homeButton.addEventListener('click',()=>{if(!homeButton.disabled)showHome(true);});
restartButton.addEventListener('click',()=>reset(false));
replay.addEventListener('click',()=>reset(!tutorialReturn));
advance.addEventListener('click',()=>{if(state.phase!=='success')return;if(anchorDemo){showAnchorDemos();return;}if(liftDemo){if(following)mountLevel(following,mode,undefined,undefined,true);else showLiftDemos();return;}if(customRun){if(customRun.kind==='test'){customStore.select(customRun.id);showCustomWorkshop();}else showCustomLibrary(customRun.id,mode);return;}if(following){if(tutorialReturn)leaveTutorial();else startLevel(following,mode);}});
function fly(result:AttemptResult,equations:ReadonlyMap<string,CannonEquation>,scope:AttemptScope){
 const launched=plan,next=beginAttempt(state,result,scope);
 if(!next.active||next===state)return;
 const id=next.active.id,cannonId=routeLegs(result).at(-1)!.cannonId;
 const passed=scope==='cannon'?reachedDestination(result):result.event.kind==='exit';
 scene.setWaitingCrew(next.waiting);
 if(!scene.playFlight(result,variant=>{
  const resolved=finishAttempt(state,id);if(resolved===state)return;
  state=resolved;if(state.phase==='gameOver')audio.play('gameover');plan=recordFlightEvidence(plan,launched,result);
  if(feedbackPip){
   feedbackPip.replaceChildren();
   speakingPip=createPip(feedbackPip,variant,look);
  }
  if(policy.hints&&!tutorialReturn){
   feedbackHistory=recordAttemptFeedback(feedbackHistory,id,level,result,equations,mode==='cadet'?2:1);
   hintView.update(feedbackHistory.latest);
  }
  if(scope==='cannon'&&passed){
   const destination=result.event.kind==='cannon'?'cannon '+result.event.cannonId:'the exit';
   showStatus('success','Cannon '+cannonId+' passed its test. I reached '+destination+' and returned to the queue.');
  }else{
   const prefix=scope==='cannon'&&mode!=='ace'?'Cannon '+cannonId+' — ':'';
   const cost=scope==='cannon'&&!policy.unlimited&&result.event.kind!=='misfire'?' One Pip used.':'';
   const retryMessage=state.phase==='retry'?(policy.unlimited?' Unlimited retries.':' '+state.waiting+(state.waiting===1?' Pip':' Pips')+' left.'):'';
   const gems=liveGemCount&&!passed?' Gems reset.':'';
   if(!passed&&!tutorialReturn)showFailedEquation(cannonId,launched);
   showStatus(passed?'success':'failure',prefix+modeAttemptFeedback(mode,result)+cost+retryMessage+gems);
  }
  sync();
  if(state.phase==='celebrating')celebrate();
  else{
   if(isTerminal(state))heading.focus();
   else{selectCannon(cannonId);sync();scene.focusCannon(selected);}
   if(!tutorialReturn)feedback.scrollIntoView({block:'nearest',behavior:'auto'});
  }
 },ids=>{if(state.active?.id===id){liveGemCount=ids.length;updateGemReadout();}})){
  scene.setWaitingCrew(state.waiting);
  return;
 }
 state=next;liveGemCount=0;hideStatus();
 if(tutorialReturn)showStatus('flying','Here we go!');
 sync();
 const rect=stage.getBoundingClientRect();
 if(rect.top<0||rect.bottom>window.innerHeight)stage.scrollIntoView({block:'nearest',behavior:'auto'});
}
testCannon.addEventListener('click',()=>{
 if(testCannon.disabled)return;
 const entry=getPlanEntry(plan,selected);
 if(!entry?.equation)return;
 fly(simulateCannonTest(level,selected,entry.equation),new Map([[selected,entry.equation]]),'cannon');
});
launchButton.addEventListener('click',()=>{
 if(!canLaunch(state)||hasAnchors&&!canLaunchAnchorPuzzle(level,plan,state))return;
 const equations=snapshotPlan(plan);if(!equations)return;
 fly(simulateRoute(level,equations),equations,'route');
});
sync();

cleanup=()=>{popupObserver.disconnect();window.removeEventListener('resize',positionPopup);window.removeEventListener('scroll',positionPopup,true);window.visualViewport?.removeEventListener('resize',positionPopup);window.visualViewport?.removeEventListener('scroll',positionPopup);linearHelp?.destroy();workingPad?.destroy();chrome.destroy();anchorTray?.destroy();scene.destroy();};addAudioCleanup();
}
showHome();
