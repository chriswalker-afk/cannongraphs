import {readFile,readdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
const root=process.argv[2]??'linear-notebook-evidence',errors=[];
const sizes=['1440x900','1366x768','1280x720','1024x600','844x390','390x844'];
const states=['idle','editor','choose','incorrect','gradient-independent','gradient-worked','intercept-partial','checked','return','complete'];
let report='# PR60 exact PR59 baseline and candidate notebook screenshots\n\n| Viewport / state | PR59 plot | PR60 plot | Dock | Overlap | Label collisions |\n|---|---:|---:|---|---:|---:|\n';
const fmt=m=>Math.round(m.graph.w)+'×'+Math.round(m.graph.h);
for(const s of sizes){
 const beforeIdle=JSON.parse(await readFile(join(root,'before',s,'idle.json'),'utf8')),beforeComplete=JSON.parse(await readFile(join(root,'before',s,'complete.json'),'utf8'));
 for(const state of states){
  // Compare planning states to planning and completion to completion;
  // the existing completion HUD has a different height on both builds.
  const before=state==='complete'?beforeComplete:beforeIdle;
  const a=JSON.parse(await readFile(join(root,'after',s,state+'.json'),'utf8'));
  report+='| '+s+' / '+state+' | '+fmt(before)+' | '+fmt(a)+' | '+(a.dock??'—')+' | '+a.overlap+' | '+a.collisions+' |\n';
  if(Math.abs(a.graph.w-before.graph.w)>1.5||Math.abs(a.graph.h-before.graph.h)>1.5)errors.push(s+'/'+state+': plot dimension changed');
  if(a.overlap>.5||a.collisions)errors.push(s+'/'+state+': overlap');
 }
}
report+='\n'+(errors.length?errors.map(e=>'FAIL '+e).join('\n'):'All measured notebook gates passed.')+'\nManual inspection of original PNGs remains required.\n';
await writeFile(join(root,'comparison.md'),report);console.log(report);if(errors.length)process.exitCode=1;
