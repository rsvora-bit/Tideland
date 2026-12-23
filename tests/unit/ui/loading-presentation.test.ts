import {describe,expect,it} from 'vitest';
import {loadingPresentation,loadingText} from '../../../src/ui/loadingPresentation';

describe('loading presentation',()=>{
  it('matches the actual world preparation and physics boundaries',()=>{
    for(const [progress,key] of [[3,'engine'],[17,'terrain'],[24,'world'],[68,'world'],[80,'world'],[82,'physics'],[84,'systems'],[94,'gpu']] as const){
      const view=loadingPresentation('en',progress,'Stage','Detail');
      expect(view.phases.filter(p=>p.state==='active').map(p=>p.key)).toEqual([key]);
    }
  });
  it('marks a reused island as systems preparation',()=>{
    const view=loadingPresentation('en',82,'Using prepared island','');
    expect(view.phases.find(p=>p.state==='active')?.key).toBe('systems');
  });
  it('localizes phase labels, task strings and measured warm-up details',()=>{
    const view=loadingPresentation('cs',94.5,'Uploading visible geometry','Warm-up view 2 / 8');
    expect(view.percent).toBe(95);
    expect(view.phaseLabel).toBe('FÁZE 6 / 6');
    expect(view.status).toBe('Načítání geometrie do GPU');
    expect(view.detail).toBe('Přípravný pohled 2 / 8');
    expect(view.phases[5]).toMatchObject({label:'PŘÍPRAVA GPU',status:'NAČÍTÁNÍ'});
    expect(loadingText('cs','Stable frames 3 / 6 · last 22.0 ms')).toBe('Stabilní snímky 3 / 6 · poslední 22.0 ms');
    expect(loadingText('en','Ready')).toBe('Ready');
  });
  it('clamps invalid progress and marks every phase complete at 100',()=>{
    expect(loadingPresentation('en',NaN,'','').value).toBe(0);
    expect(loadingPresentation('en',-10,'','').value).toBe(0);
    const ready=loadingPresentation('cs',105,'Ready','');
    expect(ready.percent).toBe(100);expect(ready.phaseLabel).toBe('HOTOVO');
    expect(ready.phases.every(p=>p.state==='done')).toBe(true);
  });
});

// @ts-expect-error -- tsconfig omits @types/node; vitest executes under Node 22.
import {readFileSync} from 'node:fs';
describe('loading steps',()=>{
  it('has Czech words for every step the game and the world report',()=>{
    const missing:string[]=[];
    for(const file of ['src/app/GameApp.ts','src/rendering/environment.ts']){
      const source=readFileSync(file,'utf8') as string;
      for(const match of source.matchAll(/(?:loadingStage|setLoadingProgress|onProgress|progress|report)\(\d+,'([^']+)'(?:,'([^']+)')?/g))for(const text of [match[1],match[2]])if(text&&loadingText('cs',text)===text)missing.push(text);
    }
    expect(missing).toEqual([]);
  });
});
