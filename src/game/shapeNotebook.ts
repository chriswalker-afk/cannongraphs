import type {Point} from '../engine/coordinates';
import type {Cannon,Level} from '../levels/schema';
import type {LearningMode} from './learningModes';
import {inventoryCannon} from '../levels/anchorSpec';
import {equationCoefficients,parseFlightEquation,parseConstantExpression} from '../engine/equations/linear';
import {exact,rational,add,subtract,multiply,divide,value,variable,number,operator,row,fraction,bracket,superscript,subscript,equality,unknown,type Rational,type MathExpr,type MathEquality} from './mathNotation';
import type {NotebookHint} from './linearHelp';

export type ConstraintKind='leading'|'root'|'roots'|'vertex';
export interface Constraint {kind:ConstraintKind;first:Rational;second?:Rational}
export interface CalculationStep {title:string;prompt:string;field:string;expected:Rational;lhs:MathExpr;formula:MathExpr;substitution:MathExpr;partial?:MathExpr}
export interface ShapeCalculation {steps:readonly CalculationStep[];expected:readonly Rational[];equation:MathEquality;coefficients:readonly Rational[];matches:boolean;locked:boolean}
export type CalculationResult={ok:true;calculation:ShapeCalculation}|{ok:false;reason:string};
const zero=rational(0n),two=rational(2n),x=variable('x'),y=variable('y'),a=variable('a'),b=variable('b'),c=variable('c'),d=variable('d'),r=variable('r'),s=variable('s'),h=variable('h'),k=variable('k'),f=variable('f');
const plus=operator('+'),minus=operator('−'),times=operator('×'),sq=(e:MathExpr)=>superscript(e,number('2'));
const neg=(v:Rational)=>rational(-v.n,v.d),same=(u:Rational,v:Rational)=>u.n===v.n&&u.d===v.d;
const signed=(v:Rational)=>v.n<0n?bracket(value(v)):value(v);
const ix=(v:MathExpr,i:number)=>subscript(v,number(String(i)));
const diff=(u:MathExpr,v:MathExpr)=>row(u,minus,v);
const prod=(...items:MathExpr[])=>row(...items.flatMap((e,i)=>i?[times,e]:[e]));
const sum=(...items:MathExpr[])=>row(...items.flatMap((e,i)=>i?[plus,e]:[e]));
const square=(v:Rational)=>multiply(v,v);
const fx=(arg:MathExpr)=>row(f,bracket(arg));
const shifted=(v:Rational)=>bracket(row(x,v.n<0n?plus:minus,value(v.n<0n?neg(v):v)));
const polynomial=(coeffs:readonly Rational[],arg:MathExpr=x):MathExpr=>{
 const terms:MathExpr[]=[];
 coeffs.forEach((v,i)=>{if(!v.n)return;const p=coeffs.length-1-i,mag=v.n<0n?neg(v):v;
  if(terms.length||v.n<0n)terms.push(v.n<0n?minus:plus);
  if(!p||!same(mag,rational(1n)))terms.push(value(mag));
  if(p)terms.push(p===2?sq(arg):arg);
 });return terms.length?row(...terms):value(zero);
};
const evaluate=(coeffs:readonly Rational[],arg:Rational)=>coeffs.reduce((acc,v)=>add(multiply(acc,arg),v),zero);
const fail=(reason:string):CalculationResult=>({ok:false,reason});
export function lockedShapeText(level:Level,source:Cannon):string|undefined{return source.lift?.lockedShape??inventoryCannon(level,source.id)?.lockedShape;}
export function canUseCalculationNotebook(mode:LearningMode,level:Level,source:Cannon|undefined):boolean{
 return mode==='cadet'&&!!source&&['linear','quadratic'].includes(source.type)&&!level.exactCoordinateNote;
}
export function parseNotebookConstant(text:string):Rational{
 const v=parseConstantExpression(text);return rational(BigInt(v.numerator),BigInt(v.denominator));
}
export function constraintFromInput(kind:ConstraintKind,first:string,second=''):Constraint{
 return {kind,first:parseNotebookConstant(first),...(['roots','vertex'].includes(kind)?{second:parseNotebookConstant(second)}:{})};
}
function step(title:string,prompt:string,field:string,expected:Rational,lhs:MathExpr,formula:MathExpr,substitution:MathExpr,partial?:MathExpr):CalculationStep{return {title,prompt,field,expected,lhs,formula,substitution,partial};}
function finish(steps:CalculationStep[],coefficients:readonly Rational[],from:Point,to:Point,rhs:MathExpr,locked=false):CalculationResult{
 const x1=exact(from.x),x2=exact(to.x),y1=exact(from.y),y2=exact(to.y);
 const first=evaluate(coefficients,x1),last=evaluate(coefficients,x2);
 if(!same(first,y1))return fail('The chosen constraints are inconsistent with the starting point.');
 const matches=same(last,y2);
 if(!locked&&!matches)return fail('The chosen constraints are inconsistent with the destination.');
 for(const [i,xx,yy] of [[1,x1,first],[2,x2,last]] as const){
  const terms=coefficients.map((v,j)=>{const p=coefficients.length-1-j;return p?prod(signed(v),p===2?sq(signed(xx)):signed(xx)):signed(v);});
  steps.push(step(i===1?'Check the starting point':'Evaluate the chosen destination','Substitute this marked x-coordinate into the equation you have calculated.','Calculated height',yy,ix(y,i),row(f,bracket(ix(x,i))),sum(...terms)));
 }
 return {ok:true,calculation:{steps,expected:steps.map(st=>st.expected),equation:equality(y,rhs),coefficients,matches,locked}};
}
export function quadraticCalculation(from:Point,to:Point,constraint:Constraint):CalculationResult{
 const x1=exact(from.x),y1=exact(from.y),x2=exact(to.x),y2=exact(to.y),dx=subtract(x2,x1),dy=subtract(y2,y1);
 if(!dx.n)return fail('Same x-coordinate: a quadratic is a function of x.');
 const u=constraint.first,v=constraint.second,steps:CalculationStep[]=[];
 let ar:Rational,br:Rational,cr:Rational,rhs:MathExpr;
 if(constraint.kind==='leading'){
  ar=u;if(!ar.n)return fail('A genuine quadratic requires a nonzero leading coefficient.');
  const dxSq=subtract(square(x2),square(x1));
  br=divide(subtract(dy,multiply(ar,dxSq)),dx);
  steps.push(step('Find the linear coefficient','Subtract the two substituted equations to eliminate c, then divide by the horizontal change.','Linear coefficient b',br,b,fraction(diff(diff(ix(y,2),ix(y,1)),prod(a,bracket(diff(sq(ix(x,2)),sq(ix(x,1)))))),diff(ix(x,2),ix(x,1))),fraction(diff(signed(dy),prod(signed(ar),signed(dxSq))),signed(dx)),fraction(value(subtract(dy,multiply(ar,dxSq))),signed(dx))));
  cr=subtract(y1,add(multiply(ar,square(x1)),multiply(br,x1)));
  steps.push(step('Find the constant','Substitute the starting point and isolate c.','Constant c',cr,c,diff(diff(ix(y,1),prod(a,sq(ix(x,1)))),prod(b,ix(x,1))),diff(diff(value(y1),prod(signed(ar),sq(signed(x1)))),prod(signed(br),signed(x1))),diff(value(y1),signed(add(multiply(ar,square(x1)),multiply(br,x1))))));
  rhs=polynomial([ar,br,cr]);
 }else if(constraint.kind==='root'){
  const t1=subtract(x1,u),t2=subtract(x2,u);
  if(!t1.n||!t2.n)return fail((!t1.n?y1:y2).n?'This root contradicts a marked nonzero height.':'That root repeats a marked point. Choose an independent constraint.');
  const q1=divide(y1,t1),q2=divide(y2,t2);
  ar=divide(subtract(q2,q1),dx);
  if(!ar.n)return fail('These three points imply a straight line, not a genuine quadratic.');
  const dr=subtract(q1,multiply(ar,x1));
  steps.push(step('Find the scale','Write y = (x − r)(ax + d). Divide each height by x − r, then subtract.','Leading coefficient a',ar,a,fraction(diff(fraction(ix(y,2),diff(ix(x,2),r)),fraction(ix(y,1),diff(ix(x,1),r))),diff(ix(x,2),ix(x,1))),fraction(diff(fraction(value(y2),signed(t2)),fraction(value(y1),signed(t1))),signed(dx)),fraction(value(subtract(q2,q1)),signed(dx))));
  steps.push(step('Find the other factor','Substitute the starting point into the remaining linear factor.','Constant d in the second factor',dr,d,diff(fraction(ix(y,1),diff(ix(x,1),r)),prod(a,ix(x,1))),diff(fraction(value(y1),signed(t1)),prod(signed(ar),signed(x1))),diff(value(q1),signed(multiply(ar,x1)))));
  br=subtract(dr,multiply(ar,u));cr=neg(multiply(u,dr));
  rhs=row(shifted(u),bracket(polynomial([ar,dr])));
 }else if(constraint.kind==='roots'||constraint.kind==='vertex'){
  if(v===undefined)return fail('Enter both values for this constraint.');
  const roots=constraint.kind==='roots',offset=roots?zero:v;
  const basis=(xx:Rational)=>roots?multiply(subtract(xx,u),subtract(xx,v)):square(subtract(xx,u));
  const t1=basis(x1),t2=basis(x2),z1=subtract(y1,offset),z2=subtract(y2,offset);
  if((!t1.n&&z1.n)||(!t2.n&&z2.n))return fail('The chosen roots or turning point contradict a marked height.');
  if(!t1.n&&!t2.n)return fail('Both marked points repeat the supplied constraints. The scale is undetermined.');
  const i=t1.n?1:2,xx=i===1?x1:x2,yy=i===1?y1:y2,t=i===1?t1:t2,z=i===1?z1:z2;
  ar=divide(z,t);if(!ar.n)return fail('These constraints give zero scale, not a genuine quadratic.');
  
  const denom=roots?prod(bracket(diff(ix(x,i),r)),bracket(diff(ix(x,i),s))):sq(bracket(diff(ix(x,i),h)));
  const subDen=roots?prod(signed(subtract(xx,u)),signed(subtract(xx,v))):sq(signed(subtract(xx,u)));
  steps.push(step('Find the scale',roots?'Use a marked point that is not a root in the factorised form.':'Use a marked point away from the turning point in completed-square form.','Scale a',ar,a,fraction(roots?ix(y,i):diff(ix(y,i),k),denom),fraction(roots?value(yy):diff(value(yy),signed(v)),subDen),fraction(value(z),signed(t))));
  br=neg(multiply(ar,roots?add(u,v):multiply(two,u)));cr=add(multiply(ar,roots?multiply(u,v):square(u)),offset);
  rhs=roots?row(value(ar),shifted(u),shifted(v)):sum(row(value(ar),sq(shifted(u))),signed(v));
 }else return fail('Choose a quadratic constraint.');
 return finish(steps,[ar,br,cr],from,to,rhs);
}
export function lockedCalculation(source:Cannon,to:Point,shape:string):CalculationResult{
 if(source.position.x===to.x)return fail('Same x-coordinate: a vertical path is not a function of x.');
 if((to.x-source.position.x)*source.direction<0)return fail('Behind this cannon’s firing direction.');
 const x1=exact(source.position.x),y1=exact(source.position.y);
 const coeffs=equationCoefficients(parseFlightEquation(shape,source.type==='quadratic'?'quadratic':'linear')).map(v=>rational(BigInt(v.numerator),BigInt(v.denominator)));
 if(coeffs.at(-1)!.n)return fail('Locked shape must have zero constant.');
 const base=evaluate(coeffs,x1),cr=subtract(y1,base),result=[...coeffs.slice(0,-1),cr];
 const symbolic=source.type==='quadratic'?sum(prod(a,sq(ix(x,1))),prod(b,ix(x,1))):prod(variable('m'),ix(x,1));
 const terms=coeffs.slice(0,-1).map((v,j)=>prod(signed(v),coeffs.length-1-j===2?sq(signed(x1)):signed(x1)));
 const steps=[step('Find the constant at this mount','The nonconstant coefficients are locked. Substitute the actual muzzle and isolate c. Moving the cannon changes only c, not its fixed shape.','Constant c',cr,c,diff(ix(y,1),bracket(symbolic)),diff(value(y1),bracket(sum(...terms))),diff(value(y1),signed(base)))];
 return finish(steps,result,source.position,to,polynomial(result),true);
}
export function lockedShapeMath(source:Cannon,shape:string):MathEquality{
 const coeffs=equationCoefficients(parseFlightEquation(shape,source.type==='quadratic'?'quadratic':'linear')).map(v=>rational(BigInt(v.numerator),BigInt(v.denominator)));
 return equality(fx(x),polynomial(coeffs));
}
export function shapeHint(st:CalculationStep,tier:number):NotebookHint{
 if(tier<=0)return {text:'',maths:[]};
 if(tier===1)return {text:st.prompt,maths:[]};
 const maths=[equality(st.lhs,st.formula)];
 if(tier>=3)maths.push(equality(st.lhs,st.substitution));
 if(tier>=4){if(st.partial&&JSON.stringify(st.partial)!==JSON.stringify(st.substitution))maths.push(equality(st.lhs,st.partial));maths.push(equality(st.lhs,tier===5?value(st.expected):unknown()));}
 return {text:tier===2?'Use this formula.':tier===3?'Substitute the marked coordinates and chosen constraints.':tier===4?'Finish the calculation yourself.':'Here is the worked step. Enter the result yourself.',maths};
}
