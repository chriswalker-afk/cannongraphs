import {GENERAL_PAGE,cannonPage,MAX_WORKING_LINES,MAX_LINE_LENGTH,insertWorkingText,type WorkingBook,type StoredCoordinate,type CoordinatePart} from '../game/workingPad';
import {parseWorkingLine} from '../game/workingNotation';
import {spoken} from '../game/mathNotation';
import {renderMathExpression} from './mathNotation';

interface Options {
 book:WorkingBook; cannonIds:readonly string[]; initialCannon:string; plotAspect:number;
 onOpen:()=>void; onLayout:()=>void;
}
const ns='http://www.w3.org/1998/Math/MathML';
function node<K extends keyof HTMLElementTagNameMap>(tag:K,cls:string,parent:HTMLElement,text?:string):HTMLElementTagNameMap[K]{
 const el=document.createElement(tag);el.className=cls;if(text!==undefined)el.textContent=text;parent.append(el);return el;
}
function button(parent:HTMLElement,id:string,label:string,action:()=>void,description=label){
 const b=node('button','pad-button',parent,label);b.id=id;b.type='button';b.setAttribute('aria-label',description);b.title=description;b.onclick=action;return b;
}
function mathPreview(raw:string){
 const expr=parseWorkingLine(raw),math=document.createElementNS(ns,'math');
 math.setAttribute('aria-label',spoken(expr));math.setAttribute('displaystyle','true');math.append(renderMathExpression(expr));return math;
}
type Cursor={index:number;start:number;end:number};

