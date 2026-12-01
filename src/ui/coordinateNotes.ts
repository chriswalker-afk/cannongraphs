import type {Point} from '../engine/coordinates';
import type {StoredCoordinate} from '../game/workingPad';

type Selection={point:Point;text:string;coordinate:StoredCoordinate};

export function mountCoordinateNotes(stage:HTMLElement, project:(point:Point)=>DOMPoint|undefined, graphRight:()=>number|undefined,onStored?:(coordinate:StoredCoordinate)=>void,onUse?:(coordinate:StoredCoordinate)=>void){
 const bubble=document.createElement('div');
 bubble.className='coordinate-bubble';
 const caption=document.createElement('strong');
 const store=document.createElement('button');
 store.type='button';
 store.textContent='Store co-ordinates';
 bubble.append(caption,store);
 bubble.hidden=true;
 stage.append(bubble);

 const notes=document.createElement('aside');
 notes.className='coordinate-notes';
 notes.setAttribute('aria-label','Stored co-ordinates');
 const heading=document.createElement('strong');
 heading.textContent='Stored co-ordinates';
 const list=document.createElement('ul');
 notes.append(heading,list);
 notes.hidden=true;
 stage.append(notes);
 const main=stage.closest('main')!,footer=main.querySelector('.planning-editor')!;
 // A footer row reduces stage height and may manufacture an apparent graph
 // margin. Keep a footer decision stable until an external layout changes.
 let footerLayout:string|undefined;
 const saved=new Set<string>();
 let selected:Selection|undefined;

 function dismiss(){selected=undefined;bubble.hidden=true;}
 function place(){
  const area=stage.getBoundingClientRect();
  if(saved.size){
   const room=area.right-(graphRight()??area.right);
   const layoutKey=innerWidth+'x'+innerHeight+':'+Math.round(area.width)+':'+main.dataset.focusView;
   const inPad=main.dataset.padDock==='rail';
   const retainedFooter=notes.parentElement===footer&&footerLayout===layoutKey;
   const host=inPad?stage:retainedFooter||room<190?footer:stage;
   footerLayout=host===footer?layoutKey:undefined;
   if(notes.parentElement!==host)host.append(notes);
  }
  if(!selected)return;
  const anchor=project(selected.point);
  if(!anchor||anchor.x<area.left||anchor.x>area.right||anchor.y<area.top||anchor.y>area.bottom){bubble.hidden=true;return;}
  bubble.hidden=false;
  if(bubble.parentElement!==stage)stage.append(bubble);
  const w=bubble.offsetWidth,h=bubble.offsetHeight;
  const obstacles=Array.from(stage.closest('main')!.querySelectorAll<HTMLElement>('#cannon-popup:not([hidden]),.coordinate-notes:not([hidden]),[data-inspect].cannon-target,[data-inspect="exit"]')).map(el=>el.getBoundingClientRect());
  const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
  const xs=[anchor.x-w/2,anchor.x+14,anchor.x-w-14,area.left+5,area.right-w-5];
  const ys=[anchor.y-h-20,anchor.y+20,area.top+5,area.bottom-h-5];
  let best=Infinity;
  let editorOverlap=0;
  const editor=stage.closest('main')!.querySelector<HTMLElement>('#cannon-popup:not([hidden])')?.getBoundingClientRect();
  for(const x of xs)for(const y of ys){
   const left=clamp(x,area.left+4,area.right-w-4),top=clamp(y,area.top+4,area.bottom-h-4);
   const overlap=obstacles.reduce((sum,r)=>sum+Math.max(0,Math.min(left+w,r.right)-Math.max(left,r.left))*Math.max(0,Math.min(top+h,r.bottom)-Math.max(top,r.top)),0);
   const cost=overlap*100+Math.hypot(left+w/2-anchor.x,top+h/2-anchor.y);
   if(cost<best){best=cost;
    editorOverlap=editor?Math.max(0,Math.min(left+w,editor.right)-Math.max(left,editor.left))*Math.max(0,Math.min(top+h,editor.bottom)-Math.max(top,editor.top)):0;
    bubble.style.left=left-area.left+'px';bubble.style.top=top-area.top+'px';}
  }
  if(editorOverlap>0)footer.append(bubble);
 }
 function select(label:string,point:Point,coordinates:string){
  const text=label+' '+coordinates;
  const [x='',y='']=coordinates.slice(1,-1).split(',').map(value=>value.trim());
  selected={point:{...point},text,coordinate:{label,pair:coordinates,x,y}};
  caption.textContent=text;
  store.disabled=saved.has(text);
  store.textContent=store.disabled?'Stored':'Store co-ordinates';
  place();
 }
 store.onclick=()=>{
  if(!selected||saved.has(selected.text))return;
  saved.add(selected.text);
  const row=document.createElement('li');
  const coordinate=selected.coordinate;
  if(onUse){const use=document.createElement('button');use.type='button';use.className='coordinate-note-entry';use.textContent=selected.text;use.setAttribute('aria-label','Use '+selected.text+' in working pad');use.title='Choose which part to insert in the working pad';use.onclick=()=>onUse(coordinate);row.append(use);}
  else row.textContent=selected.text;
  list.append(row);onStored?.(coordinate);
  notes.hidden=false;
  dismiss();
  place();
 };
 return {select,place,dismiss,destroy(){bubble.remove();notes.remove();}};
}
