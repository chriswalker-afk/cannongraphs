import type {Level,Cannon} from '../levels/schema';
import type {Point} from '../engine/coordinates';
import {inventoryCannon} from '../levels/anchorSpec';
import type {LearningMode} from './learningModes';
import {parseConstantExpression} from '../engine/equations/linear';
import {exact,rational,add,subtract,multiply,divide,variable,number,operator,row,fraction,subscript,bracket,unknown,equality,value,type MathExpr,type MathEquality,type Rational} from './mathNotation';
export interface NotebookDestination{readonly id:string;readonly label:string;readonly point:Point;readonly unavailable?:string}
export function canUseLinearNotebook(mode:LearningMode,level:Level,source:Cannon|undefined):boolean{
 // Some advanced levels specify irrational anchor coordinates in a prose
 // note. Never pretend their floating representation is an exact rational.
 return mode==='cadet'&&!!source&&source.type==='linear'&&!source.lift&&inventoryCannon(level,source.id)?.lockedShape===undefined&&!level.exactCoordinateNote;
}
export function notebookDestinations(level:Level,source:Cannon):readonly NotebookDestination[]{
 // Only actual mounted cannons and exit; no reference route, geometry
 // search, scoring, obstacle prediction, gems or unoccupied anchor points.
 const targets=[...level.cannons.filter(c=>c.id!==source.id).map(c=>({id:c.id,label:'Cannon '+c.id,point:c.position})),{id:'exit',label:'Exit',point:level.exit}];
 return targets.map(t=>({...t,...(t.point.x===source.position.x?{unavailable:'Same x-coordinate: a vertical line is not a function of x.'}:(t.point.x-source.position.x)*source.direction<0?{unavailable:'Behind this cannon’s firing direction.'}:{})}));
}
export function notebookGeometryKey(level:Level,selected:string){
 return JSON.stringify([level.id,level.exactCoordinateNote??null,selected,level.cannons.map(c=>[c.id,c.type,c.direction,c.position.x,c.position.y,c.lift??null,inventoryCannon(level,c.id)?.lockedShape??null]),level.exit.x,level.exit.y]);
}
export const stepIds=['dx','dy','m','c','start','end'] as const;
export type HelpStep=typeof stepIds[number];
export const helpTitles=['Horizontal change','Vertical change','Gradient','Intercept','Check the starting point','Check the destination'] as const;
export const helpPrompts=['Subtract the start x-coordinate from the destination x-coordinate. Keep the sign.','Subtract the start y-coordinate from the destination y-coordinate. Keep the sign.','Divide the vertical change by the horizontal change.','Use your gradient and the starting point to isolate the constant.','Substitute the starting x-coordinate into your own equation. What height do you get?','Substitute the destination x-coordinate. Does your equation give the marked height?'] as const;
export const helpFields=['Horizontal change, delta x','Vertical change, delta y','Gradient m','Intercept c','Height at starting point','Height at destination'] as const;
export const hintNames=['No hint','Guiding question','Formula','Substitution','Partial working','Worked step'] as const;
export interface LinearCalculation{readonly from:Point;readonly to:Point;readonly expected:readonly Rational[]}
export function linearCalculation(from:Point,to:Point):LinearCalculation{
 const x1=exact(from.x),y1=exact(from.y),x2=exact(to.x),y2=exact(to.y),dx=subtract(x2,x1),dy=subtract(y2,y1);
 if(!dx.n)throw new RangeError('Vertical line: the horizontal change is zero.');
 const m=divide(dy,dx),c=subtract(y1,multiply(m,x1));
 return {from,to,expected:[dx,dy,m,c,add(multiply(m,x1),c),add(multiply(m,x2),c)]};
}
export interface NotebookAnswer{readonly text:string;readonly correct:boolean;readonly tier:number;readonly feedback:string}
const blank=():NotebookAnswer=>({text:'',correct:false,tier:0,feedback:''});
export interface NotebookDraft{readonly target:string;readonly page:number;readonly answers:readonly NotebookAnswer[]}
export const newNotebookDraft=(target='',count:number=stepIds.length):NotebookDraft=>({target,page:0,answers:Array.from({length:count},blank)});
export function editNotebookAnswer(d:NotebookDraft,text:string):NotebookDraft{
 if(d.answers[d.page].text===text)return d;
 return {...d,answers:d.answers.map((a,i)=>i<d.page?a:i===d.page?{...a,text,correct:false,feedback:''}:{...a,correct:false,feedback:''})};
}
export function checkNotebookAnswer(d:NotebookDraft,calculation:{readonly expected:readonly Rational[]}):NotebookDraft{
 let correct=false,feedback='';
 try{
  const input=parseConstantExpression(d.answers[d.page].text),expected=calculation.expected[d.page];
  correct=BigInt(input.numerator)===expected.n&&BigInt(input.denominator)===expected.d;
  feedback=correct?'Correct. This step is checked.':'Not quite. Check the sign, order and arithmetic, or request a hint.';
 }catch{feedback='Enter a valid exact number, fraction, decimal or constant arithmetic expression.';}
 return {...d,answers:d.answers.map((a,i)=>i===d.page?{...a,correct,feedback}:a)};
}
export function notebookPage(d:NotebookDraft,delta:-1|1):NotebookDraft{
 if(delta===1&&!d.answers[d.page].correct)return d;
 return {...d,page:Math.max(0,Math.min(d.answers.length-1,d.page+delta))};
}
export function notebookHint(d:NotebookDraft):NotebookDraft{
 return {...d,answers:d.answers.map((a,i)=>i===d.page?{...a,tier:Math.min(5,a.tier+1)}:a)};
}
export const notebookComplete=(d:NotebookDraft)=>d.answers.every(a=>a.correct);
const x=variable('x'),y=variable('y'),m=variable('m'),c=variable('c'),dx=variable('Δx'),dy=variable('Δy'),minus=operator('−'),plus=operator('+'),times=operator('×');
const indexed=(v:MathExpr,i:number)=>subscript(v,number(String(i)));
const signed=(r:Rational)=>r.n<0n?bracket(value(r)):value(r);
const diff=(a:Rational,b:Rational)=>row(value(a),minus,signed(b));
export interface NotebookHint {readonly text:string;readonly maths:readonly MathEquality[]}
export function hintFor(calculation:LinearCalculation,index:number,tier:number):NotebookHint{
 const {from,to,expected}=calculation,[dxr,dyr,mr,cr]=expected,x1=exact(from.x),x2=exact(to.x),y1=exact(from.y),y2=exact(to.y);
 const lhs=[dx,dy,m,c,y,y][index];
 const formulas=[row(indexed(x,2),minus,indexed(x,1)),row(indexed(y,2),minus,indexed(y,1)),fraction(dy,dx),row(y,minus,m,times,x),row(m,times,x,plus,c),row(m,times,x,plus,c)];
 const substitution=[diff(x2,x1),diff(y2,y1),fraction(value(dyr),signed(dxr)),row(value(y1),minus,signed(mr),times,signed(x1)),row(signed(mr),times,signed(x1),plus,signed(cr)),row(signed(mr),times,signed(x2),plus,signed(cr))];
 const quotientNumerator=dyr.n*dxr.d,quotientDenominator=dyr.d*dxr.n;
 const abs=(v:bigint)=>v<0n?-v:v;
 let gcd=abs(quotientNumerator),divisor=abs(quotientDenominator);while(divisor){const next=gcd%divisor;gcd=divisor;divisor=next;}
 const unreducedSign=quotientDenominator<0n?-1n:1n;
 const simplification=gcd>1n?fraction(row(value(rational(quotientNumerator*unreducedSign)),operator('÷'),value(rational(gcd))),row(value(rational(quotientDenominator*unreducedSign)),operator('÷'),value(rational(gcd)))):fraction(value(rational(quotientNumerator*unreducedSign)),value(rational(quotientDenominator*unreducedSign)));
 const partial=[row(value(x2),plus,signed(rational(-x1.n,x1.d))),row(value(y2),plus,signed(rational(-y1.n,y1.d))),simplification,row(value(y1),minus,signed(multiply(mr,x1))),row(value(multiply(mr,x1)),plus,signed(cr)),row(value(multiply(mr,x2)),plus,signed(cr))];
 if(tier<=0)return {text:'',maths:[]};
 if(tier===1)return {text:['Which point is the destination? Subtract its start x-coordinate.','Did the height rise or fall from the start?','Which change belongs in the numerator?','What must you subtract from both sides of the straight-line equation?','What is the starting x-coordinate?','What is the destination x-coordinate?'][index],maths:[]};
 const maths=[equality(lhs,formulas[index])];
 if(tier>=3)maths.push(equality(lhs,substitution[index]));
 if(tier>=4){
  // Don't print a duplicate row when the partial expression is already
  // exactly the substitution. Leave a blank until the explicit worked step.
  if(JSON.stringify(partial[index])!==JSON.stringify(substitution[index]))maths.push(equality(lhs,partial[index]));
  maths.push(equality(lhs,tier===5?value(expected[index]):unknown()));
 }
 return {text:tier===2?'Use this formula.':tier===3?'Substitute the marked coordinates or your checked values.':tier===4?'Finish this arithmetic yourself.':'Here is the worked step. Enter the result yourself before continuing.',maths};
}
export function exactText(r:Rational):string{return String(r.n).replace('-','−')+(r.d===1n?'':'/'+r.d);}
export function checkedEquation(calculation:LinearCalculation):MathEquality{
 const mr=calculation.expected[2],cr=calculation.expected[3];
 const term=mr.n===mr.d?x:mr.n===-mr.d?row(minus,x):row(value(mr),x);
 const rhs=mr.n===0n?value(cr):cr.n===0n?term:row(term,cr.n<0n?minus:plus,value(rational(cr.n<0n?-cr.n:cr.n,cr.d)));
 return equality(y,rhs);
}