export function mountWorkingPad(main:HTMLElement,options:Options){
 const {book}=options,pages=[GENERAL_PAGE,...options.cannonIds.map(cannonPage)];
 const saved:StoredCoordinate[]=[],cursors=new Map<string,Cursor>();
 let page=cannonPage(options.initialCannon),lastCannon=options.initialCannon,active=0,start=0,end=0,opened=false,expanded=false,side:'right'|'left'='right',destroyed=false;
 let opener:HTMLElement|undefined,input:HTMLInputElement|undefined,preview:HTMLElement|undefined;
 const toggle=button(main.querySelector<HTMLElement>('.program-summary')!,'working-pad-toggle','Working pad',()=>opened?collapse(true):openPad(),'Open Pilot’s Working Pad');
 toggle.classList.add('working-pad-toggle');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls','pilot-working-pad');
 const sheet=node('dialog','pilot-pad-sheet',main);sheet.setAttribute('aria-labelledby','working-pad-heading');
 const panel=node('section','pilot-pad',main);panel.id='pilot-working-pad';panel.hidden=true;panel.setAttribute('aria-labelledby','working-pad-heading');
 const header=node('div','pad-header',panel),heading=node('div','pad-heading-copy',header);
 const title=node('h2','pad-title',heading,'Pilot’s Working Pad');title.id='working-pad-heading';
 node('p','pad-subtitle',heading,'Your calculations · no automatic answers');
 const headerActions=node('div','pad-header-actions',header);
 const expand=button(headerActions,'working-pad-expand','Expand',()=>{expanded=!expanded;layout();expand.focus({preventScroll:true});},'Expand working area');
 const move=button(headerActions,'working-pad-move','Move left',()=>{side=side==='right'?'left':'right';layout();move.focus({preventScroll:true});},'Move working pad to left side');
 button(headerActions,'working-pad-close','×',()=>collapse(true),'Close Pilot’s Working Pad');
 const pageBar=node('div','pad-page-bar',panel),pageLabel=node('label','pad-page-label',pageBar,'Page');
 pageLabel.htmlFor='working-pad-page';
 const previous=button(pageBar,'working-pad-prev','‹',()=>navigate(-1),'Previous working page');
 const select=node('select','pad-page-select',pageBar);select.id='working-pad-page';select.setAttribute('aria-label','Working page');
 for(const key of pages)select.add(new Option(key===GENERAL_PAGE?'General working':'Cannon '+key.slice(7),key));
 select.value=page;select.onchange=()=>setPage(select.value);
 const next=button(pageBar,'working-pad-next','›',()=>navigate(1),'Next working page');
 const paper=node('div','pad-paper',panel);
 const invitation=node('p','pad-invitation',paper,'Write your own calculations here.');
 const rows=node('div','pad-rows',paper);rows.setAttribute('role','group');rows.setAttribute('aria-label','Mathematical working lines');
 const tools=node('div','pad-tools',panel);
 const toolbar=node('div','pad-math-tools',tools);toolbar.setAttribute('role','group');toolbar.setAttribute('aria-label','Mathematical input tools');
 const symbols:readonly [string,string,string][]=[
  ['+','+','Plus'],['−','-','Minus'],['×','×','Multiply'],['÷','÷','Divide'],['=','=','Equals'],
  ['<','<','Less than'],['>','>','Greater than'],['≤','≤','Less than or equal'],['≥','≥','Greater than or equal'],
  ['a⁄b','fraction','Stacked fraction'],['xⁿ','power','Power'],['√','root','Square root'],['( )','brackets','Brackets'],['#','annotation','Written annotation']
 ];
 for(const [label,token,description] of symbols){
  const b=button(toolbar,'working-pad-tool-'+symbols.findIndex(s=>s[1]===token),label,()=>insertTool(token),description);b.dataset.padToken=token;
  // Preserve the text selection on mouse use. Touch and keyboard use the remembered selection.
  b.onpointerdown=e=>{if(e.pointerType==='mouse')e.preventDefault();};
 }
 const syntax=node('details','pad-syntax',tools);node('summary','',syntax,'Keyboard notation');
 node('p','',syntax,'Type 3/4 or frac(3,4), x^2 or x^(−2), sqrt(9), and # before a written note. Enter adds a line. Nothing is calculated for you.');
 const coordinates=node('div','pad-coordinates',tools);coordinates.hidden=true;
 const coordLabel=node('label','',coordinates,'Stored co-ordinates');coordLabel.htmlFor='working-pad-coordinate';
 const coordSelect=node('select','pad-coordinate-select',coordinates);coordSelect.id='working-pad-coordinate';coordSelect.setAttribute('aria-label','Stored coordinate to insert');
 const coordButtons=node('div','pad-coordinate-buttons',coordinates);
 for(const [part,label,description] of [['pair','(x, y)','Insert coordinate pair'],['x','x only','Insert x-coordinate'],['y','y only','Insert y-coordinate']] as const){
  const b=button(coordButtons,'working-pad-insert-'+part,label,()=>insertCoordinate(part),description);b.onpointerdown=e=>{if(e.pointerType==='mouse')e.preventDefault();};
 }
 const controls=node('div','pad-controls',panel);
 const add=button(controls,'working-pad-add','+ Line',addLine,'Add working line');
 const remove=button(controls,'working-pad-delete','Delete line',deleteLine,'Delete selected working line');
 const undo=button(controls,'working-pad-undo','↶ Undo',()=>history(false),'Undo working change');
 const redo=button(controls,'working-pad-redo','↷ Redo',()=>history(true),'Redo working change');
 const clear=button(controls,'working-pad-clear','Clear page',()=>showConfirmation(),'Clear current working page');
 const confirm=node('div','pad-confirm',panel);confirm.hidden=true;confirm.setAttribute('role','group');confirm.setAttribute('aria-label','Confirm clearing working page');
 node('p','',confirm,'Clear every line on this page? You can undo this change during this session.');
 const yes=button(confirm,'working-pad-clear-yes','Clear page',()=>{confirm.hidden=true;book.replace(page,['']);active=start=end=0;paintRows(true);},'Confirm clear current page');
 const no=button(confirm,'working-pad-clear-no','Keep working',()=>hideConfirmation(true),'Cancel clearing working page');
 const status=node('p','pad-storage-status',panel);status.setAttribute('role','status');

 function remember(){
  if(input){start=input.selectionStart??start;end=input.selectionEnd??end;}
  cursors.set(page,{index:active,start,end});
 }
 function updateStatus(){
  const lines=book.lines(page),text=book.persisted(page)?'Saved on this browser':'Kept for this session · storage unavailable';
  if(status.textContent!==text)status.textContent=text;
  invitation.hidden=lines.some(line=>line.trim().length>0);
  previous.disabled=pages.indexOf(page)<=0;next.disabled=pages.indexOf(page)>=pages.length-1;
  add.disabled=lines.length>=MAX_WORKING_LINES;remove.disabled=lines.length===1&&lines[0]==='';
  undo.disabled=!book.canUndo(page);redo.disabled=!book.canRedo(page);clear.disabled=lines.length===1&&lines[0]==='';
 }
 function paintPreview(value:string){
  if(!preview)return;preview.replaceChildren();
  if(value.trim())preview.append(mathPreview(value));
  else preview.textContent='Empty line';
 }
 function setInput(value:string,caret:number,selectionEnd=caret){
  if(!input)return;
  input.value=value;input.setSelectionRange(caret,selectionEnd);start=caret;end=selectionEnd;
  const lines=[...book.lines(page)];lines[active]=value;book.replace(page,lines);paintPreview(value);updateStatus();remember();
 }
 function focusInput(){
  input?.focus({preventScroll:true});input?.setSelectionRange(start,end);
  input?.closest('.pad-line')?.scrollIntoView({block:'nearest',inline:'nearest'});
 }
 function paintRows(focus=false){
  const lines=book.lines(page);active=Math.max(0,Math.min(lines.length-1,active));
  start=Math.min(lines[active].length,start);end=Math.max(start,Math.min(lines[active].length,end));
  if(input)input.onblur=null;input=undefined;preview=undefined;rows.replaceChildren();
  lines.forEach((value,index)=>{
   const line=node('div','pad-line',rows);line.dataset.workingLine=String(index);line.dataset.active=String(index===active);
   const n=node('span','pad-line-number',line,String(index+1));n.setAttribute('aria-hidden','true');
   const body=node('div','pad-line-body',line);
   if(index!==active){
    const edit=node('button','pad-line-read',body);edit.type='button';edit.dataset.editWorkingLine=String(index);
    edit.setAttribute('aria-label','Edit working line '+(index+1)+': '+(value?spoken(parseWorkingLine(value)):'empty'));
    if(value.trim())edit.append(mathPreview(value));else edit.textContent='Empty line';
    edit.onclick=()=>{remember();active=index;start=end=value.length;paintRows(true);};return;
   }
   preview=node('div','pad-line-maths',body);preview.setAttribute('role','group');preview.setAttribute('aria-label','Rendered working line '+(index+1));paintPreview(value);
   input=node('input','pad-line-input',body);input.type='text';input.dataset.workingInput='true';input.maxLength=MAX_LINE_LENGTH;input.autocomplete='off';input.spellcheck=false;
   input.setAttribute('aria-label','Edit working line '+(index+1));input.placeholder='Type mathematics or a short note';input.value=value;
   input.setSelectionRange(start,end);
   input.oninput=()=>{if(!input)return;const updated=[...book.lines(page)];updated[index]=input.value;book.replace(page,updated);remember();paintPreview(input.value);updateStatus();};
   input.onselect=remember;input.onkeyup=remember;input.onclick=remember;input.onblur=remember;
   input.onkeydown=e=>{
    if(e.isComposing)return;
    if(e.key==='Enter'){e.preventDefault();addLine();}
    else if((e.ctrlKey||e.metaKey)&&!e.altKey&&(e.key.toLowerCase()==='z'||e.key.toLowerCase()==='y')){
     e.preventDefault();history(e.key.toLowerCase()==='y'||e.shiftKey);
    }
   };
  });
  updateStatus();if(focus)focusInput();
 }
 function setPage(key:string){
  if(!pages.includes(key)||key===page)return;
  remember();hideConfirmation();page=key;select.value=key;
  const cursor=cursors.get(key);active=cursor?.index??0;start=cursor?.start??0;end=cursor?.end??start;paintRows();
 }
 function navigate(delta:number){const key=pages[pages.indexOf(page)+delta];if(key)setPage(key);}
 function followCannon(id:string){
  if(lastCannon===id)return;lastCannon=id;setPage(cannonPage(id));
 }
 function addLine(){
  const lines=[...book.lines(page)];if(lines.length>=MAX_WORKING_LINES)return;
  lines.splice(active+1,0,'');if(book.replace(page,lines)){active++;start=end=0;paintRows(true);}
 }
 function deleteLine(){
  const lines=[...book.lines(page)];lines.splice(active,1);if(!lines.length)lines.push('');
  if(book.replace(page,lines)){active=Math.min(active,lines.length-1);start=end=lines[active].length;paintRows(true);}
 }
 function history(redoChange:boolean){
  if(redoChange?book.redo(page):book.undo(page)){start=end=0;paintRows(true);}
 }
 function showConfirmation(){remember();confirm.hidden=false;no.focus({preventScroll:true});}
 function hideConfirmation(restore=false){confirm.hidden=true;if(restore)clear.focus({preventScroll:true});}
 function insertText(text:string,offset=text.length){
  const line=book.lines(page)[active];if(line===undefined)return;
  const edited=insertWorkingText(line,start,end,text,offset);if(!edited)return;
  setInput(edited.value,edited.caret);focusInput();
 }
 function insertTool(token:string){
  const selection=book.lines(page)[active]?.slice(start,end)??'';
  switch(token){
   case 'fraction':insertText('frac('+selection+',)',selection?6+selection.length:5);break;
   case 'power':insertText('^('+selection+')',selection?3+selection.length:2);break;
   case 'root':insertText('sqrt('+selection+')',selection?6+selection.length:5);break;
   case 'brackets':insertText('('+selection+')',selection?2+selection.length:1);break;
   case 'annotation':insertText('# ');break;
   default:insertText(token);
  }
 }
 function addCoordinate(coordinate:StoredCoordinate){
  const index=saved.findIndex(c=>c.label===coordinate.label&&c.pair===coordinate.pair);
  if(index>=0)return index;
  saved.push(coordinate);
  coordSelect.add(new Option(coordinate.label+' '+coordinate.pair,String(saved.length-1)));
  coordinates.hidden=false;return saved.length-1;
 }
 function useCoordinate(coordinate:StoredCoordinate){
  const index=addCoordinate(coordinate);openPad();coordSelect.value=String(index);coordSelect.focus({preventScroll:true});
 }
 function insertCoordinate(part:CoordinatePart){
  const coordinate=saved[Number(coordSelect.value)];if(coordinate)insertText(coordinate[part]);
 }
 function sheetSize(){
  const v=window.visualViewport,w=v?.width??innerWidth,h=v?.height??innerHeight;
  const width=Math.max(100,Math.min(expanded?860:w>=651&&h<=480?760:620,w-12)),height=Math.max(100,Math.min(expanded?820:600,h-12));
  sheet.style.width=width+'px';sheet.style.height=height+'px';
  sheet.style.left=((v?.offsetLeft??0)+(w-width)/2)+'px';sheet.style.top=((v?.offsetTop??0)+(h-height)/2)+'px';
 }
 function layout(){
  if(!opened||destroyed)return;
  const width=window.visualViewport?.width??innerWidth,height=window.visualViewport?.height??innerHeight;
  const tray=main.dataset.trayRail==='true';
  // An actual grid rail leaves the whole coordinate plane and every target
  // available. The temporary sheet is modal only when space is insufficient
  // or the learner explicitly requests a larger writing surface.
  // At laptop widths dock only if the authored aspect ratio fits the
  // remaining stage without reducing its height-limited plot. The estimate
  // deliberately reserves generous axis/padding space and does not depend
  // on the width of the already-docked stage (avoids layout feedback).
  const stage=main.querySelector<HTMLElement>('.stage')!;
  const railWidth=Math.max(height<=650?300:276,Math.min(340,width*.24));
  const laptopFit=!tray&&width>=1000&&main.clientWidth-railWidth-18>=options.plotAspect*Math.max(0,stage.clientHeight-44)+80;
  const rail=!expanded&&main.dataset.tutorial!=='true'&&height>=560&&(tray?width>=1350:width>=1120||laptopFit);
  const focused=panel.contains(document.activeElement)?document.activeElement as HTMLElement:undefined;
  if(rail){
   if(sheet.open)sheet.close();
   if(panel.parentElement!==main)main.append(panel);
   main.dataset.padDock='rail';main.dataset.padSide=side;panel.dataset.dock='rail';
  }else{
   delete main.dataset.padDock;delete main.dataset.padSide;panel.dataset.dock='sheet';
   if(panel.parentElement!==sheet)sheet.append(panel);
   sheetSize();if(!sheet.open)sheet.showModal();
  }
  expand.textContent=expanded?'Dock / shrink':'Expand';expand.setAttribute('aria-pressed',String(expanded));
  expand.setAttribute('aria-label',expanded?'Return to normal working area':'Expand working area');
  move.hidden=!rail;move.textContent=side==='right'?'Move left':'Move right';
  move.setAttribute('aria-label','Move working pad to '+(side==='right'?'left':'right')+' side');
  if(focused&&focused.isConnected&&document.activeElement!==focused)focused.focus({preventScroll:true});
  options.onLayout();
 }
 function openPad(){
  if(opened)return;
  opener=document.activeElement instanceof HTMLElement?document.activeElement:toggle;
  options.onOpen();opened=true;panel.hidden=false;toggle.setAttribute('aria-expanded','true');toggle.setAttribute('aria-label','Close Pilot’s Working Pad');
  paintRows();layout();focusInput();
 }
 function collapse(restore=false){
  if(!opened)return;
  remember();hideConfirmation();opened=false;
  panel.hidden=true;if(sheet.open)sheet.close();if(panel.parentElement!==main)main.append(panel);
  delete main.dataset.padDock;delete main.dataset.padSide;
  toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','Open Pilot’s Working Pad');
  options.onLayout();if(restore)(opener?.isConnected&&opener.getClientRects().length?opener:toggle).focus({preventScroll:true});
 }
 panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(!confirm.hidden)hideConfirmation(true);else collapse(true);}});
 sheet.addEventListener('cancel',e=>{e.preventDefault();if(!confirm.hidden)hideConfirmation(true);else collapse(true);});
 window.addEventListener('resize',layout);window.visualViewport?.addEventListener('resize',layout);
 const observer=new MutationObserver(()=>{if(opened)layout();});
 observer.observe(main,{attributes:true,attributeFilter:['data-tray-rail','data-focus-view']});
 paintRows();
 return {followCannon,addCoordinate,useCoordinate,collapse,position:()=>{if(opened&&sheet.open)sheetSize();},get rail(){return main.dataset.padDock==='rail';},
  destroy(){destroyed=true;collapse();observer.disconnect();window.removeEventListener('resize',layout);window.visualViewport?.removeEventListener('resize',layout);panel.remove();sheet.remove();toggle.remove();}};
}
