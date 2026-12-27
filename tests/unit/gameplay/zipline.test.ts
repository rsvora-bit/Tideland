import {describe,expect,it} from 'vitest';
import {createStation,validateStations} from '../../../src/survival/stations';
import {canRide,cutLoose,linkPost,partnerOf,ZIP,zipFeet,zipLength,zipPoint,zipProblem,zipSpeed} from '../../../src/survival/zipline';

const post=(id:string,x:number,y=0,z=0)=>createStation(id,'zipPost',{x,y,z}),free=()=>true;
describe('zip line',()=>{
  it('joins the nearest free post and leaves a finished line alone',()=>{
    const a=post('a',0,10),b=post('b',40,2),c=post('c',60,2),list=[a,b,c];expect(linkPost(a,list,free)).toEqual({partner:b});expect(partnerOf(a,list)).toBe(b);expect(partnerOf(b,list)).toBe(a);
    expect(linkPost(c,list,free)).toEqual({reason:'alone'});expect(partnerOf(a,list)).toBe(b);
  });
  it('says why a line cannot be made',()=>{
    const a=post('a',0);expect(linkPost(a,[a],free)).toEqual({reason:'alone'});expect(zipProblem(a.position,{x:5,y:0,z:0})).toBe('near');expect(zipProblem(a.position,{x:ZIP.MAX+1,y:0,z:0})).toBe('far');expect(zipProblem(a.position,{x:20,y:15,z:0})).toBe('steep');
    expect(linkPost(a,[a,post('b',30)],()=>false)).toEqual({reason:'blocked'});expect(a.link).toBeUndefined();
  });
  it('frees the other post when one is taken away',()=>{const a=post('a',0),b=post('b',30);linkPost(a,[a,b],free);const left=[b];cutLoose(left);expect(b.link).toBeUndefined();});
  it('hangs the cable between both pulleys with its lowest part in between',()=>{const a={x:0,y:5,z:0},b={x:50,y:5,z:0};expect(zipPoint(a,b,0).y).toBeCloseTo(5+ZIP.TOP);expect(zipPoint(a,b,1).x).toBeCloseTo(50);expect(zipPoint(a,b,.5).y).toBeLessThan(5+ZIP.TOP-.4);expect(zipFeet(a,b,0).y).toBeCloseTo(5+ZIP.TOP-ZIP.HANG);});
  it('runs downhill or level, not up',()=>{expect(canRide({x:0,y:10,z:0},{x:40,y:0,z:0})).toBe(true);expect(canRide({x:0,y:0,z:0},{x:40,y:0,z:0})).toBe(true);expect(canRide({x:0,y:0,z:0},{x:40,y:10,z:0})).toBe(false);});
  it.each([[0,0,14],[30,0,60],[55,0,118],[0,0,118]])('arrives slowly from %i m above over %s-%i m',(up,_,far)=>{
    const a={x:0,y:up,z:0},b={x:far,y:0,z:0},length=zipLength(a,b);let t=ZIP.STOP/length,v=1.2,time=0,top=0;while(t<1-ZIP.STOP/length&&time<120){v=zipSpeed(v,a,b,t,1/60);t+=v/60/length;time+=1/60;top=Math.max(top,v);expect(v).toBeGreaterThan(1);}
    expect(time).toBeLessThan(45);expect(top).toBeLessThanOrEqual(ZIP.FAST);expect(v).toBeLessThan(3.6);
  });
  it('is kept by a save only on posts',()=>{const a=post('a',0),b=post('b',30);linkPost(a,[a,b],free);expect(validateStations([a,b])).toBe(true);const chest=createStation('c','storage',{x:0,y:0,z:0});chest.link='a';expect(validateStations([chest])).toBe(false);a.link='x'.repeat(200);expect(validateStations([a])).toBe(false);});
});
