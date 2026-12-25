import {describe,expect,it} from 'vitest';
import {ViewmodelAnimator} from '../../../src/rendering/viewmodel/ViewmodelAnimator';

const durations={equip:.3,idle:2,swing:.25,impact:.1,recovery:.3};
const step=(animator:ViewmodelAnimator,seconds:number,dt=1/120)=>{const events:string[]=[];for(let t=0;t<seconds-1e-9;t+=dt)events.push(...animator.update(dt));return events;};

describe('CP03 viewmodel animator (visual-only state machine)',()=>{
  it('equips into a looping idle',()=>{
    const animator=new ViewmodelAnimator(durations);
    expect(animator.sample()).toBeNull();
    animator.equip();expect(animator.sample()?.clip).toBe('equip');
    expect(step(animator,.31)).toContain('equipped');
    expect(animator.state).toBe('idle');
    step(animator,2.5);expect(animator.sample()!.time).toBeLessThan(durations.idle);
  });

  it('plays swing -> impact -> recovery -> idle when contact is confirmed',()=>{
    const animator=new ViewmodelAnimator(durations);animator.equip();step(animator,.4);
    expect(animator.swing()).toBe(true);
    expect(animator.impact()).toBe(true);
    const events=step(animator,.25+.1+.3+.02);
    expect(events).toEqual(['contact','impact','recovered']);
    expect(animator.state).toBe('idle');
  });

  it('plays a miss as swing -> recovery with a short crossfade and no impact event',()=>{
    const animator=new ViewmodelAnimator(durations);animator.equip();step(animator,.4);
    animator.swing();const events=step(animator,.26);
    expect(events).toEqual(['contact']);
    expect(animator.state).toBe('recovery');
    const sample=animator.sample()!;expect(sample.clip).toBe('recovery');expect(sample.from?.clip).toBe('swing');expect(sample.blend).toBeLessThan(1);
    step(animator,.31);expect(animator.state).toBe('idle');
  });

  it('ignores impact outside a swing and a second swing while one is in progress',()=>{
    const animator=new ViewmodelAnimator(durations);
    expect(animator.swing()).toBe(false);
    animator.equip();step(animator,.4);
    expect(animator.impact()).toBe(false);
    expect(animator.swing()).toBe(true);expect(animator.swing()).toBe(false);
  });

  it('lets a new swing interrupt recovery with a crossfade',()=>{
    const animator=new ViewmodelAnimator(durations);animator.equip();step(animator,.4);
    animator.swing();animator.impact();step(animator,.4);
    expect(animator.state).toBe('recovery');
    expect(animator.swing()).toBe(true);
    const sample=animator.sample()!;expect(sample.clip).toBe('swing');expect(sample.from?.clip).toBe('recovery');
  });

  it('lowers the item by playing equip backwards within the HeldItem unequip window',()=>{
    const animator=new ViewmodelAnimator(durations,.06,.17);animator.equip();step(animator,.4);
    animator.unequip();expect(animator.sample()!.time).toBeCloseTo(durations.equip,3);
    expect(animator.swing()).toBe(false);
    const events=step(animator,.18);
    expect(events).toContain('unequipped');expect(animator.sample()).toBeNull();
  });

  it('keeps each clip sample inside its authored duration',()=>{
    const animator=new ViewmodelAnimator(durations);animator.equip();
    for(let i=0;i<400;i++){
      if(i%37===0)animator.swing();if(i%53===0)animator.impact();
      animator.update(1/60);const sample=animator.sample();
      if(sample){expect(sample.time).toBeGreaterThanOrEqual(0);expect(sample.time).toBeLessThanOrEqual(durations[sample.clip]+1e-9);}
    }
  });
});
