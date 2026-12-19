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
});
