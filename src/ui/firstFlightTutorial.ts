import {tutorialMessage,tutorialStep,firstNotebook,exitNotebook,type TutorialContext,type TutorialVisual} from '../game/firstFlightTutorial';
import {renderMathWorking} from './mathNotation';
import {createNavigatorPip} from '../rendering/navigatorPip';
import {equality,variable,value,rational} from '../game/mathNotation';
export function mountFirstFlightTutorial(main:HTMLElement,advanceIntro:()=>void,backIntro:()=>void,skip:()=>void,guide:(ids:ReturnType<typeof tutorialMessage>['guides'],visual:TutorialVisual)=>void){
 const panel=document.createElement('section');panel.className='tutorial-coach navigator-cabin';panel.id='tutorial-coach';panel.setAttribute('aria-label','Flight school tutorial');
 panel.innerHTML='<div class="tutorial-coach-copy"><div class="navigator-intro"><div id="navigator-portrait"></div><div class="navigator-id"><strong>Navigator Pip</strong><div class="tutorial-kicker" id="tutorial-step"></div></div></div><div class="navigator-dialogue" aria-live="polite"><h2 id="tutorial-title"></h2><p id="tutorial-text"></p><button type="button" id="tutorial-open-notebook" hidden>Read notebook ↓</button></div><section class="flight-notebook" id="lesson-notebook" aria-label="Flight notebook" hidden><div class="notebook-heading">Flight notebook <span data-notebook-page></span></div><h3 data-notebook-title></h3><p data-notebook-prompt></p><div id="tutorial-maths" class="tutorial-maths"></div><div class="notebook-controls"><button type="button" data-note-back aria-label="Previous calculation">←</button><button type="button" data-note-reveal>Show step</button><button type="button" data-note-next aria-label="Next calculation">Next →</button></div><details class="notebook-mistake" hidden><summary>Optional practice mistake</summary><p>These values are intentionally NOT the exit equation. Try them to see a real splat.</p><div data-mistake-maths></div></details></section></div><div class="tutorial-actions"><button id="tutorial-back" type="button" hidden>← Back</button><button id="tutorial-continue" type="button" hidden></button><button id="tutorial-skip" type="button">Skip tutorial →</button></div>';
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
 next.addEventListener('click',advanceIntro);back.addEventListener('click',backIntro);skipButton.addEventListener('click',skip);
 const books=[get('lesson-notebook'),popupBook],openBook=get<HTMLButtonElement>('tutorial-open-notebook');
 openBook.addEventListener('click',()=>{const copy=panel.querySelector<HTMLElement>('.tutorial-coach-copy')!,book=books[0];copy.scrollTop+=book.getBoundingClientRect().top-copy.getBoundingClientRect().top;book.querySelector<HTMLElement>('h3')?.setAttribute('tabindex','-1');book.querySelector<HTMLElement>('h3')?.focus({preventScroll:true});});
 let previous='',previousTarget:Element|undefined,ctx:TutorialContext|undefined,mode:ReturnType<typeof tutorialMessage>['notebook'],page=0,revealed=new Set<number>(),mistakeOpen=false;
 const select=<T extends HTMLElement>(b:HTMLElement,s:string)=>b.querySelector<T>(s)!;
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
   select<HTMLButtonElement>(b,'[data-note-next]').disabled=page===notebook.pages.length-1;
   select<HTMLButtonElement>(b,'[data-note-reveal]').hidden=mode==='worked';
   select<HTMLButtonElement>(b,'[data-note-reveal]').textContent=worked?'Hide worked step':'Show step';
   const mistake=select<HTMLDetailsElement>(b,'.notebook-mistake');mistake.hidden=mode!=='guided';mistake.open=mistakeOpen&&mode==='guided';
   const m=select(b,'[data-mistake-maths]');if(mistake.open)m.replaceChildren(renderMathWorking([equality(variable('m'),value(rational(-2n))),equality(variable('c'),value(rational(14n)))]));else m.replaceChildren();
  }
  popupNotes.hidden=!mode;openBook.hidden=!mode;
  visual();
 }
 for(const b of books){
  select(b,'[data-note-back]').addEventListener('click',()=>{if(page>0){page--;paintBooks();}});
  select(b,'[data-note-next]').addEventListener('click',()=>{if(page<2){page++;paintBooks();}});
  select(b,'[data-note-reveal]').addEventListener('click',()=>{if(revealed.has(page))revealed.delete(page);else revealed.add(page);paintBooks();});
  const mistake=select<HTMLDetailsElement>(b,'.notebook-mistake');
  mistake.addEventListener('toggle',()=>{if(!mode||mode!=='guided'||mistake.hidden||mistake.open===mistakeOpen)return;mistakeOpen=mistake.open;paintBooks();});
 }
 function update(nextContext:TutorialContext){
  ctx=nextContext;const step=tutorialStep(ctx),msg=tutorialMessage(step,ctx),key=step+'|'+msg.title;
  panel.dataset.step=step;main.dataset.tutorialStep=step;
  if(previous!==key){
   previous=key;get('tutorial-step').textContent='FLIGHT SCHOOL · '+msg.number+' / 7';get('tutorial-title').textContent=msg.title;get('tutorial-text').textContent=msg.text;
   if(mode!==msg.notebook){mode=msg.notebook;page=0;revealed.clear();mistakeOpen=false;popupNotes.open=false;}
   instructor.pose(step==='recover'?'disappointed':step==='finish'||step==='celebrate'?'excited':'idle');
   const copy=panel.querySelector<HTMLElement>('.tutorial-coach-copy')!;copy.scrollTop=0;
   paintBooks();
  }
  next.hidden=!msg.next;next.textContent=msg.next??'';
  back.hidden=!(ctx.intro==='coordinates'||ctx.intro==='practice'&&step==='first'&&!ctx.popupOpen);
  skipButton.disabled=ctx.state.phase==='launching'||ctx.state.phase==='celebrating';skipButton.hidden=step==='finish';
  tip.hidden=!msg.popupTip||!ctx.popupOpen;tip.textContent=msg.popupTip??'';
  const target=msg.target?main.querySelector(msg.target):null;
  if(previousTarget!==target){previousTarget?.removeAttribute('data-tutorial-target');target?.setAttribute('data-tutorial-target','true');previousTarget=target??undefined;}
 }
 return {update};
}
