import type {Level} from '../levels/schema';
import type {LearningMode} from '../game/learningModes';
import type {CoordinateGuide,TutorialVisual} from '../game/firstFlightTutorial';
import {canUseLinearNotebook,notebookDestinations,notebookGeometryKey,linearCalculation,newNotebookDraft,editNotebookAnswer,checkNotebookAnswer,notebookPage,notebookHint,notebookComplete,helpTitles,helpPrompts,helpFields,hintNames,hintFor,exactText,checkedEquation,type NotebookDraft,type NotebookDestination} from '../game/linearHelp';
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
 panel.innerHTML='<div class="linear-notebook-header"><div data-notebook-portrait></div><div><h2 id="linear-notebook-title" tabindex="-1">Navigator Pip</h2><p>Flight notebook · Cadet</p></div><button type="button" id="linear-note-close" aria-label="Close notebook and return to cannon editor">×</button></div><div class="linear-notebook-body"><section class="navigator-dialogue"><p data-note-source></p><label for="linear-note-target">Choose your destination</label><select id="linear-note-target"><option value="">Select a marked point…</option></select><p id="linear-note-availability" role="status"></p></section><section class="flight-notebook" data-linear-page hidden><div class="notebook-heading">Flight calculations <span data-note-progress></span></div><h3 data-note-title></h3><p data-note-prompt></p><form id="linear-note-form"><label for="linear-note-answer" data-note-field></label><div class="linear-note-answer-row"><input id="linear-note-answer" type="text" maxlength="120" autocomplete="off" spellcheck="false" inputmode="text" aria-describedby="linear-note-feedback"><button type="submit">Check</button></div></form><p id="linear-note-feedback" role="status" aria-live="polite"></p><div class="linear-note-hints"><button type="button" id="linear-note-hint">Ask for a hint</button><span data-hint-label></span></div><p data-hint-text hidden></p><div class="tutorial-maths" data-hint-maths hidden></div><section data-note-complete hidden><h3>Both points checked!</h3><div class="tutorial-maths" data-note-equation></div><p>Enter this equation yourself in the cannon editor. Matching two points does not guarantee a safe flight.</p></section></section></div><nav class="linear-note-nav" aria-label="Notebook pages"><button type="button" id="linear-note-back" disabled>← Back</button><button type="button" id="linear-note-next" disabled>Next →</button><button type="button" id="linear-note-return">Return to cannon</button></nav>';
 main.after(panel);
 const portrait=createNavigatorPip();panel.querySelector('[data-notebook-portrait]')!.append(portrait.svg);
 const q=<T extends HTMLElement=HTMLElement>(selector:string)=>panel.querySelector<T>(selector)!;
 const target=q<HTMLSelectElement>('#linear-note-target'),input=q<HTMLInputElement>('#linear-note-answer'),next=q<HTMLButtonElement>('#linear-note-next'),back=q<HTMLButtonElement>('#linear-note-back'),hint=q<HTMLButtonElement>('#linear-note-hint'),page=q('[data-linear-page]'),body=q('.linear-notebook-body'),feedback=q('#linear-note-feedback'),form=q<HTMLFormElement>('#linear-note-form'),math=q('[data-hint-maths]');
 let level:Level|undefined,sourceId='',key='',available=false,opened=false,draft:NotebookDraft=newNotebookDraft(),destinations:readonly NotebookDestination[]=[];
 const source=()=>level?.cannons.find(c=>c.id===sourceId);
 const destination=()=>destinations.find(d=>d.id===draft.target&&!d.unavailable);
 const calculation=()=>{const s=source(),d=destination();return s&&d?linearCalculation(s.position,d.point):undefined;};
 const coord=(p:{x:number;y:number})=>'('+String(p.x).replace('-','−')+', '+String(p.y).replace('-','−')+')';
 function guides(){
  const s=source(),d=destination(),calc=calculation();if(!opened||!s||!d||!calc){options.guide([],{kind:'markers'});return;}
  const known=(i:number)=>draft.answers[i].correct||draft.answers[i].tier===5;
  options.guide([{id:s.id,point:s.position,label:s.id+' '+coord(s.position)},{id:d.id==='exit'?'Exit':d.id,point:d.point,label:(d.id==='exit'?'Exit':d.id)+' '+coord(d.point)}],{kind:draft.page<=2?'triangle':'markers',showValues:false,deltaX:known(0)?exactText(calc.expected[0]):'?',deltaY:known(1)?exactText(calc.expected[1]):'?'});
 }
 function paint(){
  if(!opened)return;
  const s=source();q('[data-note-source]').textContent=s?'Start at cannon '+s.id+' '+coord(s.position)+'. Choose the point YOU want to reach.':'';
  const d=destination(),calc=calculation();
  const rejected=destinations.find(t=>t.id===target.value&&t.unavailable);
  q('#linear-note-availability').textContent=rejected?.unavailable??(d?'Destination selected. No route has been checked.':'Choose any available marked destination.');
  page.hidden=!calc;
  back.disabled=!calc||draft.page===0;next.disabled=!calc||!draft.answers[draft.page].correct||draft.page===5;
  if(calc){
   const a=draft.answers[draft.page],h=hintFor(calc,draft.page,a.tier),complete=notebookComplete(draft);
   page.dataset.step=String(draft.page);page.dataset.hintTier=String(a.tier);
   q('[data-note-progress]').textContent=(draft.page+1)+' / 6';q('[data-note-title]').textContent=helpTitles[draft.page];q('[data-note-prompt]').textContent=helpPrompts[draft.page];q('[data-note-field]').textContent=helpFields[draft.page];
   if(input.value!==a.text)input.value=a.text;
   input.setAttribute('aria-invalid',String(!!a.feedback&&!a.correct));feedback.textContent=a.feedback;feedback.dataset.correct=String(a.correct);
   hint.disabled=a.tier===5;hint.textContent=a.tier===0?'Ask for a hint':a.tier===5?'Worked step shown':'More help';
   q('[data-hint-label]').textContent=hintNames[a.tier];
   q('[data-hint-text]').textContent=h.text;q('[data-hint-text]').hidden=!h.text;
   math.replaceChildren(...(h.maths.length?[renderMathWorking(h.maths)]:[]));math.hidden=!h.maths.length;
   q('[data-note-complete]').hidden=!complete;
   q('[data-note-equation]').replaceChildren(...(complete?[renderMathWorking([checkedEquation(calc)])]:[]));
  }else{
   // Remove maths and accessible names when a target is not selected.
   input.value='';feedback.textContent='';math.replaceChildren();math.hidden=true;q('[data-note-equation]').replaceChildren();q('[data-note-complete]').hidden=true;
  }
  guides();
 }
 function position(){
  if(!opened)return;
  const graph=options.graphRect();if(!graph)return;
  const stage=main.querySelector('.stage')!.getBoundingClientRect(),v=window.visualViewport;
  const vx=v?.offsetLeft??0,vy=v?.offsetTop??0,vw=v?.width??innerWidth,vh=v?.height??innerHeight;
  const left=Math.max(stage.left+5,vx+5),right=Math.min(stage.right-5,vx+vw-5),top=Math.max(stage.top+5,vy+5),bottom=Math.min(stage.bottom-5,vy+vh-5);
  const wings=[{left,right:Math.min(right,graph.left-28)},{left:Math.max(left,graph.right+18),right}].sort((a,b)=>(b.right-b.left)-(a.right-a.left));
  const w=wings[0],width=Math.min(350,w.right-w.left);
  const rail=width>=232&&bottom-top>=190;
  panel.dataset.dock=rail?'wing':'below';
  if(rail){panel.style.left=w.left+'px';panel.style.top=top+'px';panel.style.width=width+'px';panel.style.height=(bottom-top)+'px';}
  else{
   panel.style.left='';panel.style.top='';panel.style.width='';
   // On a width-limited portrait plot, use only the space left after the
   // full plot and footer. This keeps the chosen coordinates in view while
   // reading a scrollable page, without shrinking/recentering the graph.
   const space=vh-(main.getBoundingClientRect().bottom-graph.top)-25;
   panel.style.height=vw<780&&space>=230?Math.min(440,Math.floor(space))+'px':'';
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
  opened=false;panel.hidden=true;button.setAttribute('aria-expanded','false');options.guide([],{kind:'markers'});
  if(returnToEditor){window.scrollTo({top:0,behavior:'instant'});options.onReturn(sourceId);}
 }
 function update(nextLevel:Level,id:string,editable:boolean){
  const nextKey=notebookGeometryKey(nextLevel,id);
  if(nextKey!==key){close();key=nextKey;draft=newNotebookDraft();target.replaceChildren(new Option('Select a marked point…',''));math.replaceChildren();q('[data-note-equation]').replaceChildren();}
  level=nextLevel;sourceId=id;
  available=editable&&canUseLinearNotebook(options.mode,nextLevel,source());
  destinations=available?notebookDestinations(nextLevel,source()!):[];
  button.hidden=!available;if(!available)close();
 }
 function reset(){close();draft=newNotebookDraft();key='';}
 button.setAttribute('aria-expanded','false');button.onclick=show;
 q('#linear-note-close').onclick=()=>close(true);q('#linear-note-return').onclick=()=>close(true);
 target.onchange=()=>{const chosen=destinations.find(d=>d.id===target.value&&!d.unavailable);draft=newNotebookDraft(chosen?.id??'');body.scrollTop=0;paint();position();if(chosen){input.focus({preventScroll:true});input.scrollIntoView({block:'nearest',behavior:'instant'});}};
 input.oninput=()=>{draft=editNotebookAnswer(draft,input.value);paint();};
 form.onsubmit=e=>{e.preventDefault();const calc=calculation();if(calc){draft=checkNotebookAnswer(draft,calc);paint();}};
 hint.onclick=()=>{draft=notebookHint(draft);paint();(math.hidden?q('[data-hint-text]'):math).scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});};
 const turn=(delta:-1|1)=>{draft=notebookPage(draft,delta);paint();input.focus({preventScroll:true});input.scrollIntoView({block:'nearest',behavior:'instant'});};
 next.onclick=()=>turn(1);back.onclick=()=>turn(-1);
 const keydown=(e:KeyboardEvent)=>{if(opened&&e.key==='Escape'&&!e.defaultPrevented){e.preventDefault();e.stopImmediatePropagation();close(true);}};
 const onScroll=()=>{if(opened&&panel.dataset.dock==='wing')position();};
 window.addEventListener('resize',position);window.addEventListener('scroll',onScroll,true);window.visualViewport?.addEventListener('resize',position);document.addEventListener('keydown',keydown,true);
 return {update,reset,close,position,destroy(){close();panel.remove();button.remove();window.removeEventListener('resize',position);window.removeEventListener('scroll',onScroll,true);window.visualViewport?.removeEventListener('resize',position);document.removeEventListener('keydown',keydown,true);}};
}
