import {readdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
const root=process.argv[2]??'graph-first-evidence';
async function load(dir){
 const result=new Map();
 for(const viewport of await readdir(dir)){
  for(const f of await readdir(join(dir,viewport))){
   if(!f.endsWith('.json'))continue;
   const v=JSON.parse(await readFile(join(dir,viewport,f),'utf8'));
   result.set(v.name,v);
  }
 }
 return result;
}
const before=await load(join(root,'before')),after=await load(join(root,'after')),errors=[];
const fmt=n=>Math.round(n);
let report='# PR58 actual coordinate-plane comparison\n\nExact baseline: aa84546ff9c167d7971ccf695cf20f1c424d1daf. All dimensions are CSS pixels at device scale factor 1; plots preserve equal x/y unit scales.\n\n| Viewport / scene | Stage before | Stage after | Plot before | Plot after | Unit-scale change |\n|---|---:|---:|---:|---:|---:|\n';
for(const [key,b] of [...before.entries()].sort(([a],[b])=>a.localeCompare(b))){
 const a=after.get(key);
 if(!a){errors.push('Missing candidate evidence '+key);continue;}
 const gain=100*(a.scaleX/b.scaleX-1);
 report+='| '+key+' | '+fmt(b.stage.w)+'×'+fmt(b.stage.h)+' | '+fmt(a.stage.w)+'×'+fmt(a.stage.h)+' | '+fmt(b.graph.w)+'×'+fmt(b.graph.h)+' | '+fmt(a.graph.w)+'×'+fmt(a.graph.h)+' | '+gain.toFixed(1)+'% |\n';
 // Width-limited phones may have little gain. Never buy stage height by
 // shrinking the actual equal-scale coordinate plane.
 if(a.scaleX<b.scaleX-.35)errors.push(key+': actual unit scale regressed ('+gain.toFixed(1)+'%)');
 if(a.width>=1024&&a.height>=600&&!key.includes('world-8')&&a.stage.h<a.height*.70-2)errors.push(key+': laptop stage is under 70%');
 if((a.width>=1024&&a.height>=600||a.width===844&&a.height===390)&&a.footer.y+a.footer.h>a.height+2)errors.push(key+': launch controls below viewport');
}
for(const [key,a] of after){
 if(!a.focus)continue;
 const normal=after.get(key.replace(/-focus$/,''));
 if(!normal||a.scaleX<normal.scaleX-.35)errors.push(key+': focus view shrank the coordinate plane');
 if(a.width===844&&a.height===390&&a.footer.y+a.footer.h>a.height+2)errors.push(key+': focus launch controls below viewport');
}
if(before.size!==60||after.size!==78)errors.push('Expected 60 baseline and 78 candidate measurements; got '+before.size+' / '+after.size);
report+='\n## Automated comparison\n'+(errors.length?errors.map(e=>'- FAIL: '+e).join('\n'):'All measured comparison gates passed.')+'\n\nOriginal-resolution graphical inspection is a separate, manual acceptance gate.\n';
await writeFile(join(root,'comparison.md'),report);
console.log(report);
if(errors.length)process.exitCode=1;
