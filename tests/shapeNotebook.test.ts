import {test} from 'node:test';
import assert from 'node:assert/strict';
import {quadraticCalculation,lockedCalculation,constraintFromInput,shapeHint,canUseCalculationNotebook} from '../src/game/shapeNotebook';
import {rational,spokenEquality} from '../src/game/mathNotation';
import type {Cannon} from '../src/levels/schema';
import {worlds} from '../src/levels/catalog';
const p=(x:number,y:number)=>({x,y});
const result=(r:ReturnType<typeof quadraticCalculation>)=>{if(!r.ok)throw Error(r.reason);return r.calculation;};
test('chosen leading coefficient determines exact remaining coefficients',()=>{
 const q=result(quadraticCalculation(p(-.5,1.25),p(1,.75),constraintFromInput('leading','1/2')));
 assert.deepEqual(q.coefficients,[rational(1n,2n),rational(-7n,12n),rational(5n,6n)]);
 assert.deepEqual(q.expected.slice(-2),[rational(5n,4n),rational(3n,4n)]);
});
test('single root yields factorised form; redundant and contradictory roots rejected',()=>{
 const q=result(quadraticCalculation(p(1,1),p(3,9),constraintFromInput('root','0')));
 assert.deepEqual(q.coefficients,[rational(1n),rational(0n),rational(0n)]);
 assert.equal(quadraticCalculation(p(1,0),p(3,9),constraintFromInput('root','1')).ok,false);
 assert.equal(quadraticCalculation(p(1,1),p(3,9),constraintFromInput('root','1')).ok,false);
 assert.equal(quadraticCalculation(p(1,1),p(3,3),constraintFromInput('root','0')).ok,false);
});
test('two roots allow repeated roots, reject undetermined scale or inconsistent heights',()=>{
 const q=result(quadraticCalculation(p(1,1),p(3,9),constraintFromInput('roots','0','0')));
 assert.deepEqual(q.coefficients,[rational(1n),rational(0n),rational(0n)]);
 assert.equal(quadraticCalculation(p(1,0),p(3,0),constraintFromInput('roots','1','3')).ok,false);
 assert.equal(quadraticCalculation(p(1,1),p(3,8),constraintFromInput('roots','0','0')).ok,false);
});
test('vertex form accepts a marked vertex, rejects inconsistent and zero scales',()=>{
 const q=result(quadraticCalculation(p(1,1),p(3,9),constraintFromInput('vertex','1','1')));
 assert.deepEqual(q.coefficients,[rational(2n),rational(-4n),rational(3n)]);
 assert.equal(quadraticCalculation(p(1,1),p(3,9),constraintFromInput('vertex','0','1')).ok,false);
 assert.equal(quadraticCalculation(p(1,1),p(3,1),constraintFromInput('vertex','1','1')).ok,false);
 assert.equal(quadraticCalculation(p(1,1),p(3,9),constraintFromInput('leading','0')).ok,false);
 assert.equal(quadraticCalculation(p(1,1),p(1,9),constraintFromInput('leading','1')).ok,false);
 assert.throws(()=>constraintFromInput('vertex','0','sqrt(2)'));
});
test('locked shapes use only actual muzzle and selected target, preserve coefficients and report mismatches',()=>{
 const source:Cannon={id:'B',type:'quadratic',position:p(2,3),direction:1};
 const q=result(lockedCalculation(source,p(4,3),'-x^2/2+3x'));
 assert.deepEqual(q.coefficients,[rational(-1n,2n),rational(3n),rational(-1n)]);
 assert.equal(q.matches,true);
 const moved=result(lockedCalculation({...source,position:p(2.5,3)},p(4,3),'-x^2/2+3x'));
 assert.deepEqual(moved.coefficients,[rational(-1n,2n),rational(3n),rational(-11n,8n)]);
 assert.equal(moved.matches,false);
 const line=result(lockedCalculation({...source,type:'linear',position:p(-.5,1.25)},p(1,.75),'-x/3'));
 assert.deepEqual(line.coefficients,[rational(-1n,3n),rational(13n,12n)]);
 assert.equal(line.matches,true);
 assert.equal(lockedCalculation(source,p(2,8),'x^2').ok,false);
 assert.equal(lockedCalculation(source,p(1,8),'x^2').ok,false);
});
test('five hint stages only disclose the checked step; mode isolation',()=>{
 const q=result(quadraticCalculation(p(1,1),p(3,9),constraintFromInput('leading','1')));
 const st=q.steps[0];
 assert.deepEqual(shapeHint(st,0).maths,[]);assert.deepEqual(shapeHint(st,1).maths,[]);
 assert.match(spokenEquality(shapeHint(st,4).maths.at(-1)!),/unknown$/);
 assert.equal(spokenEquality(shapeHint(st,5).maths.at(-1)!),'b equals 0');
 const l=worlds[2].levels[0],source=l.cannons[0];
 assert.equal(canUseCalculationNotebook('cadet',l,source),true);assert.equal(canUseCalculationNotebook('pilot',l,source),false);assert.equal(canUseCalculationNotebook('ace',l,source),false);
 assert.equal(canUseCalculationNotebook('cadet',{...l,exactCoordinateNote:'irrational'},source),false);
});
