import {beforeEach,describe,expect,it,vi} from 'vitest';
import {DEFAULT_SETTINGS} from '../../../src/config/balance';
import {FPS_LIMITS,loadSettings,saveSettings} from '../../../src/save/storage';
import {matchesSetting} from '../../../src/ui/v19/settingsSearch';
const store=new Map<string,string>();
beforeEach(()=>{store.clear();vi.stubGlobal('localStorage',{getItem:(key:string)=>store.get(key)??null,setItem:(key:string,value:string)=>{store.set(key,value);},removeItem:(key:string)=>{store.delete(key);}});});
describe('settings search',()=>{
  it('finds VSync, FPS limit, motion blur and the graphics preset in both languages',()=>{
    for(const [query,name,label] of [['vsync','vsync','V-SYNC'],['V-Sync','vsync','V-SYNC'],['synchronizace','vsync','V-SYNC'],['fps limit','fpsLimit','LIMIT FPS'],['limit','fpsLimit','FPS LIMIT'],['motion blur','motionBlur','ROZMAZÁNÍ POHYBEM'],['rozmazani','motionBlur','MOTION BLUR'],['rozmazání','motionBlur','MOTION BLUR'],['graficky profil','quality','GRAPHICS QUALITY'],['preset','quality','KVALITA GRAFIKY'],['stíny','shadows','SHADOWS'],['fov','fov','ZORNÉ POLE']] as const)expect(matchesSetting(query,name,label),query).toBe(true);
  });
  it('shows everything for an empty query and nothing for nonsense',()=>{expect(matchesSetting('  ','vsync','V-SYNC')).toBe(true);expect(matchesSetting('qwertz','vsync','V-SYNC')).toBe(false);expect(matchesSetting('volume','vsync','V-SYNC')).toBe(false);});
});
describe('settings defaults of the v0.19 playtest',()=>{
  it('has no motion blur, VSync on and no FPS limit for a new player',()=>{expect(DEFAULT_SETTINGS.motionBlur).toBe(false);expect(loadSettings()).toMatchObject({motionBlur:false,vsync:true,fpsLimit:0});});
  it('turns the old blur off once, then respects the choice',()=>{
    saveSettings({...DEFAULT_SETTINGS,motionBlur:true});expect(loadSettings().motionBlur).toBe(true);
    const [key,value]=[...store][0]!,old=JSON.parse(value);delete old.settingsVersion;old.motionBlur=true;store.set(key,JSON.stringify(old));expect(loadSettings().motionBlur).toBe(false);
  });
  it('accepts only offered FPS limits',()=>{for(const limit of FPS_LIMITS){saveSettings({...DEFAULT_SETTINGS,fpsLimit:limit});expect(loadSettings().fpsLimit).toBe(limit);}saveSettings({...DEFAULT_SETTINGS,fpsLimit:7});expect(loadSettings().fpsLimit).toBe(0);});
});
