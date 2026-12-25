import {describe,expect,it} from 'vitest';
import {PALMS,planted,pushUpPose} from '../../../src/player/pushUp';
import {WAKE,WakeUp} from '../../../src/player/wakeUp';

const rise=(short=false,calm=false)=>{const w=new WakeUp();w.start(short,calm);for(let i=0;i<60*8&&w.phase!=='lying'&&w.phase!=='rising';i++)w.update(1/60);if(w.phase==='lying')w.press();const out=[];for(let i=0;i<60*6;i++){const p=w.update(1/60);if(!p)break;out.push({...p,rise:w.rise});}return out;};
/** Back from the hand camera to metres: height over the feet and distance ahead of them. */
const world=(p:ReturnType<typeof rise>[number],side:1|-1,ground=0)=>{const h=pushUpPose(side,{rise:p.rise,height:p.height,pitch:p.pitch,forward:p.forward,ground:[ground,ground],lens:.75}),y=h.y/.75,z=h.z,c=Math.cos(p.pitch),s=Math.sin(p.pitch);return{up:y*c-z*s+p.height,ahead:-(y*s+z*c)+p.forward,x:h.x/.75,pose:h};};
describe('pushing up from the ground',()=>{
  it('keeps both palms on one spot of ground while the body rises over them',()=>{
    for(const short of [false,true])for(const side of [1,-1] as const){const flat=rise(short).filter(p=>planted(p.rise,side)===1),spots=flat.map(p=>world(p,side));
      expect(flat.length).toBeGreaterThan(20);expect(flat.at(-1)!.height-flat[0]!.height).toBeGreaterThan(.3);
      for(const s of spots){expect(s.up).toBeCloseTo(PALMS.WRIST,4);expect(s.ahead).toBeCloseTo(spots[0]!.ahead,4);expect(s.x).toBeCloseTo(PALMS.SIDE,4);}}
  });
  it('follows a slope',()=>{const p=rise().find(p=>planted(p.rise,1)===1)!;expect(world(p,1,.2).up).toBeCloseTo(.2+PALMS.WRIST,4);});
  it('moves the hands without jumps and leaves the picture before the tool comes back',()=>{
    for(const side of [1,-1] as const){const poses=rise().map(p=>pushUpPose(side,{...p,ground:[0,0],lens:.75}));for(let i=1;i<poses.length;i++)expect(Math.hypot(poses[i]!.x-poses[i-1]!.x,poses[i]!.y-poses[i-1]!.y,poses[i]!.z-poses[i-1]!.z)).toBeLessThan(.06);}
    expect(planted(.86,1)).toBe(0);expect(planted(.86,-1)).toBe(0);expect(planted(0,1)).toBe(0);
  });
  it('never turns the view sharply; the calm way hardly turns it',()=>{
    const fastest=(list:ReturnType<typeof rise>)=>Math.max(...list.slice(1).map((p,i)=>Math.abs(p.pitch-list[i]!.pitch)*60));
    expect(fastest(rise())).toBeLessThan(2.1);expect(fastest(rise(false,true))).toBeLessThan(.6);expect(rise(false,true).every(p=>p.roll===0)).toBe(true);expect(rise().at(-1)!.height).toBeCloseTo(WAKE.EYE,1);
  });
});
