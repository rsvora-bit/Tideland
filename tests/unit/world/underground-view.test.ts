import {describe,expect,it} from 'vitest';
import {lineMarks} from '../../../src/rendering/transport/UndergroundView';
import {transportLayers,type RailLine,type TransportPlan} from '../../../src/world/transport';

/** A closed line of 16 points, 4 m apart, half of it below the ground, with one second track. */
const n=16,line={points:Array.from({length:n},(_,i)=>({x:Math.cos(i/n*Math.PI*2)*10,y:i<8?-9:3,z:Math.sin(i/n*Math.PI*2)*10})),bed:Array.from({length:n},(_,i)=>i<8?'tunnel':'ground'),length:n*4,stops:[],portals:[],crossings:[],sidings:[{from:36,to:56,side:1,stop:-1}]} as unknown as RailLine;
describe('line drawn for a flight through the ground',()=>{
  it('follows the points of the railway, closed, with what lies below marked',()=>{
    const {points,under}=lineMarks(line);expect(points).toHaveLength((n+5)*2);expect(under.filter(Boolean)).toHaveLength(8);
    for(let i=0;i<n;i++){const p=line.points[i]!,q=line.points[(i+1)%n]!;expect(points[i*2]!.x).toBeCloseTo(p.x,6);expect(points[i*2]!.z).toBeCloseTo(p.z,6);expect(points[i*2+1]!.x).toBeCloseTo(q.x,6);expect(points[i*2]!.y).toBeCloseTo(p.y+1.2,6);}
  });
  it('shows the same line below the ground as the map',()=>{
    const map=transportLayers({roads:[],bridges:[],rail:line} as unknown as TransportPlan,[]).rail!,{points,under}=lineMarks(line),deep=map.runs.filter(r=>r.under).flatMap(r=>r.points);
    for(let i=0;i<n;i++)if(under[i])expect(deep.some(p=>Math.hypot(p.x-points[i*2]!.x,p.z-points[i*2]!.z)<1e-6)).toBe(true);
  });
});
