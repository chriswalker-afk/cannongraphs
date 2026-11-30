import type {Level} from '../levels/schema';
import type {LearningMode} from '../game/learningModes';
import type {CoordinateGuide,TutorialVisual} from '../game/firstFlightTutorial';
import {notebookDestinations,notebookGeometryKey,linearCalculation,newNotebookDraft,editNotebookAnswer,checkNotebookAnswer,notebookPage,notebookHint,notebookComplete,helpTitles,helpPrompts,helpFields,hintNames,hintFor,exactText,checkedEquation,type NotebookDraft,type NotebookDestination,type LinearCalculation} from '../game/linearHelp';
import {canUseCalculationNotebook,lockedShapeText,lockedShapeMath,lockedCalculation,quadraticCalculation,constraintFromInput,shapeHint,type ConstraintKind,type ShapeCalculation} from '../game/shapeNotebook';
import {renderMathWorking} from './mathNotation';
import {createNavigatorPip} from '../rendering/navigatorPip';
interface Options{
 readonly mode:LearningMode;
 readonly onOpen:()=>void;
 readonly onReturn:(id:string)=>void;
 readonly guide:(items:readonly CoordinateGuide[],visual:TutorialVisual)=>void;
 readonly graphRect:()=>{left:number;right:number;top:number;bottom:number}|undefined;
}
export function mountLinearHelpNotebook(main:HTMLElement,editorRoot:HTMLElement,options:Options){
 const button=document.createElement('button');button.type='button';button.id='navigator-help';button.className='navigator-help-button';button.hidden=true;
 button.textContent='Navigator’s notebook';button.setAttribute('aria-controls','linear-notebook');
 editorRoot.before(button);
 const panel=document.createElement('section');panel.id='linear-notebook';panel.className='linear-notebook navigator-cabin';panel.hidden=true;panel.setAttribute('role','region');panel.setAttribute('aria-labelledby','linear-notebook-title');
 panel.innerHTML='<div class="linear-notebook-header"><div data-notebook-portrait></div><div><h2 id="linear-notebook-title" tabindex="-1">Navigator Pip</h2><p>Flight notebook · Cadet</p></div><button type="button" id="linear-note-close" aria-label="Close notebook and return to cannon editor">×</button></div><div class="linear-notebook-body"><section class="navigator-dialogue"><p data-note-source></p><label for="linear-note-target">Choose your destination</label><select id="linear-note-target"><option value="">Select a marked point…</option></select><p id="linear-note-availability" role="status"></p><section data-locked-constraint hidden><p>Fixed shape (read-only). Changing the mount changes only the constant c.</p><div class="tutorial-maths" data-locked-math></div></section><form id="quadratic-constraint" hidden><p>Two distinct points alone do not determine a unique quadratic. Choose a form and supply an independent constraint.</p><label for="quadratic-kind">Your form and extra constraint</label><select id="quadratic-kind"><option value="">Choose a form…</option><option value="leading">Expanded — leading coefficient</option><option value="root">Factorised — one known root</option><option value="roots">Factorised — two known roots</option><option value="vertex">Completed square — turning point</option></select><div data-constraint-fields hidden><label for="quadratic-first" data-constraint-first></label><input id="quadratic-first" maxlength="120" autocomplete="off" spellcheck="false"><div data-constraint-second-wrap hidden><label for="quadratic-second" data-constraint-second></label><input id="quadratic-second" maxlength="120" autocomplete="off" spellcheck="false"></div><button type="submit">Use my constraint</button></div><p id="quadratic-status" role="status"></p></form></section><section class="flight-notebook" data-linear-page hidden><div class="notebook-heading">Flight calculations <span data-note-progress></span></div><h3 data-note-title></h3><p data-note-prompt></p><form id="linear-note-form"><label for="linear-note-answer" data-note-field></label><div class="linear-note-answer-row"><input id="linear-note-answer" type="text" maxlength="120" autocomplete="off" spellcheck="false" inputmode="text" aria-describedby="linear-note-feedback"><button type="submit">Check</button></div></form><p id="linear-note-feedback" role="status" aria-live="polite"></p><div class="linear-note-hints"><button type="button" id="linear-note-hint">Ask for a hint</button><span data-hint-label></span></div><p data-hint-text hidden></p><div class="tutorial-maths" data-hint-maths hidden></div><section data-note-complete hidden><h3 data-completion-title>Both points checked!</h3><div class="tutorial-maths" data-note-equation></div><p data-completion-message>Enter this equation yourself in the cannon editor. Matching two points does not guarantee a safe flight.</p></section></section></div><nav class="linear-note-nav" aria-label="Notebook pages"><button type="button" id="linear-note-back" disabled>← Back</button><button type="button" id="linear-note-next" disabled>Next →</button><button type="button" id="linear-note-return">Return to cannon</button></nav>';
 main.after(panel);
 const portrait=createNavigatorPip();panel.querySelector('[data-notebook-portrait]')!.append(portrait.svg);
 const q=<T extends HTMLElement=HTMLElement>(selector:string)=>panel.querySelector<T>(selector)!;
 const target=q<HTMLSelectElement>('#linear-note-target'),input=q<HTMLInputElement>('#linear-note-answer'),next=q<HTMLButtonElement>('#linear-note-next'),back=q<HTMLButtonElement>('#linear-note-back'),hint=q<HTMLButtonElement>('#linear-note-hint'),page=q('[data-linear-page]'),body=q('.linear-notebook-body'),feedback=q('#linear-note-feedback'),form=q<HTMLFormElement>('#linear-note-form'),math=q('[data-hint-maths]');
 let level:Level|undefined,sourceId='',key='',available=false,opened=false,draft:NotebookDraft=newNotebookDraft(),destinations:readonly NotebookDestination[]=[];
 const constraints=q<HTMLFormElement>('#quadratic-constraint'),kind=q<HTMLSelectElement>('#quadratic-kind'),first=q<HTMLInputElement>('#quadratic-first'),second=q<HTMLInputElement>('#quadratic-second'),constraintStatus=q('#quadratic-status');
 let chosenShape:ShapeCalculation|undefined,constraintMessage='';
 function clearConstraint(resetFields:boolean){
  chosenShape=undefined;constraintMessage='';draft=newNotebookDraft(draft.target);
  if(resetFields){kind.value='';first.value='';second.value='';}
 }
 function constraintFields(){
  const k=kind.value;q('[data-constraint-fields]').hidden=!k;
  q('[data-constraint-second-wrap]').hidden=k!=='roots'&&k!=='vertex';
  q('[data-constraint-first]').textContent=k==='leading'?'Leading coefficient a':k==='vertex'?'Turning point x-coordinate h':'Known root r';
  q('[data-constraint-second]').textContent=k==='vertex'?'Turning point y-coordinate k':'Second root s';
 }
 const source=()=>level?.cannons.find(c=>c.id===sourceId);
 const destination=()=>destinations.find(d=>d.id===draft.target&&!d.unavailable);
 const lock=()=>level&&source()?lockedShapeText(level,source()!):undefined;
 const calculation=():LinearCalculation|ShapeCalculation|undefined=>{
  const s=source(),d=destination(),shape=lock();if(!s||!d)return;
  if(shape){const result=lockedCalculation(s,d.point,shape);return result.ok?result.calculation:undefined;}
  return s.type==='quadratic'?chosenShape:linearCalculation(s.position,d.point);
 };
 const coord=(p:{x:number;y:number})=>'('+String(p.x).replace('-','−')+', '+String(p.y).replace('-','−')+')';
 function guides(){
  const s=source(),d=destination(),calc=calculation();if(!opened||!s||!d){options.guide([],{kind:'markers'});return;}
  const known=(i:number)=>!!draft.answers[i]&&(draft.answers[i].correct||draft.answers[i].tier===5);
  const line=!!calc&&!('steps' in calc);
  options.guide([{id:s.id,point:s.position,label:s.id+' '+coord(s.position)},{id:d.id==='exit'?'Exit':d.id,point:d.point,label:(d.id==='exit'?'Exit':d.id)+' '+coord(d.point)}],{kind:line&&draft.page<=2?'triangle':'markers',showValues:false,deltaX:line&&known(0)?exactText(calc.expected[0]):'?',deltaY:line&&known(1)?exactText(calc.expected[1]):'?'});
 }
 function paint(){
  if(!opened)return;
  const s=source();q('[data-note-source]').textContent=s?'Start at cannon '+s.id+' '+coord(s.position)+'. Choose the point YOU want to reach.':'';
  const d=destination(),calc=calculation(),shape=lock(),extended=calc&&'steps' in calc?calc:undefined;
  const rejected=destinations.find(t=>t.id===target.value&&t.unavailable);
  q('#linear-note-availability').textContent=rejected?.unavailable??(d?'Destination selected. No route has been checked.':'Choose any available marked destination.');
  const lockSection=q('[data-locked-constraint]');lockSection.hidden=!shape;
  q('[data-locked-math]').replaceChildren(...(s&&shape?[renderMathWorking([lockedShapeMath(s,shape)])]:[]));
  constraints.hidden=!d||s?.type!=='quadratic'||!!shape;
  constraintFields();constraintStatus.textContent=constraintMessage;
  page.hidden=!calc;
  back.disabled=!calc||draft.page===0;next.disabled=!calc||!draft.answers[draft.page].correct||draft.page===draft.answers.length-1;
  if(calc){
   const a=draft.answers[draft.page],st=extended?.steps[draft.page],h=st?shapeHint(st,a.tier):hintFor(calc as LinearCalculation,draft.page,a.tier),complete=notebookComplete(draft);
   page.dataset.step=String(draft.page);page.dataset.hintTier=String(a.tier);
   q('[data-note-progress]').textContent=(draft.page+1)+' / '+draft.answers.length;q('[data-note-title]').textContent=st?.title??helpTitles[draft.page];q('[data-note-prompt]').textContent=st?.prompt??helpPrompts[draft.page];q('[data-note-field]').textContent=st?.field??helpFields[draft.page];
   if(input.value!==a.text)input.value=a.text;
   input.setAttribute('aria-invalid',String(!!a.feedback&&!a.correct));feedback.textContent=a.feedback;feedback.dataset.correct=String(a.correct);
   hint.disabled=a.tier===5;hint.textContent=a.tier===0?'Ask for a hint':a.tier===5?'Worked step shown':'More help';
   q('[data-hint-label]').textContent=hintNames[a.tier];
   q('[data-hint-text]').textContent=h.text;q('[data-hint-text]').hidden=!h.text;
   math.replaceChildren(...(h.maths.length?[renderMathWorking(h.maths)]:[]));math.hidden=!h.maths.length;
   q('[data-note-complete]').hidden=!complete;
   q('[data-completion-title]').textContent=complete&&extended?.locked?(extended.matches?'Chosen point matches!':'Chosen point does not match.'):'Both points checked!';
   q('[data-completion-message]').textContent=extended?.locked?'The fixed coefficients have not changed. No cannon has been moved. A matching height is not a clearance or route check.':'Enter this equation yourself in the cannon editor. Matching two points does not guarantee a safe flight.';
   q('[data-note-equation]').replaceChildren(...(complete?[renderMathWorking([extended?.equation??checkedEquation(calc as LinearCalculation)])]:[]));
  }else{
   // Remove maths and accessible names when a target is not selected.
   input.value='';feedback.textContent='';feedback.removeAttribute('data-correct');math.replaceChildren();math.hidden=true;q('[data-hint-text]').textContent='';q('[data-hint-text]').hidden=true;q('[data-note-equation]').replaceChildren();q('[data-note-complete]').hidden=true;q('[data-note-progress]').textContent='';q('[data-note-title]').textContent='';q('[data-note-prompt]').textContent='';q('[data-note-field]').textContent='';
  }
  guides();position();
 }
 let coveredTray:HTMLElement|undefined,priorTrayInert=false;
 function coverTray(tray?:HTMLElement){
  if(coveredTray===tray)return;
  if(coveredTray){coveredTray.inert=priorTrayInert;delete coveredTray.dataset.notebookCovered;}
  coveredTray=tray;
  if(tray){priorTrayInert=tray.inert;tray.inert=true;tray.dataset.notebookCovered='true';}
 }
 function position(){
  if(!opened)return;
  // A portrait document may be scrolled to its below-plot notebook. Reset
  // that scroll before measuring a newly available landscape rail.
  if(panel.dataset.dock==='below'&&(window.visualViewport?.width??innerWidth)>=780&&window.scrollY>0)window.scrollTo({top:0,behavior:'instant'});
  const graph=options.graphRect();if(!graph)return;
  const stage=main.querySelector('.stage')!.getBoundingClientRect(),v=window.visualViewport;
  const vx=v?.offsetLeft??0,vy=v?.offsetTop??0,vw=v?.width??innerWidth,vh=v?.height??innerHeight;
  const left=Math.max(stage.left+5,vx+5),right=Math.min(stage.right-5,vx+vw-5),top=Math.max(stage.top+5,vy+5),bottom=Math.min(stage.bottom-5,vy+vh-5);
  // Coordinate callouts may intentionally extend outside the plotted plane.
  // Reserve their actual painted bounds as well as the axes before docking.
  const labels=Array.from(main.querySelectorAll('[data-guide-label-box],[data-guide-leader]')).map(n=>n.getBoundingClientRect());
  const safeLeft=Math.min(graph.left-28,...labels.map(b=>b.left-8));
  const safeRight=Math.max(graph.right+18,...labels.map(b=>b.right+8));
  const wings=[{left,right:Math.min(right,safeLeft)},{left:Math.max(left,safeRight),right}].sort((a,b)=>(b.right-b.left)-(a.right-a.left));
  const w=wings[0],width=Math.min(350,w.right-w.left);
  const rail=width>=232&&bottom-top>=190;
  // A wide Salvage layout already has a separate tray rail. Reuse its
  // space rather than scrolling the graph offscreen; the layout and mount
  // assignments remain untouched and the tray is restored on close.
  const tray=main.dataset.trayRail==='true'?main.querySelector<HTMLElement>(':scope > .anchor-tray'):null;
  const tr=tray?.getBoundingClientRect();
  const trayRight=tr?Math.min(tr.right-4,vx+vw-4):0;
  // Borrow empty scenery adjacent to the tray to make the calculations
  // comfortably readable. Never cover the plot or its coordinate callouts.
  const tx=tr?Math.max(vx+4,safeRight,trayRight-350):0,ty=tr?Math.max(tr.top+4,vy+4):0;
  const tw=tr?trayRight-tx:0,th=tr?Math.min(tr.bottom-4,vy+vh-4)-ty:0;
  const trayRail=!rail&&!!tray&&tx<=tr!.left+4&&tw>=210&&th>=190;
  coverTray(trayRail?tray!:undefined);
  panel.dataset.dock=rail||trayRail?'wing':'below';
  panel.dataset.compact='false';panel.dataset.trayDock=String(trayRail);
  if(rail||trayRail){panel.style.left=(trayRail?tx:w.left)+'px';panel.style.top=(trayRail?ty:top)+'px';panel.style.width=(trayRail?tw:width)+'px';panel.style.height=(trayRail?th:bottom-top)+'px';}
  else{
   panel.style.left='';panel.style.top='';panel.style.width='';
   // On a width-limited portrait plot, use only the space left after the
   // full plot and footer. This keeps the chosen coordinates in view while
   // reading a scrollable page, without shrinking/recentering the graph.
   const space=vh-(main.getBoundingClientRect().bottom-graph.top)-25;
   // Do not fall back to a tall panel just because this graph leaves less than 230px.
   // At the accepted portrait viewport the graph and footer must remain in view;
   // the notebook body scrolls independently between its fixed header and controls.
   const fit=vw<780&&space>=150?Math.min(440,Math.floor(space)):undefined;
   panel.style.height=fit===undefined?'':fit+'px';
   panel.dataset.compact=String(fit!==undefined&&fit<260);
  }
  // Preserve the native MathML and use a readable smaller font only when
  // needed. Long user-entered expressions remain horizontally scrollable.
  for(const box of Array.from(panel.querySelectorAll<HTMLElement>('.tutorial-maths'))){
   if(!box.clientWidth)continue;
   box.style.fontSize='';box.removeAttribute('tabindex');box.removeAttribute('aria-label');
   let font=parseFloat(getComputedStyle(box).fontSize);
   while(box.scrollWidth>box.clientWidth+1&&font>14){font=Math.max(14,font-1);box.style.fontSize=font+'px';}
   if(box.scrollWidth>box.clientWidth+1){box.tabIndex=0;box.setAttribute('aria-label','Mathematical working, scroll horizontally to read');}
  }
 }
 function show(){
  if(!available||!source())return;
  options.onOpen();opened=true;panel.hidden=false;button.setAttribute('aria-expanded','true');
  target.replaceChildren(new Option('Select a marked point…',''),...destinations.map(d=>new Option(d.label+' '+coord(d.point)+(d.unavailable?' — unavailable':''),d.id)));
  target.value=draft.target;paint();position();
  if(panel.dataset.dock==='below')panel.scrollIntoView({block:'end',behavior:'instant'});
  q('#linear-notebook-title').focus({preventScroll:true});
 }
 function close(returnToEditor=false){
  if(!opened)return;
  opened=false;coverTray();panel.hidden=true;button.setAttribute('aria-expanded','false');options.guide([],{kind:'markers'});math.replaceChildren();q('[data-note-equation]').replaceChildren();q('[data-locked-math]').replaceChildren();q('[data-completion-title]').textContent='Both points checked!';q('[data-hint-text]').textContent='';
  if(returnToEditor){window.scrollTo({top:0,behavior:'instant'});options.onReturn(sourceId);}
 }
 function update(nextLevel:Level,id:string,editable:boolean){
  const nextKey=notebookGeometryKey(nextLevel,id);
  if(nextKey!==key){close();key=nextKey;draft=newNotebookDraft();clearConstraint(true);target.replaceChildren(new Option('Select a marked point…',''));math.replaceChildren();q('[data-note-equation]').replaceChildren();}
  level=nextLevel;sourceId=id;
  available=editable&&canUseCalculationNotebook(options.mode,nextLevel,source());
  destinations=available?notebookDestinations(nextLevel,source()!):[];
  button.hidden=!available;if(!available)close();
 }
 function reset(){close();draft=newNotebookDraft();clearConstraint(true);key='';}
 button.setAttribute('aria-expanded','false');button.onclick=show;
 q('#linear-note-close').onclick=()=>close(true);q('#linear-note-return').onclick=()=>close(true);
 function focusAnswer(){input.focus({preventScroll:true});input.scrollIntoView({block:'nearest',behavior:'instant'});}
 target.onchange=()=>{
  const chosen=destinations.find(d=>d.id===target.value&&!d.unavailable);draft=newNotebookDraft(chosen?.id??'');clearConstraint(true);
  const calc=calculation();if(calc&&'steps' in calc)draft=newNotebookDraft(draft.target,calc.steps.length);
  body.scrollTop=0;paint();position();if(calc)focusAnswer();else if(chosen&&!constraints.hidden){kind.focus({preventScroll:true});kind.scrollIntoView({block:'nearest',behavior:'instant'});}
 };
 kind.onchange=()=>{first.value='';second.value='';clearConstraint(false);paint();};
 first.oninput=second.oninput=()=>{clearConstraint(false);paint();};
 constraints.onsubmit=e=>{
  e.preventDefault();clearConstraint(false);const s=source(),d=destination();
  if(!s||!d||!['leading','root','roots','vertex'].includes(kind.value)||lock())return;
  try{
   const result=quadraticCalculation(s.position,d.point,constraintFromInput(kind.value as ConstraintKind,first.value,second.value));
   if(result.ok){chosenShape=result.calculation;draft=newNotebookDraft(draft.target,chosenShape.steps.length);constraintMessage='Constraint accepted. Calculate your coefficients; no safe route has been checked.';}
   else constraintMessage=result.reason;
  }catch{constraintMessage='Enter valid exact numbers, fractions or constant arithmetic expressions.';}
  paint();position();if(chosenShape)focusAnswer();
 };
 input.oninput=()=>{draft=editNotebookAnswer(draft,input.value);paint();};
 form.onsubmit=e=>{e.preventDefault();const calc=calculation();if(calc){draft=checkNotebookAnswer(draft,calc);paint();}};
 hint.onclick=()=>{draft=notebookHint(draft);paint();(math.hidden?q('[data-hint-text]'):math).scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});if(!math.hidden&&draft.answers[draft.page].tier===5&&panel.dataset.compact==='true')body.scrollTop=body.scrollHeight;};
 const turn=(delta:-1|1)=>{draft=notebookPage(draft,delta);paint();input.focus({preventScroll:true});input.scrollIntoView({block:'nearest',behavior:'instant'});};
 next.onclick=()=>turn(1);back.onclick=()=>turn(-1);
 const keydown=(e:KeyboardEvent)=>{if(opened&&e.key==='Escape'&&!e.defaultPrevented){e.preventDefault();e.stopImmediatePropagation();close(true);}};
 const onScroll=()=>{if(opened&&panel.dataset.dock==='wing')position();};
 window.addEventListener('resize',position);window.addEventListener('scroll',onScroll,true);window.visualViewport?.addEventListener('resize',position);document.addEventListener('keydown',keydown,true);
 return {update,reset,close,position,destroy(){close();panel.remove();button.remove();window.removeEventListener('resize',position);window.removeEventListener('scroll',onScroll,true);window.visualViewport?.removeEventListener('resize',position);document.removeEventListener('keydown',keydown,true);}};
}
