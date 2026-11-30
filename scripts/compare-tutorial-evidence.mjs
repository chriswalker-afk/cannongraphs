import {readFile,readdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
const root=process.argv[2]??'flight-school-evidence',before=join(root,'before'),after=join(root,'after');
const errors=[];let report='# PR59 Flight School original-resolution comparison\n\nBaseline PR58 61a1195b42a58f89ee7297b6de0c9fe79b14679f.\n\n| Viewport | Scene | Before plot | After plot | Labels colliding |\n|---|---|---:|---:|---:|\n';
const dims=r=>Math.round(r.graph.w)+'×'+Math.round(r.graph.h);
for(const size of await readdir(before)){
 const stages=['aim','coordinates','gradient','editor','flying','recovery','finish'],extra=['intercept','check','guided','optional-mistake','recovery-worked'];
 const a=await Promise.all([...stages,...extra].map(async key=>[key,JSON.parse(await readFile(join(after,size,key+'.json'),'utf8'))]));
 for(const [key,v] of a){
  const b=stages.includes(key)?JSON.parse(await readFile(join(before,size,key+'.json'),'utf8')):null;
  report+='| '+size+' | '+key+' | '+(b?dims(b):'—')+' | '+dims(v)+' | '+v.collisions.length+' |\n';
  if(b&&v.graph.w<b.graph.w-3.5)errors.push(size+'/'+key+': coordinate plane shrank');
  if(v.collisions.length)errors.push(size+'/'+key+': overlapping tutorial labels');
 }
 const comparable=a.filter(([key])=>['aim','coordinates','gradient','intercept','check','editor','guided','optional-mistake'].includes(key)).map(([,v])=>v);
 if(comparable.some(v=>Math.abs(v.graph.w-comparable[0].graph.w)>1.1||Math.abs(v.graph.h-comparable[0].graph.h)>1.1))errors.push(size+': lesson changed graph dimensions');
}
report+='\n'+(errors.length?errors.map(e=>'FAIL: '+e).join('\n'):'All mathematical plot and label comparison gates passed.')+'\nManual review of the PNGs is required before merge.\n';
await writeFile(join(root,'comparison.md'),report);console.log(report);if(errors.length)process.exitCode=1;
