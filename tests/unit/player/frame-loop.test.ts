import {describe,expect,it,vi} from 'vitest';
import {FrameLoop,type FrameCallback} from '../../../src/app/FrameLoop';

function harness(){
  let animation:FrameCallback|null=null;
  let time=100;
  const channels:{handler:()=>void;post:ReturnType<typeof vi.fn>;close1:ReturnType<typeof vi.fn>;close2:ReturnType<typeof vi.fn>}[]=[];
  const frame=vi.fn<(timestamp:number)=>void>(),reset=vi.fn();
  const loop=new FrameLoop({
    setAnimationLoop:callback=>{animation=callback;},
    now:()=>time,
    createChannel:()=>{
      const port1={onmessage:null as (()=>void)|null,close:vi.fn()};
      const port2={postMessage:vi.fn(),close:vi.fn()};
      channels.push({handler:()=>port1.onmessage?.(),post:port2.postMessage,close1:port1.close,close2:port2.close});
      return {port1,port2} as unknown as MessageChannel;
    }
  },frame,reset);
  return {loop,frame,reset,channels,getAnimation:()=>animation,setTime:(value:number)=>{time=value;}};
}
describe('FrameLoop',()=>{
  it('starts vsync once and preserves timing on unchanged configuration',()=>{
    const h=harness();h.loop.configure(true);const cb=h.getAnimation();
    expect(cb).not.toBeNull();cb?.(120);h.loop.configure(true);
    expect(h.getAnimation()).toBe(cb);expect(h.reset).toHaveBeenCalledExactlyOnceWith(100);expect(h.frame).toHaveBeenCalledExactlyOnceWith(120);
  });
  it('switches modes and ignores stale renderer callbacks',()=>{
    const h=harness();h.loop.configure(true);const old=h.getAnimation();
    h.loop.configure(false);old?.(110);expect(h.frame).not.toHaveBeenCalled();
    const c=h.channels[0];expect(c.post).toHaveBeenCalledTimes(1);h.setTime(130);c.handler();
    expect(h.frame).toHaveBeenCalledExactlyOnceWith(130);expect(c.post).toHaveBeenCalledTimes(2);
    h.loop.configure(true);expect(c.close1).toHaveBeenCalledOnce();expect(c.close2).toHaveBeenCalledOnce();c.handler();
    expect(h.frame).toHaveBeenCalledTimes(1);expect(h.reset).toHaveBeenCalledTimes(3);
  });
  it('does not requeue an uncapped frame when its callback switches modes',()=>{
    const h=harness();h.loop.configure(false);const c=h.channels[0];h.frame.mockImplementationOnce(()=>h.loop.configure(true));c.handler();
    expect(c.post).toHaveBeenCalledTimes(1);expect(c.close1).toHaveBeenCalledOnce();expect(h.getAnimation()).not.toBeNull();
  });
  it('stops and restarts without leaving active callbacks',()=>{
    const h=harness();h.loop.configure(false);const c=h.channels[0];h.loop.stop();c.handler();expect(h.frame).not.toHaveBeenCalled();expect(c.close2).toHaveBeenCalledOnce();
    h.loop.configure(false);expect(h.channels).toHaveLength(2);h.channels[1].handler();expect(h.frame).toHaveBeenCalledOnce();
  });
  /** A 60 Hz screen and a card that needs `cost` ms: what is drawn, and how many frames wait in the queue. */
  function screen(options:{limit?:number;vsync?:boolean;cost?:number;busy?:()=>boolean}={}){
    let time=0,posted=0;const hooks:{animation:FrameCallback|null;message:(()=>void)|null}={animation:null,message:null};const drawn:number[]=[],cost=options.cost??3;
    const port1={set onmessage(value:(()=>void)|null){hooks.message=value;},close(){}},port2={postMessage(){posted++;},close(){}};
    const loop=new FrameLoop({setAnimationLoop:callback=>{hooks.animation=callback;},now:()=>time,createChannel:()=>({port1,port2} as unknown as MessageChannel),busy:options.busy},timestamp=>{drawn.push(timestamp);time+=cost;},()=>{});
    loop.configure(!!options.vsync,options.limit??0);const refreshes:number[]=[];
    for(let i=1;i<=120;i++){const at=i*1000/60;time=Math.max(time,at);refreshes.push(drawn.length);hooks.animation?.(at);refreshes[i-1]=drawn.length>refreshes[i-1]!?1:0;for(let n=0;n<40&&posted>0&&time<at+1000/60;n++){posted--;time+=.05;hooks.message?.();}}
    return {drawn,refreshes};
  }
  it('without VSync still draws in every refresh and only adds spare frames that finish in time',()=>{
    const {drawn,refreshes}=screen();expect(refreshes.slice(1).every(value=>value===1)).toBe(true);expect(drawn.length/2).toBeGreaterThan(150);
    // The clock of the game never runs backwards or past the refresh being prepared.
    for(let i=1;i<drawn.length;i++)expect(drawn[i]!).toBeGreaterThanOrEqual(drawn[i-1]!);
  });
  it('adds no spare frame while the graphics card is busy',()=>{const {drawn}=screen({busy:()=>true});expect(drawn.length).toBe(120);});
  it('adds no spare frame when it would miss the next refresh',()=>{const {drawn}=screen({cost:14});expect(drawn.length).toBeLessThan(130);});
  for(const vsync of [true,false])it(`keeps an even 30 FPS limit, VSync ${vsync?'on':'off'}`,()=>{const {drawn}=screen({vsync,limit:30});const steps=drawn.slice(4).map((at,i)=>at-drawn[i+3]!);expect(drawn.length).toBeGreaterThan(57);expect(drawn.length).toBeLessThan(63);for(const step of steps)expect(step).toBeCloseTo(1000/30,0);});
});
