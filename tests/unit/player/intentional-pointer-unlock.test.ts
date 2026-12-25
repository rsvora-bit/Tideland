import {describe,expect,it} from 'vitest';
import {IntentionalPointerUnlock,shouldPauseAfterPointerUnlock} from '../../../src/input/IntentionalPointerUnlock';

describe('intentional pointer unlock guard',()=>{
  it('suppresses duplicate overlay unlock notifications after returning to play',()=>{
    const guard=new IntentionalPointerUnlock();
    guard.expect(true,100,750);
    guard.expectNext(110,750);
    expect(shouldPauseAfterPointerUnlock(guard,false,true,false,false,200)).toBe(false);
    expect(shouldPauseAfterPointerUnlock(guard,false,true,false,false,201)).toBe(false);
    expect(shouldPauseAfterPointerUnlock(guard,false,true,false,false,861)).toBe(true);
  });

  it('does not arm when pointer lock was already absent',()=>{
    const guard=new IntentionalPointerUnlock();
    guard.expect(false);
    expect(shouldPauseAfterPointerUnlock(guard,false,true,false,false,200)).toBe(true);
  });

  it('lets a later unexpected unlock pause after the transition grace period expires',()=>{
    const guard=new IntentionalPointerUnlock();
    guard.expectNext(100,750);
    expect(shouldPauseAfterPointerUnlock(guard,false,true,false,false,851)).toBe(true);
  });

  it('does not pause while a pointer lock remains active or a development panel is interactive',()=>{
    const guard=new IntentionalPointerUnlock();
    expect(shouldPauseAfterPointerUnlock(guard,true,true,false,false,100)).toBe(false);
    expect(shouldPauseAfterPointerUnlock(guard,false,true,false,true,100)).toBe(false);
    expect(shouldPauseAfterPointerUnlock(guard,false,false,false,false,100)).toBe(false);
    expect(shouldPauseAfterPointerUnlock(guard,false,true,true,false,100)).toBe(false);
  });
});
