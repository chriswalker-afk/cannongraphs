import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorkingPadStore,workingScope,cannonPage,GENERAL_PAGE,WORKING_PAD_PREFIX,insertWorkingText,MAX_LINE_LENGTH} from '../src/game/workingPad';
import {parseWorkingLine} from '../src/game/workingNotation';
import {spoken} from '../src/game/mathNotation';
const scope=workingScope('campaign','1-01','pilot'),a=cannonPage('A'),b=cannonPage('B');
function disk(){const data=new Map<string,string>();return {data,getItem:(key:string)=>data.get(key)??null,setItem:(key:string,value:string)=>{data.set(key,value);}};}
test('working pages and scope are independent, including custom revisions and modes',()=>{
 const store=createWorkingPadStore(),book=store.book(scope);
 book.replace(a,['m = 2','c = -3']);book.replace(b,['x^2']);book.replace(GENERAL_PAGE,['# route']);
 assert.deepEqual(book.lines(a),['m = 2','c = -3']);assert.deepEqual(book.lines(b),['x^2']);assert.deepEqual(book.lines(GENERAL_PAGE),['# route']);
 for(const other of [workingScope('campaign','1-02','pilot'),workingScope('campaign','1-01','ace'),workingScope('custom','1-01','pilot','1')])assert.deepEqual(store.book(other).lines(a),['']);
});
test('line insert/delete, clear, undo and redo preserve other pages',()=>{
 const book=createWorkingPadStore().book(scope);book.replace(a,['one','three']);book.replace(a,['one','two','three']);book.replace(b,['keep']);book.replace(a,['one','three']);book.replace(a,['']);
 assert.equal(book.undo(a),true);assert.deepEqual(book.lines(a),['one','three']);book.undo(a);assert.deepEqual(book.lines(a),['one','two','three']);book.redo(a);assert.deepEqual(book.lines(a),['one','three']);book.replace(a,['new']);assert.equal(book.canRedo(a),false);assert.deepEqual(book.lines(b),['keep']);
});
test('refresh restores exact raw notes; malformed data and blocked storage fail safely',()=>{
 const storage=disk(),book=createWorkingPadStore(storage).book(scope);book.replace(a,['frac(-3,7)','<img src=x onerror=alert(1)>']);assert.equal(book.persisted(a),true);
 assert.deepEqual(createWorkingPadStore(storage).book(scope).lines(a),book.lines(a));
 const key=[...storage.data.keys()][0];assert.ok(key.startsWith(WORKING_PAD_PREFIX));storage.data.set(key,'{"version":1,"lines":[12]}');
 const recovered=createWorkingPadStore(storage).book(scope);assert.deepEqual(recovered.lines(a),['']);assert.equal(recovered.persisted(a),false);recovered.replace(a,['new']);assert.equal(recovered.persisted(a),true);
 const blocked=createWorkingPadStore({getItem(){throw Error('blocked');},setItem(){throw Error('quota');}}).book(scope);blocked.replace(a,['still here']);assert.deepEqual(blocked.lines(a),['still here']);assert.equal(blocked.persisted(a),false);blocked.undo(a);assert.deepEqual(blocked.lines(a),['']);
});
test('insertion uses selection or cursor and never evaluates text',()=>{
 assert.deepEqual(insertWorkingText('m = + 4',4,4,'-2'),{value:'m = -2+ 4',caret:6});
 assert.deepEqual(insertWorkingText('a = xx',4,6,'(3, 4)'),{value:'a = (3, 4)',caret:10});
 assert.equal(insertWorkingText('a'.repeat(MAX_LINE_LENGTH),1,1,'x'),undefined);
 assert.equal(insertWorkingText('a',0,0,'\n'),undefined);
});
test('notation produces structured fractions, powers, roots and annotations without solving',()=>{
 const value=parseWorkingLine('m = frac(5-2,8-1)');assert.match(spoken(value),/fraction 5 minus 2 over 8 minus 1 end fraction/);
 assert.equal(parseWorkingLine('1/2').kind,'fraction');assert.equal(parseWorkingLine('x^2').kind,'superscript');assert.equal(parseWorkingLine('sqrt(9)').kind,'root');
 assert.equal(spoken(parseWorkingLine('# try another point')),'try another point');
 assert.equal(spoken(parseWorkingLine('frac(2,')),'frac(2,');
 assert.equal(spoken(parseWorkingLine('<script>alert(1)</script>')),'<script>alert(1)</script>');
});
