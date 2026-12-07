import {operator,row,spokenEquality,type MathEquality,type MathExpr} from '../game/mathNotation';
const ns='http://www.w3.org/1998/Math/MathML';
function el(tag:string,attrs:Record<string,string>={}):MathMLElement{
 const node=document.createElementNS(ns,tag);for(const [name,v] of Object.entries(attrs))node.setAttribute(name,v);
 return node;
}
export function renderMathExpression(e:MathExpr):MathMLElement{
 if(e.kind==='atom'){const node=el(e.tag);node.textContent=e.text;return node;}
 if(e.kind==='root'){const node=el('msqrt');node.append(renderMathExpression(e.radicand));return node;}
 if(e.kind==='row'){const node=el('mrow');node.append(...e.children.map(renderMathExpression));return node;}
 const node=el(e.kind==='fraction'?'mfrac':e.kind==='subscript'?'msub':'msup');
 node.append(renderMathExpression(e.first),renderMathExpression(e.second));return node;
}
export function renderInlineEquation(e:MathEquality,label=spokenEquality(e)):MathMLElement{
 const math=el('math',{'aria-label':label});
 math.append(renderMathExpression(row(e.left,operator('='),e.right)));
 return math;
}
// The equal signs occupy their own column, including for stacked fractions.
// Accessible names mirror the actual mathematical tree, never a hidden answer.
export function renderMathWorking(rows:readonly MathEquality[]):MathMLElement{
 const math=el('math',{display:'block','aria-label':rows.map(spokenEquality).join('; ')});
 const table=el('mtable',{columnalign:'right center left',columnspacing:'0.25em',rowspacing:'0.35em'});
 for(const r of rows){
  const tr=el('mtr'),lhs=el('mtd'),equals=el('mtd'),rhs=el('mtd'),eq=el('mo');eq.textContent='=';
  lhs.append(renderMathExpression(r.left));equals.append(eq);rhs.append(renderMathExpression(r.right));tr.append(lhs,equals,rhs);table.append(tr);
 }
 math.append(table);return math;
}
