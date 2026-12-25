import {describe,expect,it} from 'vitest';
import {playMode} from '../../../src/app/playMode';

const published={dev:false,qa:false},dev={dev:true,qa:false},qa={dev:false,qa:true},all={wake:true,hands:true,playerIsland:true},none={wake:false,hands:false,playerIsland:false};
describe('what a player gets at the start',()=>{
  it('is the same in the published game and on the development server, without anything in the address',()=>{expect(playMode('',published)).toEqual(all);expect(playMode('',dev)).toEqual(all);});
  it('cannot be reduced by the address of the published game',()=>expect(playMode('?wake=0&viewmodel=legacy&menu-island=fixed',published)).toEqual(all));
  it('can be switched off part by part on the development server',()=>{expect(playMode('?wake=0',dev)).toEqual({...all,wake:false});expect(playMode('?viewmodel=legacy',dev)).toEqual({...all,hands:false});expect(playMode('?menu-island=fixed',dev)).toEqual({...all,playerIsland:false});});
  it('is plain in a QA build until a suite asks for a part',()=>{expect(playMode('',qa)).toEqual(none);expect(playMode('',{dev:true,qa:true})).toEqual(none);expect(playMode('?wake=1&viewmodel=production&menu-island=player',qa)).toEqual(all);});
});
