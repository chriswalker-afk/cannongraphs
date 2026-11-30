import type {Point} from '../engine/coordinates';
import {exact,subtract,multiply,divide,value,variable,number,operator,row,fraction,subscript,bracket,unknown,equality,type MathEquality,type MathExpr,type Rational} from './mathNotation';
const m=variable('m'),x=variable('x'),y=variable('y'),c=variable('c');
const minus=operator('−'),plus=operator('+'),times=operator('×');
const indexed=(v:MathExpr,n:number)=>subscript(v,number(String(n)));
const signed=(v:Rational)=>v.n<0n?bracket(value(v)):value(v);
export interface CalculationPage {readonly title:string;readonly prompt:string;readonly worked:readonly MathEquality[];readonly guided:readonly MathEquality[]}
export function lineNotebook(from:Point,to:Point){
 const x1=exact(from.x),y1=exact(from.y),x2=exact(to.x),y2=exact(to.y);
 const dx=subtract(x2,x1),dy=subtract(y2,y1);
 if(dx.n===0n)throw new RangeError('A vertical line cannot programme a linear cannon');
 const gradient=divide(dy,dx),intercept=subtract(y1,multiply(gradient,x1));
 const diff=(a:Rational,b:Rational)=>row(value(a),minus,signed(b));
 const gradientFormula=fraction(row(indexed(y,2),minus,indexed(y,1)),row(indexed(x,2),minus,indexed(x,1)));
 const gradientSubstitution=fraction(diff(y2,y1),diff(x2,x1));
 const general=row(m,x,plus,c);
 const substitute=row(signed(gradient),times,signed(x1),plus,c);
 const rearrange=row(value(y1),minus,signed(multiply(gradient,x1)));
 const equation=(v:MathExpr)=>{
  const term=gradient.n===0n?number('0'):gradient.n===gradient.d?v:gradient.n===-gradient.d?row(minus,v):row(value(gradient),v);
  if(intercept.n===0n)return term;
  if(gradient.n===0n)return value(intercept);
  return row(term,intercept.n<0n?minus:plus,value({n:intercept.n<0n?-intercept.n:intercept.n,d:intercept.d}));
 };
 const substitutionAt=(p:Rational)=>row(signed(gradient),times,signed(p),intercept.n<0n?minus:plus,value({n:intercept.n<0n?-intercept.n:intercept.n,d:intercept.d}));
 const pages:CalculationPage[]=[
  {title:'1 · Find the gradient',prompt:'Subtract destination minus start. Divide the rise by the run.',worked:[equality(m,gradientFormula),equality(m,gradientSubstitution),equality(m,value(gradient))],guided:[equality(m,gradientFormula),equality(m,gradientSubstitution),equality(m,unknown())]},
  {title:'2 · Find the intercept',prompt:'Substitute the starting point, then isolate the constant.',worked:[equality(y,general),equality(value(y1),substitute),equality(c,rearrange),equality(c,value(intercept))],guided:[equality(y,general),equality(c,row(y,minus,m,x)),equality(c,row(value(y1),minus,m,times,signed(x1))),equality(c,unknown())]},
  {title:'3 · Check both points',prompt:'Check that your equation gives both marked heights.',worked:[equality(y,equation(x)),equality(substitutionAt(x1),value(y1)),equality(substitutionAt(x2),value(y2))],guided:[equality(y,row(unknown(),x,plus,unknown())),equality(row(m,operator('×'),signed(x1),plus,c),value(y1)),equality(row(m,operator('×'),signed(x2),plus,c),value(y2))]}
 ];
 return {dx,dy,gradient,intercept,pages};
}
