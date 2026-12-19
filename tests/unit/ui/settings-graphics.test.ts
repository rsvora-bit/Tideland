import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {loadSettings,saveSettings} from '../../../src/save/storage';
import {SAVE} from '../../../src/config/gameplay';

const values=new Map<string,string>();
const storage={getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value);},removeItem:(key:string)=>{values.delete(key);}};

describe('Graphics Settings 3.0 persistence compatibility',()=>{
  beforeEach(()=>{values.clear();vi.stubGlobal('localStorage',storage);});
  afterEach(()=>vi.unstubAllGlobals());
  it('derives new independent fields from legacy presets without changing the existing key',()=>{
    values.set(SAVE.SETTINGS_KEY,JSON.stringify({quality:'low',renderScale:.7,foliageDistance:.65}));
    const settings=loadSettings();
    expect(settings.textureQuality).toBe(512);expect(settings.textureFiltering).toBe(2);expect(settings.modelQuality).toBe('low');
    expect(values.has(SAVE.SETTINGS_KEY)).toBe(true);expect([...values.keys()]).toEqual([SAVE.SETTINGS_KEY]);
  });
  it('preserves explicit custom texture and model values in the same settings record',()=>{
    values.set(SAVE.SETTINGS_KEY,JSON.stringify({quality:'high',textureQuality:1024,textureFiltering:16,modelQuality:'medium'}));
    const settings=loadSettings();expect(settings.textureQuality).toBe(1024);expect(settings.textureFiltering).toBe(16);expect(settings.modelQuality).toBe('medium');
    saveSettings(settings);expect([...values.keys()]).toEqual([SAVE.SETTINGS_KEY]);
    expect(JSON.parse(values.get(SAVE.SETTINGS_KEY)!).textureQuality).toBe(1024);
  });
  it('caps the pilot at 2048 and falls back safely from unsupported stored values',()=>{
    values.set(SAVE.SETTINGS_KEY,JSON.stringify({quality:'ultra',textureQuality:4096,textureFiltering:32,modelQuality:'ultra'}));
    const settings=loadSettings();expect(settings.textureQuality).toBe(2048);expect(settings.textureFiltering).toBe(16);expect(settings.modelQuality).toBe('ultra');
  });
});
