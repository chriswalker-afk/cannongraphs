import {isAdvanced,parseFunctionExpression,type CannonEquation,type FunctionExpression} from '../engine/equations/advanced';
import {equationCoefficients} from '../engine/equations/linear';
import {bracket,equality,fraction,number,operator,polynomial,row,subscript,superscript,variable,type MathEquality,type MathExpr} from './mathNotation';

export function polynomialFlightNotation(equation:CannonEquation):MathEquality|undefined{
 const coefficients=isAdvanced(equation)?equation.coefficients:equationCoefficients(equation);
 if(!coefficients)return undefined;
 const rhs=polynomial(coefficients.map(({numerator,denominator})=>({n:BigInt(numerator),d:BigInt(denominator)})));
 return equality(variable('y'),rhs);
}

const precedence={sum:1,product:2,sign:3,power:4,atom:5};
const group=(expr:MathExpr,needed:boolean)=>needed?bracket(expr):expr;
const isZero=(expr:FunctionExpression)=>expr.kind==='number'&&/^(?:0+(?:\.0*)?|\.0+)$/.test(expr.text);
const isOne=(expr:FunctionExpression)=>expr.kind==='number'&&/^0*1(?:\.0*)?$/.test(expr.text);

function separateSign(expr:FunctionExpression):{magnitude:FunctionExpression;negative:boolean}{
 if(expr.kind==='unary'){
  const {magnitude,negative}=separateSign(expr.arg);
  return {magnitude,negative:negative!==(expr.op==='-')};
 }
 if(expr.kind==='binary'&&(expr.op==='*'||expr.op==='/')){
  const left=separateSign(expr.left),right=separateSign(expr.right);
  return {magnitude:{...expr,left:left.magnitude,right:right.magnitude},negative:left.negative!==right.negative};
 }
 return {magnitude:expr,negative:false};
}

// Use the same expression tree as the flight engine. The numeric spelling
// keeps symbols and exact fractions in the submitted function.
function functionNotation(expr:FunctionExpression,minimum=0):MathExpr{
 switch(expr.kind){
 case 'number':
  if(expr.text==='pi'||expr.text==='e')return variable(expr.text==='pi'?'π':'e');
  return number(expr.text.startsWith('.')?'0'+expr.text:expr.text);
 case 'x':
  return variable('x');
 case 'call':{
  const argument=functionNotation(expr.arg);
  if(expr.name==='exp')return group(superscript(variable('e'),argument),minimum>precedence.power);
  const name=expr.name==='log'?subscript(variable('log'),number('10')):variable(expr.name);
  return row(name,bracket(argument));
 }
 case 'unary':{
  if(expr.op==='+')return functionNotation(expr.arg,minimum);
  const negative=row(operator('−'),functionNotation(expr.arg,precedence.power));
  return group(negative,minimum>precedence.sign);
 }
 }

 const {left,right,op}=expr;
 if(op==='/')return group(fraction(functionNotation(left),functionNotation(right)),minimum===precedence.atom);
 if(op==='^'){
  const power=superscript(functionNotation(left,precedence.atom),functionNotation(right));
  return group(power,minimum>precedence.power);
 }
 if(op==='*'){
  if(isOne(left))return functionNotation(right,minimum);
  if(isOne(right))return functionNotation(left,minimum);
  const factor=functionNotation(right,precedence.sign);
  const first=factor.kind==='row'?factor.children[0]:factor;
  const implicit=first.kind==='atom'&&(first.tag==='mi'||first.text==='(');
  const product=row(functionNotation(left,precedence.product),operator(implicit?'\u2062':'×'),factor);
  return group(product,minimum>precedence.product);
 }
 if(isZero(right))return functionNotation(left,minimum);
 if(op==='+'&&isZero(left))return functionNotation(right,minimum);
 const {magnitude,negative}=separateSign(right);
 const subtract=(op==='-')!==negative;
 const term=functionNotation(magnitude,subtract?precedence.product:precedence.sum);
 return group(row(functionNotation(left,precedence.sum),operator(subtract?'−':'+'),term),minimum>precedence.sum);
}

export function flightEquationNotation(equation:CannonEquation,source:string):MathEquality{
 return polynomialFlightNotation(equation)??equality(variable('y'),functionNotation(parseFunctionExpression(source)));
}
