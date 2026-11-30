import {createPip,svgNode} from './pip';
import {defaultPipLook} from '../game/pipCosmetics';
export function createNavigatorPip(){
 const svg=svgNode('svg',{viewBox:'0 0 116 96','aria-hidden':'true',class:'navigator-art'}) as SVGSVGElement;
 svgNode('ellipse',{cx:56,cy:83,rx:43,ry:7,fill:'#795b36',opacity:.2},svg);
 const sign=svgNode('g',{transform:'translate(5 4)'},svg);
 svgNode('path',{d:'M8 66V23Q8 8 23 8H85Q100 8 100 23V66',fill:'#d9e4cf',stroke:'#9caa8d','stroke-width':2},sign);
 svgNode('path',{d:'M13 56L91 20M13 36L56 12',stroke:'#f5fae9','stroke-width':3,opacity:.7},sign);
 const character=svgNode('g',{transform:'translate(55 48) scale(138)'},svg);
 const pip=createPip(character,0,{...defaultPipLook,accessory:'scarf'});
 pip.setPose('idle');
 const book=svgNode('g',{transform:'translate(76 56) rotate(12)'},svg);
 svgNode('rect',{x:-15,y:-13,width:30,height:34,rx:3,fill:'#785832',stroke:'#593f2b','stroke-width':1.5},book);
 svgNode('rect',{x:-12,y:-12,width:24,height:30,rx:2,fill:'#fff4d5',stroke:'#c3a67b'},book);
 svgNode('path',{d:'M-8 -4H8M-8 2H8M-8 8H6',stroke:'#b09a78','stroke-width':1.2},book);
 svgNode('path',{d:'M-4 11L1 3 7 6',fill:'none',stroke:'#387d7b','stroke-width':1.6},book);
 svgNode('path',{d:'M-16 -5H-10M-16 3H-10M-16 11H-10',stroke:'#c99b54','stroke-width':2,'stroke-linecap':'round'},book);
 return {svg,pose:pip.setPose};
}
