import type {Point} from '../engine/coordinates';

type Selection={point:Point; text:string};

export function mountCoordinateNotes(stage:HTMLElement, project:(point:Point)=>DOMPoint|undefined, graphRight:()=>number|undefined){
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
 const footer=stage.closest('main')!.querySelector('.planning-editor')!;
 const saved=new Set<string>();
 let selected:Selection|undefined;

 function dismiss(){selected=undefined;bubble.hidden=true;}
 function place(){
  const area=stage.getBoundingClientRect();
  if(saved.size){
   const room=area.right-(graphRight()??area.right);
   const host=room>=190?stage:footer;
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
  selected={point:{...point},text};
  caption.textContent=text;
  store.disabled=saved.has(text);
  store.textContent=store.disabled?'Stored':'Store co-ordinates';
  place();
 }
 store.onclick=()=>{
  if(!selected||saved.has(selected.text))return;
  saved.add(selected.text);
  const row=document.createElement('li');
  row.textContent=selected.text;
  list.append(row);
  notes.hidden=false;
  dismiss();
  place();
 };
 return {select,place,dismiss,destroy(){bubble.remove();notes.remove();}};
}
