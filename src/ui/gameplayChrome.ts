/**
 * Graph-first presentation only. Owns no puzzle or attempt state.
 * Native disclosures stay keyboard accessible and do not change the grid
 * dimensions when opened. The focus view is reversible CSS, not fullscreen.
 */
export function mountGameplayChrome(main:HTMLElement,initialFocus:boolean,onFocus:(value:boolean)=>void){
 const header=main.querySelector<HTMLElement>('header')!,objective=main.querySelector<HTMLElement>('#level-objective')!,
  legend=main.querySelector<HTMLElement>('.halo-legend')!;
 const focus=document.createElement('button');focus.type='button';focus.id='focus-view';focus.className='focus-view';
 focus.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 4H4v5m11-5h5v5m-5 11h5v-5M4 15v5h5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Focus</span>';
 header.append(focus);
 const disclosures:HTMLDetailsElement[]=[];
 const disclosure=(node:HTMLElement,cls:string,label:string,above=false)=>{
  const d=document.createElement('details'),summary=document.createElement('summary');d.className=cls+' graph-disclosure';
  summary.textContent=label;node.before(d);d.append(summary,node);node.classList.add('graph-disclosure-content');
  if(above)d.dataset.above='true';
  disclosures.push(d);
  return d;
 };
 disclosure(objective,'salvage-objective',main.dataset.mode==='ace'?'Objective & coordinates':'Objective');
 disclosure(legend,'salvage-status-key','Status key',true);
 const position=(d:HTMLDetailsElement)=>{
  if(!d.open)return;
  const summary=d.querySelector('summary')!,panel=d.querySelector<HTMLElement>('.graph-disclosure-content')!,r=summary.getBoundingClientRect(),v=window.visualViewport;
  const vx=v?.offsetLeft??0,vy=v?.offsetTop??0,vw=v?.width??innerWidth,vh=v?.height??innerHeight,margin=8;
  panel.style.maxWidth=Math.min(420,Math.max(0,vw-2*margin))+'px';
  panel.style.maxHeight=Math.max(80,Math.min(280,vh-2*margin))+'px';
  const p=panel.getBoundingClientRect(),above=d.dataset.above==='true';
  const x=Math.max(vx+margin,Math.min(r.left,vx+vw-margin-p.width));
  const preferred=above?r.top-p.height-6:r.bottom+6;
  const y=Math.max(vy+margin,Math.min(preferred,vy+vh-margin-p.height));
  panel.style.left=x+'px';panel.style.top=y+'px';
 };
 const positionAll=()=>disclosures.forEach(position);
 const close=(d:HTMLDetailsElement,restore=false)=>{d.open=false;if(restore)d.querySelector('summary')?.focus({preventScroll:true});};
 for(const d of disclosures)d.addEventListener('toggle',()=>{
  if(d.open){for(const other of disclosures)if(other!==d)close(other);position(d);}
 });
 let focused=initialFocus;
 function paint(){
  main.dataset.focusView=String(focused);
  focus.setAttribute('aria-pressed',String(focused));
  focus.setAttribute('aria-label',focused?'Exit focus view':'Enter focus view');
  focus.title=focused?'Exit focus view (Escape)':'Maximise the gameplay area';
  focus.querySelector('span')!.textContent=focused?'Exit focus':'Focus';
 }
 function set(value:boolean){focused=value;for(const d of disclosures)close(d);paint();onFocus(value);}
 focus.addEventListener('click',()=>set(!focused));
 function key(e:KeyboardEvent){
  if(e.key!=='Escape'||e.defaultPrevented)return;
  const opened=disclosures.find(d=>d.open);
  if(opened){e.preventDefault();close(opened,true);return;}
  // The cannon editor and audio dialog handle their own Escape first.
  if(main.querySelector('#cannon-popup:not([hidden])')||document.querySelector('dialog[open]'))return;
  if(focused){e.preventDefault();set(false);focus.focus({preventScroll:true});}
 }
 function outside(e:PointerEvent){for(const d of disclosures)if(d.open&&!d.contains(e.target as Node))close(d);}
 document.addEventListener('keydown',key);document.addEventListener('pointerdown',outside,true);
 window.addEventListener('resize',positionAll);window.addEventListener('scroll',positionAll,true);
 window.visualViewport?.addEventListener('resize',positionAll);window.visualViewport?.addEventListener('scroll',positionAll);
 paint();
 let trayCleanup=()=>{};
 function mountTray(root:HTMLElement,aspect:number){
  const dock=main.querySelector<HTMLElement>('.planning-editor')!,footer=main.querySelector<HTMLElement>('.planning-footer')!;
  // Use a side rail only when the remaining width can still fit a useful
  // equal-scale plot. Wide custom layouts retain the bottom tray.
  function placeTray(){
   const w=innerWidth,h=innerHeight,railWidth=Math.min(260,Math.max(225,w*.28));
   const rail=w>=780&&w-railWidth-16>=aspect*Math.max(210,h-230)+40;
   if(main.dataset.trayRail===String(rail))return;
   const active=document.activeElement instanceof HTMLElement&&root.contains(document.activeElement)?document.activeElement:null;
   if(rail)main.insertBefore(root,footer);else dock.prepend(root);
   main.dataset.trayRail=String(rail);active?.focus({preventScroll:true});
  }
  placeTray();window.addEventListener('resize',placeTray);
  trayCleanup=()=>window.removeEventListener('resize',placeTray);
 }
 return {mountTray,destroy(){trayCleanup();document.removeEventListener('keydown',key);document.removeEventListener('pointerdown',outside,true);window.removeEventListener('resize',positionAll);window.removeEventListener('scroll',positionAll,true);window.visualViewport?.removeEventListener('resize',positionAll);window.visualViewport?.removeEventListener('scroll',positionAll);}};
}
