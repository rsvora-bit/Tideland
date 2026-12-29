import {beforeEach,describe,expect,it,vi} from 'vitest';
import {GameSimulation} from '../../../src/simulation/GameSimulation';
import {ensureProgression} from '../../../src/survival/progression';
import {backupMissing,deleteSave,exportSave,importSave,latestSaveSlot,settleBackup,listSaveSlots,loadGame,resetSave,saveGame} from '../../../src/save/storage';

class MemoryStorage {
  private data=new Map<string,string>();
  getItem(key:string){return this.data.get(key)??null;}
  setItem(key:string,value:string){this.data.set(key,String(value));}
  removeItem(key:string){this.data.delete(key);}
  clear(){this.data.clear();}
}

describe('multi-slot local saves',()=>{
  beforeEach(()=>{vi.stubGlobal('localStorage',new MemoryStorage());resetSave();});
  it('remembers stations whose light is off, and reads saves that know nothing of them',()=>{
    const a=new GameSimulation(101,{x:0,y:2,z:0}),progress=ensureProgression(a.state);expect(saveGame(a.state,1)).toBe(true);expect(loadGame(1)?.progression?.darkStations).toBeUndefined();
    progress.darkStations=['stop-2'];expect(saveGame(a.state,1)).toBe(true);expect(loadGame(1)?.progression?.darkStations).toEqual(['stop-2']);
  });
  it('keeps independent worlds and deletes only the selected slot',()=>{
    const a=new GameSimulation(101,{x:0,y:2,z:0}),b=new GameSimulation(202,{x:0,y:2,z:0});
    expect(saveGame(a.state,1)).toBe(true);expect(saveGame(b.state,2)).toBe(true);
    expect(loadGame(1)?.seed).toBe(101);expect(loadGame(2)?.seed).toBe(202);
    expect(listSaveSlots().filter(slot=>slot.exists).map(slot=>slot.slot)).toEqual([1,2]);
    deleteSave(1);expect(loadGame(1)).toBeNull();expect(loadGame(2)?.seed).toBe(202);
  });
  it('preserves the prior slot if a replacement is invalid or storage rejects the write',()=>{
    const original=new GameSimulation(101,{x:0,y:2,z:0});
    const replacement=new GameSimulation(202,{x:0,y:2,z:0});
    expect(saveGame(original.state,1)).toBe(true);
    const storage=localStorage;
    const invalid=structuredClone(replacement.state);invalid.player.stats.health=101;
    expect(saveGame(invalid,1)).toBe(false);
    expect(loadGame(1)?.seed).toBe(101);
    const fail=vi.spyOn(storage,'setItem').mockImplementation(()=>{throw new Error('Quota exceeded');});
    try{
      expect(saveGame(replacement.state,1)).toBe(false);
      expect(loadGame(1)?.seed).toBe(101);
    }finally{fail.mockRestore();}
    expect(saveGame(replacement.state,1)).toBe(true);
    expect(loadGame(1)?.seed).toBe(202);
  });
  it('reports a latest save and reset clears every slot',async()=>{
    const a=new GameSimulation(303,{x:0,y:2,z:0}),b=new GameSimulation(404,{x:0,y:2,z:0});
    saveGame(a.state,3);await new Promise(resolve=>setTimeout(resolve,2));saveGame(b.state,4);
    expect(latestSaveSlot()).toBe(4);resetSave();expect(listSaveSlots().every(slot=>!slot.exists)).toBe(true);
  });
  const game=(seed:number)=>new GameSimulation(seed,{x:0,y:2,z:0}).state,old='tideland:save:v1:slot:1';
  it('copies an older save once, before the first write over it',()=>{
    const first=JSON.stringify({savedAt:5,state:game(11)});localStorage.setItem(old,first);expect(listSaveSlots()[0]!.backup).toBeUndefined();
    expect(saveGame(game(12),1)).toBe(true);expect(exportSave(1,true)!.text).toBe(first);expect(listSaveSlots()[0]).toMatchObject({seed:12,backup:true});
    expect(saveGame(game(13),1)).toBe(true);expect(exportSave(1,true)!.text).toBe(first);
    expect(saveGame(game(14),2)).toBe(true);saveGame(game(15),2);expect(exportSave(2,true)).toBeNull();
    deleteSave(1);expect(listSaveSlots()[0]).toEqual({slot:1,exists:false,backup:true});
  });
  it('does not touch an older save it has no room to copy, until the player has it in a file',()=>{
    const first=JSON.stringify({savedAt:5,state:game(11)});localStorage.setItem(old,first);const set=localStorage.setItem.bind(localStorage);localStorage.setItem=(key,value)=>{if(/backup.*slot:\d/.test(key))throw new Error('full');set(key,value);};
    expect(saveGame(game(12),1)).toBe(false);expect(localStorage.getItem(old)).toBe(first);expect(backupMissing(1)).toBe(true);
    expect(exportSave(1)!.text).toBe(first);settleBackup(1);expect(saveGame(game(12),1)).toBe(true);expect(backupMissing(1)).toBe(false);
  });
  it('brings a save from a file into an empty slot and never over another',()=>{
    saveGame(game(21),1);const file=exportSave(1)!;expect(file.name).toMatch(/^tideland-slot1-seed21-[\d-]+\.json$/);
    expect(importSave(file.text)).toEqual({slot:2});expect(loadGame(2)).toEqual(loadGame(1));expect(importSave(JSON.stringify(game(22)))).toEqual({slot:3});expect(loadGame(3)!.seed).toBe(22);
    expect(importSave('{"state":')).toEqual({error:'invalid'});expect(importSave('{"savedAt":1,"state":{}}')).toEqual({error:'invalid'});
    importSave(file.text);importSave(file.text);expect(importSave(file.text)).toEqual({error:'full'});expect(loadGame(1)!.seed).toBe(21);
    saveGame(game(23),3);expect(JSON.parse(exportSave(3,true)!.text).state.seed).toBe(22);
  });
});
