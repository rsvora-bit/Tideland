import {describe,expect,it} from 'vitest';
import {drawPassages,drawRails,type MapRailway,type Pen} from '../../../src/ui/v19/mapRailway';

const recorder=()=>{const lines:string[]=[];let start='';const c={beginPath(){start='';},moveTo(x:number){start=String(x);},lineTo(){},stroke(){lines.push(start);},setLineDash(){},strokeStyle:'',lineWidth:0,lineCap:''} as unknown as CanvasRenderingContext2D;return{lines,pen:{c,X:x=>x,Y:z=>z,u:16,wide:1,ink:'#000'} as Pen};};
const run=(x:number,under:boolean)=>({under,bridge:false,points:[{x,z:0},{x:x+1,z:0}]}),rail={length:10,runs:[run(1,false),run(2,true)],sidings:[{under:false,points:run(3,false).points},{under:true,points:run(4,true).points}],switches:[],portals:[],stops:[]} as MapRailway,all={rail:true,metro:true};
describe('levels of the map',()=>{
  it('from the ground no tunnel is drawn',()=>{const r=recorder();drawRails(r.pen,rail,'surface',all);expect(new Set(r.lines)).toEqual(new Set(['1','3']));});
  it('below the ground only tunnels are drawn',()=>{const r=recorder();drawRails(r.pen,rail,'under',all);expect(new Set(r.lines)).toEqual(new Set(['2','4']));});
  it('a hidden layer stays hidden on both',()=>{const r=recorder();drawRails(r.pen,rail,'surface',{rail:false,metro:true});drawRails(r.pen,rail,'under',{rail:true,metro:false});expect(r.lines).toEqual([]);});
  it('draws every passage of a cave',()=>{const r=recorder();drawPassages(r.pen,[run(5,true).points,run(6,true).points],1);expect(new Set(r.lines)).toEqual(new Set(['5','6']));});
});
