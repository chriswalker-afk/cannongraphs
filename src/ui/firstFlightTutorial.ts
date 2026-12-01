import {tutorialMessage,tutorialStep,firstNotebook,exitNotebook,type TutorialContext,type TutorialVisual} from '../game/firstFlightTutorial';
import {renderMathWorking} from './mathNotation';
import {createNavigatorPip} from '../rendering/navigatorPip';
import {equality,variable,value,rational} from '../game/mathNotation';
export function mountFirstFlightTutorial(main:HTMLElement,advanceIntro:()=>void,backIntro:()=>void,skip:()=>void,guide:(ids:ReturnType<typeof tutorialMessage>['guides'],visual:TutorialVisual)=>void,openCannon:(id:string)=>void){
 const panel=document.createElement('section');panel.className='tutorial-coach navigator-cabin';panel.id='tutorial-coach';panel.setAttribute('aria-label','Flight school tutorial');
 panel.innerHTML='<div class="tutorial-coach-copy"><div class="navigator-intro"><div id="navigator-portrait"></div><div class="navigator-id"><strong>Navigator Pip</strong><div class="tutorial-kicker" id="tutorial-step"></div></div></div><div class="navigator-dialogue" aria-live="polite"><h2 id="tutorial-title"></h2><p id="tutorial-text"></p><button type="button" id="tutorial-open-notebook" hidden>Read notebook ↓</button></div><button id="tutorial-continue" type="button" hidden></button><section class="flight-notebook" id="lesson-notebook" aria-label="Flight notebook" hidden><div class="notebook-heading">Flight notebook <span data-notebook-page></span></div><h3 data-notebook-title></h3><p data-notebook-prompt></p><div id="tutorial-maths" class="tutorial-maths"></div><div class="notebook-controls"><button type="button" data-note-back aria-label="Previous calculation">←</button><button type="button" data-note-reveal>Show step</button><button type="button" data-note-next aria-label="Next calculation">Next →</button></div><details class="notebook-mistake" hidden><summary>Optional practice mistake</summary><p>These values are intentionally NOT the exit equation. Try them to see a real splat.</p><div data-mistake-maths></div></details></section></div><div class="tutorial-actions"><button id="tutorial-back" type="button" hidden>← Back</button><button id="tutorial-skip" type="button">Skip tutorial →</button></div>';
 main.querySelector('.stage')!.before(panel);
 const instructor=createNavigatorPip();panel.querySelector('#navigator-portrait')!.append(instructor.svg);
 const tip=document.createElement('p');tip.className='tutorial-popup-tip';tip.id='tutorial-popup-tip';tip.hidden=true;
 const editor=main.querySelector('#popup-editor')!,body=document.createElement('div');body.className='tutorial-editor-body';editor.before(body);
 const popupNotes=document.createElement('details');popupNotes.id='popup-notebook';popupNotes.className='popup-notebook';
 popupNotes.innerHTML='<summary>Navigator’s flight notebook</summary>';
 const popupBook=panel.querySelector<HTMLElement>('#lesson-notebook')!.cloneNode(true) as HTMLElement;
 popupBook.id='popup-notebook-pages';popupBook.querySelector('#tutorial-maths')!.id='popup-notebook-maths';popupNotes.append(popupBook);
 body.append(tip,popupNotes,editor);
 const get=<T extends HTMLElement=HTMLElement>(id:string)=>panel.querySelector<T>('#'+id)!;
 const next=get<HTMLButtonElement>('tutorial-continue'),back=get<HTMLButtonElement>('tutorial-back'),skipButton=get<HTMLButtonElement>('tutorial-skip');
 next.addEventListener('click',()=>primaryAction?.());back.addEventListener('click',backIntro);skipButton.addEventListener('click',skip);
 const books=[get('lesson-notebook'),popupBook],openBook=get<HTMLButtonElement>('tutorial-open-notebook');
 openBook.addEventListener('click',()=>{const copy=panel.querySelector<HTMLElement>('.tutorial-coach-copy')!,book=books[0];copy.scrollTop+=book.getBoundingClientRect().top-copy.getBoundingClientRect().top;book.querySelector<HTMLElement>('h3')?.setAttribute('tabindex','-1');book.querySelector<HTMLElement>('h3')?.focus({preventScroll:true});});
 let previous='',previousTarget:Element|undefined,ctx:TutorialContext|undefined,mode:ReturnType<typeof tutorialMessage>['notebook'],page=0,revealed=new Set<number>(),mistakeOpen=false;
 const select=<T extends HTMLElement>(b:HTMLElement,s:string)=>b.querySelector<T>(s)!;
 let primaryAction:(()=>void)|undefined;
 function visual(){
  if(!ctx)return;const step=tutorialStep(ctx),msg=tutorialMessage(step,ctx);
  guide(msg.guides,{kind:step==='coordinates'?'coordinates':mode&&page===0?'triangle':'markers',showValues:mode==='worked'||revealed.has(0)});
 }
 function paintBooks(){
  if(!ctx)return;const notebook=mode==='worked'?firstNotebook:exitNotebook,active=notebook.pages[page];
  for(const b of books){
   b.hidden=!mode;if(!mode)continue;
   const worked=mode==='worked'||revealed.has(page);
   b.dataset.scaffold=worked?'worked':'guided';b.dataset.page=String(page+1);
   select(b,'[data-notebook-page]').textContent=(page+1)+' / '+notebook.pages.length;
   select(b,'[data-notebook-title]').textContent=active.title;select(b,'[data-notebook-prompt]').textContent=active.prompt;
   select(b,'.tutorial-maths').replaceChildren(renderMathWorking(worked?active.worked:active.guided));
   select<HTMLButtonElement>(b,'[data-note-back]').disabled=page===0;
   const forward=select<HTMLButtonElement>(b,'[data-note-next]');
   const label=page===0?'Next — find the intercept':page===1?'Next — check both points':b===popupBook?'Enter your equation':'Programme cannon '+(mode==='worked'?'A':'B');
   forward.textContent=label+' →';forward.setAttribute('aria-label',label);
   select<HTMLButtonElement>(b,'[data-note-reveal]').hidden=mode==='worked';
   select<HTMLButtonElement>(b,'[data-note-reveal]').textContent=worked?'Hide worked step':'Show step';
   const mistake=select<HTMLDetailsElement>(b,'.notebook-mistake');mistake.hidden=mode!=='guided';mistake.open=mistakeOpen&&mode==='guided';
   const m=select(b,'[data-mistake-maths]');if(mistake.open)m.replaceChildren(renderMathWorking([equality(variable('m'),value(rational(-2n))),equality(variable('c'),value(rational(14n)))]));else m.replaceChildren();
  }
  popupNotes.hidden=!mode;openBook.hidden=!mode;
  visual();paintAction();
 }
 for(const b of books){
  select(b,'[data-note-back]').addEventListener('click',()=>{if(page>0){page--;paintBooks();}});
  select(b,'[data-note-next]').addEventListener('click',()=>{if(page<2){page++;paintBooks();}else if(b===popupBook){popupNotes.open=false;entryField()?.focus();}else openCannon(mode==='worked'?'A':'B');});
  select(b,'[data-note-reveal]').addEventListener('click',()=>{if(revealed.has(page))revealed.delete(page);else revealed.add(page);paintBooks();});
  const mistake=select<HTMLDetailsElement>(b,'.notebook-mistake');
  mistake.addEventListener('toggle',()=>{if(!mode||mode!=='guided'||mistake.hidden||mistake.open===mistakeOpen)return;mistakeOpen=mistake.open;paintBooks();});
 }
 function entryField(){
  const inputs=Array.from(editor.querySelectorAll<HTMLInputElement>('input')).filter(input=>input.getClientRects().length>0);
  return inputs.find(input=>!input.value.trim()||input.getAttribute('aria-invalid')==='true')??inputs[0];
 }
 function paintAction(){
  if(!ctx)return;
  const step=tutorialStep(ctx),msg=tutorialMessage(step,ctx);
  let target=msg.target?main.querySelector<HTMLElement>(msg.target):null;
  let label=msg.next;
  primaryAction=msg.next?advanceIntro:undefined;
  let instruction=msg.text,popupInstruction=msg.popupTip;
  if(mode&&!ctx.popupOpen){
   const cannon=mode==='worked'?'A':'B';
   if(page<2){
    label=page===0?'Next step — find the intercept →':'Next step — check both points →';
    primaryAction=()=>{page++;paintBooks();};
    target=next;
   }else{
    instruction='You have checked both points. Open cannon '+cannon+' and enter '+(cannon==='A'?'the gradient 1 and intercept 2.':'your gradient and intercept for the exit flight.');
    label='Next step — programme cannon '+cannon+' →';
    target=main.querySelector('.cannon-target[data-inspect="'+cannon+'"]');
    primaryAction=()=>openCannon(cannon);
   }
  }else if(target===editor&&ctx.popupOpen){
   const field=entryField();
   if(field){
    target=field;
    const name=field.getAttribute('aria-label')??'equation';
    popupInstruction=(step==='splat'?'Try the calculation yourself. ':'')+'Enter or check '+name+' in the highlighted box'+(mode==='worked'&&field.dataset.parameter==='m'?' (1)':mode==='worked'&&field.dataset.parameter==='c'?' (2)':'')+'.';
   }
  }else if(!ctx.popupOpen){
   if(step==='next'){label='Next step — programme cannon B →';primaryAction=()=>openCannon('B');}
   if(step==='launch'||step==='retry'||step==='finish'){
    target=main.querySelector(step==='finish'?'#next-level':'#launch');
    label=step==='finish'?'Start the first level →':step==='retry'?'Next step — try again →':'Next step — launch →';
    primaryAction=()=>target?.click();
   }
  }
  if(msg.next)target=next;
  if(step==='flying'||step==='celebrate')instruction+=' Watch the flight. The tutorial continues automatically.';
  if(step==='finish')instruction+=' Select Start the first level to play.';
  next.hidden=!label;next.textContent=label??'';
  get('tutorial-text').textContent=instruction;
  tip.hidden=!popupInstruction||!ctx.popupOpen;tip.textContent=popupInstruction??'';
  if(previousTarget!==target){previousTarget?.removeAttribute('data-tutorial-target');target?.setAttribute('data-tutorial-target','true');previousTarget=target??undefined;}
 }
 function update(nextContext:TutorialContext){
  ctx=nextContext;const step=tutorialStep(ctx),msg=tutorialMessage(step,ctx),key=step+'|'+msg.title;
  panel.dataset.step=step;main.dataset.tutorialStep=step;
  if(previous!==key){
   previous=key;get('tutorial-step').textContent='TUTORIAL · STEP '+msg.number+' / 7';get('tutorial-title').textContent=msg.title;get('tutorial-text').textContent=msg.text;
   if(mode!==msg.notebook){mode=msg.notebook;page=0;revealed.clear();mistakeOpen=false;popupNotes.open=false;}
   instructor.pose(step==='recover'?'disappointed':step==='finish'||step==='celebrate'?'excited':'idle');
   const copy=panel.querySelector<HTMLElement>('.tutorial-coach-copy')!;copy.scrollTop=0;
   paintBooks();
  }

  back.hidden=!(ctx.intro==='coordinates'||ctx.intro==='practice'&&step==='first'&&!ctx.popupOpen);
  skipButton.disabled=ctx.state.phase==='launching'||ctx.state.phase==='celebrating';skipButton.hidden=step==='finish';
  paintAction();
 }
 return {update};
}
