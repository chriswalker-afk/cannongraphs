import {firstFlightTutorial as lesson} from '../levels/firstFlightTutorial';
import type {FlightPlan} from './flightPlan';
import {getPlanEntry} from './flightPlan';
import type {LevelState} from './levelState';
import type {Point} from '../engine/coordinates';
import {lineNotebook} from './lineNotebook';
import {evaluateCannonEquation,type CannonEquation} from '../engine/equations/advanced';
import {SOURCE_EPSILON} from '../engine/trajectories/linear';
export const TUTORIAL_KEY='cannon-graphs:tutorial:first-flight:v1';
export function createTutorialStore(storage?:{getItem(key:string):string|null;setItem(key:string,value:string):void}){
 let seen=false;
 return {seen:()=>{try{seen||=storage?.getItem(TUTORIAL_KEY)==='seen';}catch{}return seen;},remember:()=>{seen=true;try{storage?.setItem(TUTORIAL_KEY,'seen');}catch{}}};
}
export function browserTutorialStore(){try{return createTutorialStore(window.localStorage);}catch{return createTutorialStore();}}
export type TutorialIntro='aim'|'coordinates'|'practice';
export type TutorialStep='aim'|'coordinates'|'first'|'next'|'splat'|'launch'|'flying'|'recover'|'retry'|'celebrate'|'finish';
export interface CoordinateGuide {readonly id:string;readonly point:Point;readonly label:string}
export interface TutorialVisual {readonly kind:'coordinates'|'triangle'|'markers';readonly showValues?:boolean;readonly deltaX?:string;readonly deltaY?:string}
const a=lesson.cannons[0].position,b=lesson.cannons[1].position,exit=lesson.exit;
const guide=(id:string,point:Point):CoordinateGuide=>({id,point,label:id+' ('+point.x+', '+point.y+')'});
export function lineBetween(from:Point,to:Point){
 const dx=to.x-from.x,dy=to.y-from.y,m=dy/dx,c=from.y-m*from.x;
 if(!Number.isFinite(m)||!Number.isFinite(c))throw new Error('Expected nonvertical tutorial line');
 return {dx,dy,m,c};
}
export const firstLine=lineBetween(a,b),exitLine=lineBetween(b,exit);
function joins(e:CannonEquation|null|undefined,from:Point,to:Point){
 if(!e)return false;
 try{return Math.abs(evaluateCannonEquation(e,from.x)-from.y)<=SOURCE_EPSILON&&Math.abs(evaluateCannonEquation(e,to.x)-to.y)<=SOURCE_EPSILON;}catch{return false;}
}
export interface TutorialContext{intro:TutorialIntro;state:LevelState;plan:FlightPlan;selected:string;popupOpen:boolean}
export function tutorialStep(ctx:TutorialContext):TutorialStep{
 const {intro,state,plan,selected,popupOpen}=ctx;
 if(state.phase==='success')return 'finish';
 if(state.phase==='celebrating')return 'celebrate';
 if(state.phase==='launching')return 'flying';
 if(intro!=='practice')return intro;
 const first=getPlanEntry(plan,'A')?.equation,second=getPlanEntry(plan,'B')?.equation;
 if(!joins(first,a,b))return 'first';
 if(joins(second,b,exit))return state.failed?'retry':'launch';
 if(state.failed)return 'recover';
 if(!popupOpen||selected!=='B')return second?'launch':'next';
 return second?'launch':'splat';
}
export interface TutorialMessage {
 readonly number:number;readonly title:string;readonly text:string;
 readonly maths?:readonly string[];readonly guides:readonly CoordinateGuide[];
 readonly target?:string;readonly popupTip?:string;readonly next?:string;readonly notebook?:'worked'|'guided'|'recovery';
}
// Worked calculations are derived from the actual practice anchors. No
// scored-level solution or pre-launch prediction is introduced into gameplay.
// Kept as a plain-text diagnostic summary for existing model assertions.
// The UI uses the exact structured notebook instead, never these strings.
export const firstNotebook=lineNotebook(a,b),exitNotebook=lineNotebook(b,exit);
const calc=(from:Point,to:Point)=>{
 const l=lineBetween(from,to);
 return ['m = (y₂ − y₁)/(x₂ − x₁) = ('+to.y+' − '+from.y+')/('+to.x+' − '+from.x+') = '+l.m,
 from.y+' = '+l.m+' × '+from.x+' + c   ⇒   c = '+l.c,
 'y = '+(l.m===1?'x':l.m===-1?'−x':l.m+'x')+(l.c>=0?' + '+l.c:' − '+Math.abs(l.c))];
};
export function tutorialMessage(step:TutorialStep,ctx:TutorialContext):TutorialMessage{
 const open=ctx.popupOpen,selected=ctx.selected;
 const first=[guide('A',a),guide('B',b)],second=[guide('B',b),guide('Exit',exit)];
 switch(step){
 case 'aim':return {number:1,title:'Your mission: rescue the Pips!',text:'Welcome, pilot! Send our test Pip from cannon to cannon and into the golden exit. The crew follows a successful flight. No scored Pips are at risk.',guides:[],next:'Next step — read coordinates →'};
 case 'coordinates':return {number:2,title:'Start with the coordinates',text:'Find the marked dots. Read x across, then y up. A is (1, 3), B is (4, 6) and the exit is (8, 2). When you have found all three dots, continue to the equation.',guides:[...first,guide('Exit',exit)],next:'Next step — find the equation →'};
 case 'first':return {number:3,title:'Find the equation from A to B',text:'Find the gradient of the first flight. Use the notebook below. First find the gradient, then the intercept, then check both points.',maths:calc(a,b),notebook:'worked',guides:first,target:open&&selected==='A'?'#popup-editor':'.cannon-target[data-inspect="A"]',popupTip:'Use the gradient and intercept from the flight notebook, or enter an equivalent line.'};
 case 'next':return {number:4,title:'Programme the next cannon',text:'Nice work! Select Next cannon or tap B. Your first equation stays saved. Now plan the flight to the exit.',guides:second,target:open&&selected==='A'?'#next-cannon':'.cannon-target[data-inspect="B"]',popupTip:'Click Next cannon to edit B. Previous cannon returns to A.'};
 case 'splat':return {number:5,title:'Your turn: plan the exit flight',text:'Find the gradient and constant for B to Exit. I have left some steps blank. Ask for a worked step if you need it, or try the optional practice mistake.',notebook:'guided',guides:second,target:'#popup-editor',popupTip:'Try the calculation yourself. Open the notebook for a hint or an optional practice mistake.'};
 case 'launch':return {number:5,title:'Test your flight',text:'Both cannons are programmed. Select Done, then Launch. Watch for a splat on terrain, or a misfire if the graph misses its starting dot.',guides:[],target:open?'#popup-done':'#launch',popupTip:'Choose Done, then Launch to test the route.'};
 case 'flying':return {number:5,title:'Watch your equations in action',text:'Follow the Pip along the actual graphs. An equation that passes through its cannon can still miss the next target or hit terrain.',guides:[]};
 case 'recover':return {number:6,title:ctx.state.lastResult?.event.kind==='obstacle'?'Splat! Revise the failed cannon':'Check the exit equation',text:'Dark green means a tested leg worked; red marks the failed leg. Check B and the exit. Use the notebook to correct the calculation. No scored Pips were lost.',maths:calc(b,exit),notebook:'recovery',guides:second,target:open&&selected==='B'?'#popup-editor':'.cannon-target[data-inspect="B"]',popupTip:'Check the two marked points using the notebook, then revise B.'};
 case 'retry':return {number:6,title:'Ready to try again',text:'Your revised equation connects B to the exit. A keeps its tested status; B is light green until the flight succeeds. Select Done and Try again.',guides:second,target:open?'#popup-done':'#launch',popupTip:'Choose Done, then Try again.'};
 case 'celebrate':return {number:7,title:'Route verified!',text:'The test Pip reached the exit. Both cannons are dark green. The remaining Pips automatically follow the same graphs. In scored levels, the more Pips you save, the more stars you earn.',guides:[]};
 case 'finish':return {number:7,title:'Flight school complete!',text:'Read the marked coordinates, find the equation for each leg, programme every cannon, and test the route. You are ready for the real first level. All scored Pips are ready, and no practice result counts towards progress.',guides:[]};
 }
}
