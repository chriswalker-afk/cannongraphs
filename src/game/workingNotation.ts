import {bracket,fraction,number,operator,row,superscript,variable,words,type MathExpr} from './mathNotation';
import {MAX_LINE_LENGTH} from './workingPad';
// Lossless editing uses the original string. This is a display-only parser:
// no arithmetic, simplification, validity check, hidden answers or execution.
// Incomplete or unfamiliar syntax is displayed literally, not rejected.
export function parseWorkingLine(raw:string):MathExpr{
 if(!raw.trim()||raw.length>MAX_LINE_LENGTH)return words(raw);
 if(raw.trimStart().startsWith('#'))return words(raw.trimStart().slice(1).trimStart());
 let i=0,depth=0;
 const skip=()=>{while(/\s/.test(raw[i]??'')&&i<raw.length)i++;};
 const pack=(parts:MathExpr[])=>parts.length===1?parts[0]:row(...parts);
 function sequence(stop:string):MathExpr{
  if(++depth>24)throw Error('Nested notation');
  const parts:MathExpr[]=[];
  skip();
  while(i<raw.length&&!stop.includes(raw[i])){
   if('=<>≤≥≠+-−×*÷±,:;'.includes(raw[i])){const char=raw[i++];parts.push(operator(char==='-'?'−':char==='*'?'×':char));}
   else{
    let term=power();skip();
    while(raw[i]==='/'){i++;term=fraction(term,power());skip();}
    parts.push(term);
   }
   skip();
  }
  depth--;
  if(!parts.length)throw Error('Empty expression');
  return pack(parts);
 }
 function expect(char:string){skip();if(raw[i]!==char)throw Error('Incomplete notation');i++;}
 function atom():MathExpr{
  skip();
  if(i>=raw.length)throw Error('Missing term');
  if(raw.startsWith('frac(',i)){
   i+=5;const top=sequence(',');expect(',');const bottom=sequence(')');expect(')');return fraction(top,bottom);
  }
  if(raw.startsWith('sqrt(',i)){
   i+=5;const inside=sequence(')');expect(')');return {kind:'root',radicand:inside};
  }
  if(raw[i]==='√'){i++;return {kind:'root',radicand:atom()};}
  if(raw[i]==='('){i++;const inside=sequence(')');expect(')');return bracket(inside);}
  if(raw[i]==='-'||raw[i]==='−'){i++;return row(operator('−'),atom());}
  const numeric=raw.slice(i).match(/^(?:\d+(?:\.\d*)?|\.\d+)/);
  if(numeric){i+=numeric[0].length;return number(numeric[0]);}
  const letters=raw.slice(i).match(/^[\p{L}]+/u);
  if(letters){i+=letters[0].length;return letters[0].length===1?variable(letters[0]):words(letters[0]);}
  throw Error('Literal notation');
 }
 function power():MathExpr{
  let base=atom();skip();
  if(raw[i]==='^'){i++;skip();let exponent:MathExpr;
   if(raw[i]==='('){i++;exponent=sequence(')');expect(')');}else exponent=atom();
   base=superscript(base,exponent);
  }else if(raw[i]==='²'||raw[i]==='³'){base=superscript(base,number(raw[i++]==='²'?'2':'3'));}
  return base;
 }
 try{const result=sequence('');skip();return i===raw.length?result:words(raw);}catch{return words(raw);}
}
