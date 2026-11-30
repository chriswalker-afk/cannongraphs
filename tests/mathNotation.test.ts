import {test} from 'node:test';
import assert from 'node:assert/strict';
import {exact,rational,value,spoken,spokenEquality,variable,number,superscript,fraction,subscript,add,divide} from '../src/game/mathNotation';
import {lineNotebook} from '../src/game/lineNotebook';
test('exact rationals normalize signed fractions and scientific decimal coordinates',()=>{
 assert.deepEqual(exact(-.125),rational(-1n,8n));
 assert.deepEqual(exact(1e-7),rational(1n,10000000n));
 assert.deepEqual(exact(1e21),rational(1000000000000000000000n));
 assert.deepEqual(rational(4n,-6n),rational(-2n,3n));
 assert.deepEqual(add(rational(1n,3n),rational(1n,6n)),rational(1n,2n));
 assert.throws(()=>divide(rational(1n),rational(0n)),/Zero denominator/);
 assert.throws(()=>exact(Infinity),/Finite/);
});
test('notation tree retains exact negative fractions, indices and powers with spoken equivalents',()=>{
 assert.equal(spoken(value(rational(-3n,4n))),'minus fraction 3 over 4 end fraction');
 assert.equal(spoken(subscript(variable('x'),number('2'))),'x sub 2');
 assert.equal(spoken(superscript(variable('x'),number('2'))),'x to the power 2');
 assert.equal(fraction(number('1'),number('2')).kind,'fraction');
});
test('notebook derives exact positive, negative and fractional linear equations and checks both anchors',()=>{
 const a=lineNotebook({x:1,y:3},{x:4,y:6});
 assert.deepEqual(a.gradient,rational(1n));assert.deepEqual(a.intercept,rational(2n));
 assert.equal(spokenEquality(a.pages[0].worked[1]),'m equals fraction 6 minus 3 over 4 minus 1 end fraction');
 assert.equal(spokenEquality(a.pages[1].worked.at(-1)!),'c equals 2');
 assert.equal(spokenEquality(a.pages[2].worked[0]),'y equals x plus 2');
 const b=lineNotebook({x:4,y:6},{x:8,y:2});
 assert.deepEqual(b.gradient,rational(-1n));assert.deepEqual(b.intercept,rational(10n));
 assert.equal(spokenEquality(b.pages[0].guided.at(-1)!),'m equals unknown');
 assert.equal(spokenEquality(b.pages[1].guided.at(-1)!),'c equals unknown');
 const c=lineNotebook({x:-.5,y:1.25},{x:1,y:.75});
 assert.deepEqual(c.gradient,rational(-1n,3n));assert.deepEqual(c.intercept,rational(13n,12n));
 assert.equal(spokenEquality(c.pages[2].worked[0]),'y equals minus fraction 1 over 3 end fraction x plus fraction 13 over 12 end fraction');
 const horizontal=lineNotebook({x:0,y:-2},{x:3,y:-2});
 assert.equal(spokenEquality(horizontal.pages[2].worked[0]),'y equals minus 2');
 assert.throws(()=>lineNotebook({x:2,y:3},{x:2,y:4}),/vertical line/);
});
