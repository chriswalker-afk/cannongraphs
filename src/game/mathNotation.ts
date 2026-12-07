// Structured maths, independent of a particular renderer or puzzle.
// Every numeric value is an exact rational of the authored decimal.
export interface Rational {readonly n:bigint;readonly d:bigint}
export function rational(n:bigint,d=1n):Rational{
 if(d===0n)throw new RangeError('Zero denominator');
 if(d<0n){n=-n;d=-d;}
 let a=n<0n?-n:n,b=d;while(b){const r=a%b;a=b;b=r;}
 return {n:n/a,d:d/a};
}
export function exact(value:number):Rational{
 if(!Number.isFinite(value))throw new RangeError('Finite coordinate required');
 const [mantissa,exponent='0']=String(value).split('e'),[whole,decimal='']=mantissa.split('.');
 const places=decimal.length-Number(exponent),n=BigInt(whole+decimal);
 return places>=0?rational(n,10n**BigInt(places)):rational(n*10n**BigInt(-places));
}
export const add=(a:Rational,b:Rational)=>rational(a.n*b.d+b.n*a.d,a.d*b.d);
export const subtract=(a:Rational,b:Rational)=>rational(a.n*b.d-b.n*a.d,a.d*b.d);
export const multiply=(a:Rational,b:Rational)=>rational(a.n*b.n,a.d*b.d);
export const divide=(a:Rational,b:Rational)=>rational(a.n*b.d,a.d*b.n);
export type MathExpr=
 |{readonly kind:'atom';readonly tag:'mi'|'mn'|'mo'|'mtext';readonly text:string}
 |{readonly kind:'row';readonly children:readonly MathExpr[]}
 |{readonly kind:'root';readonly radicand:MathExpr}
 |{readonly kind:'fraction'|'subscript'|'superscript';readonly first:MathExpr;readonly second:MathExpr};
export const variable=(text:string):MathExpr=>({kind:'atom',tag:'mi',text});
export const number=(text:string):MathExpr=>({kind:'atom',tag:'mn',text});
export const operator=(text:string):MathExpr=>({kind:'atom',tag:'mo',text});
export const words=(text:string):MathExpr=>({kind:'atom',tag:'mtext',text});
export const row=(...children:MathExpr[]):MathExpr=>({kind:'row',children});
export const fraction=(first:MathExpr,second:MathExpr):MathExpr=>({kind:'fraction',first,second});
export const subscript=(first:MathExpr,second:MathExpr):MathExpr=>({kind:'subscript',first,second});
export const superscript=(first:MathExpr,second:MathExpr):MathExpr=>({kind:'superscript',first,second});
export const bracket=(v:MathExpr)=>row(operator('('),v,operator(')'));
export const unknown=()=>operator('?');
export function value(r:Rational):MathExpr{
 const abs=r.n<0n?-r.n:r.n;
 const magnitude=r.d===1n?number(String(abs)):fraction(number(String(abs)),number(String(r.d)));
 return r.n<0n?row(operator('−'),magnitude):magnitude;
}
export const coordinate=(v:number)=>value(exact(v));
export function polynomial(coefficients:readonly Rational[]):MathExpr{
 const terms:MathExpr[]=[],x=variable('x');
 for(const [index,coefficient] of coefficients.entries()){
  if(coefficient.n===0n)continue;
  const power=coefficients.length-1-index;
  const negative=coefficient.n<0n,magnitude=negative?-coefficient.n:coefficient.n;
  if(negative||terms.length)terms.push(operator(negative?'−':'+'));
  if(power===0||magnitude!==coefficient.d)terms.push(value({n:magnitude,d:coefficient.d}));
  if(power===1)terms.push(x);
  if(power>1)terms.push(superscript(x,number(String(power))));
 }
 return terms.length?row(...terms):number('0');
}
export interface MathEquality {readonly left:MathExpr;readonly right:MathExpr}
export const equality=(left:MathExpr,right:MathExpr):MathEquality=>({left,right});
export function spoken(e:MathExpr):string{
 switch(e.kind){
 case 'atom':return ({'−':'minus','+':'plus','×':'times','\u2062':'times','π':'pi','=':'equals','?':'unknown','(':'open bracket',')':'close bracket'} as Record<string,string>)[e.text]??e.text;
 case 'row':return e.children.map(spoken).join(' ');
 case 'root':return 'square root of '+spoken(e.radicand)+' end root';
 case 'fraction':return 'fraction '+spoken(e.first)+' over '+spoken(e.second)+' end fraction';
 case 'subscript':return spoken(e.first)+' sub '+spoken(e.second);
 case 'superscript':return spoken(e.first)+' to the power '+spoken(e.second);
 }
}
export const spokenEquality=(e:MathEquality)=>spoken(e.left)+' equals '+spoken(e.right);
