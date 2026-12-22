import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {Input,shouldSuppressBrowserShortcut} from '../../../src/input/Input';

type Handler=(event:Record<string,unknown>)=>void;
function target(){const handlers=new Map<string,Handler[]>();return {addEventListener:(type:string,fn:Handler)=>{handlers.set(type,[...(handlers.get(type)??[]),fn]);},removeEventListener:()=>{},fire:(type:string,event:Record<string,unknown>={})=>{const e={target:null,preventDefault:vi.fn(),...event};handlers.get(type)?.forEach(fn=>fn(e));return e;}};}

describe('input reliability across browser quirks',()=>{
  let win:ReturnType<typeof target>,doc:ReturnType<typeof target>&{pointerLockElement:unknown;exitPointerLock:()=>void},canvas:ReturnType<typeof target>,input:Input;
  beforeEach(()=>{
    win=target();doc=Object.assign(target(),{pointerLockElement:null as unknown,exitPointerLock:()=>{}});canvas=target();
    vi.stubGlobal('window',win);vi.stubGlobal('document',doc);
    input=new Input(canvas as unknown as HTMLCanvasElement);
  });
  afterEach(()=>vi.unstubAllGlobals());
  const lock=(on:boolean)=>{doc.pointerLockElement=on?canvas:null;doc.fire('pointerlockchange');};

  it('releases walk keys whose keyup macOS swallowed while Command was held',()=>{
    win.fire('keydown',{code:'KeyW'});win.fire('keydown',{code:'MetaLeft'});win.fire('keyup',{code:'MetaLeft'});
    expect(input.down('KeyW')).toBe(false);
  });
  it('keeps keys pressed while pointer lock was being granted, and drops them when it is lost',()=>{
    win.fire('keydown',{code:'KeyW'});lock(true);expect(input.down('KeyW')).toBe(true);
    lock(false);expect(input.down('KeyW')).toBe(false);
  });
  it('clears held keys on focus loss',()=>{win.fire('keydown',{code:'KeyW'});win.fire('blur');expect(input.down('KeyW')).toBe(false);});
  it('suppresses browser shortcuts while crouched only when the pointer is locked',()=>{
    expect(win.fire('keydown',{code:'KeyR',ctrlKey:true}).preventDefault).not.toHaveBeenCalled();
    lock(true);
    expect(win.fire('keydown',{code:'KeyR',ctrlKey:true}).preventDefault).toHaveBeenCalled();
    expect(win.fire('keydown',{code:'KeyR',ctrlKey:false}).preventDefault).not.toHaveBeenCalled();
    expect(shouldSuppressBrowserShortcut('F12',true)).toBe(false);
  });
});
