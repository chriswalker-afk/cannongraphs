// Student-authored notes only. This module never imports the equation evaluator,
// puzzle solutions, scoring, progress or the Navigator's calculation models.
export const WORKING_PAD_PREFIX='cannon-graphs:working-pad:v1:';
export const GENERAL_PAGE='general';
export const cannonPage=(id:string)=>'cannon:'+id;
export const MAX_WORKING_LINES=80,MAX_LINE_LENGTH=512;
const HISTORY_LIMIT=100;
export interface PadStorage {getItem(key:string):string|null;setItem(key:string,value:string):void}
export interface StoredCoordinate {readonly label:string;readonly pair:string;readonly x:string;readonly y:string}
export type CoordinatePart='pair'|'x'|'y';
export const workingScope=(kind:string,levelId:string,mode:string,revision?:string)=>JSON.stringify([kind,levelId,mode,revision??'']);
const storageKey=(scope:string,page:string)=>WORKING_PAD_PREFIX+JSON.stringify([scope,page]);
const same=(a:readonly string[],b:readonly string[])=>a.length===b.length&&a.every((line,i)=>line===b[i]);
function validLines(value:unknown):value is string[]{
 return Array.isArray(value)&&value.length>0&&value.length<=MAX_WORKING_LINES&&value.every(line=>typeof line==='string'&&line.length<=MAX_LINE_LENGTH&&!/[\r\n]/.test(line));
}
interface History {lines:readonly string[];past:(readonly string[])[];future:(readonly string[])[];persisted:boolean}
export function createWorkingPadStore(storage?:PadStorage){
 // Memory is authoritative during a page session, including when writes fail.
 const histories=new Map<string,History>();
 function history(scope:string,page:string):History{
  const key=storageKey(scope,page),known=histories.get(key);if(known)return known;
  const h:History={lines:[''],past:[],future:[],persisted:!!storage};
  if(storage)try{
   const raw=storage.getItem(key);
   if(raw!==null){
    if(raw.length>MAX_WORKING_LINES*(MAX_LINE_LENGTH*6+10)+100)throw Error('Oversized notes');
    const data=JSON.parse(raw);
    if(data?.version!==1||!validLines(data.lines))throw Error('Invalid notes');
    h.lines=data.lines;
   }
  }catch{h.persisted=false;}
  histories.set(key,h);return h;
 }
 function persist(scope:string,page:string,h:History){
  try{if(!storage)throw Error('Unavailable storage');storage.setItem(storageKey(scope,page),JSON.stringify({version:1,lines:h.lines}));h.persisted=true;}
  catch{h.persisted=false;}
 }
 function book(scope:string){
  const get=(page:string)=>history(scope,page);
  function replace(page:string,lines:readonly string[]):boolean{
   const h=get(page);if(!validLines(lines)||same(h.lines,lines))return false;
   h.past.push(h.lines);if(h.past.length>HISTORY_LIMIT)h.past.shift();
   h.lines=[...lines];h.future=[];persist(scope,page,h);return true;
  }
  function step(page:string,redo:boolean){
   const h=get(page),from=redo?h.future:h.past,to=redo?h.past:h.future;
   const next=from.pop();if(!next)return false;
   to.push(h.lines);h.lines=next;persist(scope,page,h);return true;
  }
  return {
   lines:(page:string):readonly string[]=>[...get(page).lines],
   replace,undo:(page:string)=>step(page,false),redo:(page:string)=>step(page,true),
   canUndo:(page:string)=>get(page).past.length>0,canRedo:(page:string)=>get(page).future.length>0,
   persisted:(page:string)=>get(page).persisted
  };
 }
 return {book};
}
export type WorkingBook=ReturnType<ReturnType<typeof createWorkingPadStore>['book']>;
export function browserWorkingPadStore(){
 let storage:PadStorage|undefined;try{storage=window.localStorage;}catch{/* privacy settings */}
 return createWorkingPadStore(storage);
}
export function insertWorkingText(line:string,start:number,end:number,text:string,caretOffset=text.length){
 const a=Math.max(0,Math.min(line.length,start)),b=Math.max(a,Math.min(line.length,end));
 const value=line.slice(0,a)+text+line.slice(b);
 if(value.length>MAX_LINE_LENGTH||/[\r\n]/.test(value))return undefined;
 return {value,caret:a+Math.max(0,Math.min(text.length,caretOffset))};
}
