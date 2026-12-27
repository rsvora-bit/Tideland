import {describe,expect,it} from 'vitest';
import {ZONE_GAP,ZONE_PLACES,spreadZones} from '../../src/ui/developmentPanel';

describe('zone buttons on the map of the Development Island',()=>{
  it('never cover each other and stay on the map',()=>{for(const [i,a] of ZONE_PLACES.entries()){expect(Math.min(a.x,a.y)).toBeGreaterThanOrEqual(5);expect(Math.max(a.x,a.y)).toBeLessThanOrEqual(95);for(const b of ZONE_PLACES.slice(0,i))expect(Math.hypot(a.x-b.x,a.y-b.y)).toBeGreaterThan(ZONE_GAP-.1);}});
  it('leaves buttons with room where they are',()=>{const free=[{x:20,y:20},{x:60,y:60}];expect(spreadZones(free)).toEqual(free);});
});
