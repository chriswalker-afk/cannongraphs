import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseConstantExpression} from '../src/engine/equations/linear';
import {rational,spokenEquality} from '../src/game/mathNotation';
import {canUseLinearNotebook,notebookDestinations,notebookGeometryKey,linearCalculation,newNotebookDraft,editNotebookAnswer,checkNotebookAnswer,notebookPage,notebookHint,notebookComplete,hintFor,checkedEquation} from '../src/game/linearHelp';
import {worlds} from '../src/levels/catalog';
import type {Level,Cannon} from '../src/levels/schema';
test('constant parser accepts equivalent exact arithmetic, decimals, unicode signs, and rejects variables and invalid expressions',()=>{
 for(const expression of ['1/3','2/6','(3-1)/6','2 ÷ 6'])assert.deepEqual(parseConstantExpression(expression),{numerator:'1',denominator:'3'});
 assert.deepEqual(parseConstantExpression('−0.125'),{numerator:'-1',denominator:'8'});
 assert.deepEqual(parseConstantExpression('(1+2)^2/6'),{numerator:'3',denominator:'2'});
 for(const expression of ['','x-x','y=1','1/0','1//2','2^100','2e2','alert(1)','9'.repeat(100),'('.repeat(200)])assert.throws(()=>parseConstantExpression(expression));
});
test('exact notebook calculations cover fractional, negative, horizontal and leftward flights',()=>{
 const a=linearCalculation({x:-.5,y:1.25},{x:1,y:.75});
 assert.deepEqual(a.expected,[rational(3n,2n),rational(-1n,2n),rational(-1n,3n),rational(13n,12n),rational(5n,4n),rational(3n,4n)]);
 const b=linearCalculation({x:8,y:1},{x:-4,y:5});
 assert.deepEqual(b.expected,[rational(-12n),rational(4n),rational(-1n,3n),rational(11n,3n),rational(1n),rational(5n)]);
 const h=linearCalculation({x:3,y:-2},{x:-4,y:-2});assert.equal(spokenEquality(checkedEquation(h)),'y equals minus 2');
 assert.throws(()=>linearCalculation({x:1,y:0},{x:1,y:3}),/Vertical/);
});
test('draft and exact checking require every step, tolerate equivalent expressions and invalidate downstream checks on revision',()=>{
 const calc=linearCalculation({x:2,y:1},{x:10,y:5});let d=newNotebookDraft('exit');
 assert.equal(notebookPage(d,1),d);assert.equal(notebookComplete(d),false);
 d=checkNotebookAnswer(editNotebookAnswer(d,'8.0000000000000001'),calc);assert.equal(d.answers[0].correct,false);
 d=checkNotebookAnswer(editNotebookAnswer(d,'x'),calc);assert.match(d.answers[0].feedback,/valid exact/);
 for(const [i,s] of ['16/2','4.0','2/4','0','1','5'].entries()){
  assert.equal(d.page,i);d=checkNotebookAnswer(editNotebookAnswer(d,s),calc);assert.ok(d.answers[i].correct);
  if(i<5)d=notebookPage(d,1);
 }
 assert.equal(notebookComplete(d),true);d=notebookPage(d,-1);assert.equal(d.answers[d.page].text,'1');d=editNotebookAnswer(d,'2');assert.equal(notebookComplete(d),false);assert.equal(d.answers[5].correct,false);assert.equal(d.answers[5].text,'5');
});
test('the five hint stages show only requested calculation and final answer only in worked step',()=>{
 const calc=linearCalculation({x:3,y:2},{x:12,y:8});let d=newNotebookDraft('exit');
 const shown=(i:number,t:number)=>hintFor(calc,i,t).maths.map(spokenEquality);
 assert.deepEqual(shown(0,0),[]);assert.deepEqual(shown(0,1),[]);
 assert.deepEqual(shown(0,2),['Δx equals x sub 2 minus x sub 1']);
 assert.deepEqual(shown(0,3).at(-1),'Δx equals 12 minus 3');
 assert.equal(shown(0,4).at(-1),'Δx equals unknown');assert.equal(shown(0,5).at(-1),'Δx equals 9');
 assert.equal(shown(2,4).at(-1),'m equals unknown');assert.equal(shown(2,5).at(-1),'m equals fraction 2 over 3 end fraction');
 assert.equal(shown(3,4).at(-1),'c equals unknown');assert.equal(shown(3,5).at(-1),'c equals 0');
 for(let i=0;i<8;i++)d=notebookHint(d);assert.equal(d.answers[0].tier,5);assert.equal(d.answers[1].tier,0);assert.equal(d.answers[0].text,'');assert.equal(d.answers[0].correct,false);
});
test('destination order is authored, never inferred; vertical and backward targets are explained, mode and locked state are isolated',()=>{
 const original=worlds[0].levels[0],source:Cannon={id:'A',type:'linear',position:{x:2,y:1},direction:1};
 const l:Level={...original,cannons:[source,{...source,id:'B',position:{x:2,y:5}},{...source,id:'C',position:{x:1,y:3}},{...source,id:'D',position:{x:4,y:0}}],exit:{x:8,y:1}};
 const choices=notebookDestinations(l,source);assert.deepEqual(choices.map(c=>c.id),['B','C','D','exit']);
 assert.match(choices[0].unavailable!,/vertical/);assert.match(choices[1].unavailable!,/Behind/);assert.equal(choices[2].unavailable,undefined);assert.equal(choices[3].unavailable,undefined);
 assert.equal(canUseLinearNotebook('cadet',l,source),true);assert.equal(canUseLinearNotebook('pilot',l,source),false);assert.equal(canUseLinearNotebook('ace',l,source),false);
 assert.equal(canUseLinearNotebook('cadet',l,{...source,type:'quadratic'}),false);
 assert.equal(canUseLinearNotebook('cadet',l,{...source,lift:{minY:1,maxY:4,lockedShape:'x'}}),false);
 assert.equal(canUseLinearNotebook('cadet',{...l,exactCoordinateNote:'Exact x is irrational'},source),false);
 const left={...source,direction:-1 as const};assert.equal(notebookDestinations(l,left).find(c=>c.id==='C')?.unavailable,undefined);
 const k=notebookGeometryKey(l,'A');assert.notEqual(k,notebookGeometryKey(l,'D'));assert.notEqual(k,notebookGeometryKey({...l,exit:{x:9,y:1}},'A'));
 assert.notEqual(k,notebookGeometryKey({...l,cannons:l.cannons.map(c=>c.id==='D'?{...c,position:{x:4,y:2}}:c)},'A'));
});
