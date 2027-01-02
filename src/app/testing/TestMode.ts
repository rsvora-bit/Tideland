import {WorldSurvival} from '../../survival/WorldSurvival';
import type {AudioMixer} from '../../audio/AudioMixer';
import {MOOD_NAMES,type Mood} from '../../audio/music';
import {SNOW_STAGES,snowStage} from '../../world/snow';
import {ALL_WEATHER,Weather} from '../../survival/Weather';
import {STATION_KINDS,type StationKind} from '../../survival/stations';
import {ensureProgression} from '../../survival/progression';
import {COMBAT_LINES,combatLog} from '../../combat/combatLog';
import {DevTerminal} from '../../survival/DevTerminal';
import * as THREE from 'three';
import {Environment} from '../../rendering/environment';
import {PlayerController} from '../../player/PlayerController';
import {GameSimulation} from '../../simulation/GameSimulation';
import {UI} from '../../ui/UI';
import {DISPLAY_BUILD,DISPLAY_VERSION} from '../../config/version';
import {loadGame,latestSaveSlot} from '../../save/storage';
import {ITEMS,isItemId} from '../../items/definitions';
import {PLAYER,WORLD} from '../../config/balance';
import type {GameState,ItemId,Settings,Vec3} from '../../core/types';

const TEST_BIOMES:Readonly<Record<string,RegExp>>={forest:/FOREST/,meadow:/GRASSLAND/,marsh:/MARSH/,coast:/COAST/,arid:/ARID/,mountain:/MOUNTAIN/,alpine:/ALPINE/};
/** What TestMode needs from the running game. */
export interface TestModeHost {
  readonly settings:Settings;
  readonly simulation:GameSimulation;
  testingSessionDirty:boolean;
  readonly activeWorld:boolean;
  readonly loading:boolean;
  readonly activeSaveSlot:number|null;
  readonly ui:UI;
  readonly audio:AudioMixer;
  godMode:boolean;
  flyMode:boolean;
  timeMultiplier:number;
  readonly terminal:DevTerminal;
  readonly developmentIslandActive:boolean;
  readonly uiContainer:HTMLElement;
  readonly environment:Environment;
  readonly player:PlayerController;
  readonly worldSurvival:WorldSurvival;
  readonly worldStartFailed:boolean;
  save(notify?:boolean,allowCreate?:boolean):boolean;
  dev(action:string,value?:number):void;
  damagePlayer(amount:number,cause?:string):{killed:boolean};
  syncWorldItems():void;
  start(seed:number,saved?:GameState,slot?:number|null,testing?:boolean):Promise<void>;
  respawnCandidate(origin:Vec3):Vec3|null;
  landingPoint():Vec3;
  launchDevelopmentIsland():Promise<void>;
  applySettings(settings:Settings):void;
  devGive(itemId:string,count:number):void;
  syncHeld(immediate?:boolean):void;
  dropPosition():Vec3;
  shipCommand(what:string):string;
  placeStation(kind:StationKind,position:THREE.Vector3,rotation?:number,dev?:boolean):{id:string}|null|undefined;
  setWorldArtPreview(action:'sites'|'enable'|'disable'|'stats'):Promise<unknown>;
}
/** Developer console commands and the switch that keeps a tested world away from the player's save. */
export class TestMode {
  endlessStamina=false;private testBadge:HTMLElement|null=null;private testBadgeText='';
  constructor(private readonly host:TestModeHost){}
  /**
   * One switch for testing in any world. In a saved world the slot is written first and never again until the mode ends, and
   * leaving loads that slot back, so nothing done while testing can reach the player's save.
   */
  private async testMode(action:string):Promise<string>{
    const cs=this.host.settings.language==='cs';if(!['on','off','status'].includes(action))throw Error('Use testmode on, off or status');
    if(action==='status')return this.host.simulation?.testingMode&&this.host.testingSessionDirty?`${cs?'Testovací režim zapnutý':'Test mode on'} · ${this.testPowers()||'—'}`:cs?'Testovací režim vypnutý. Zapneš ho příkazem testmode on.':'Test mode off. Turn it on with testmode on.';
    if(!this.host.activeWorld||this.host.loading||!this.host.simulation)throw Error(cs?'Nejdřív vstup do světa.':'Enter a world first.');
    if(action==='on'){
      if(this.host.simulation.state.player.stats.health<=0)throw Error(cs?'Nejdřív se probuď po smrti.':'Respawn first.');
      if(!this.host.testingSessionDirty){if(this.host.activeSaveSlot!==null&&!this.host.save(false,false))throw Error(cs?'Svět se nepodařilo uložit, testovací režim nezačal.':'Your world could not be saved, so test mode did not start.');this.host.testingSessionDirty=true;}
      this.host.simulation.testingMode=true;this.host.ui.setTestingMode(true,true);if(!this.host.godMode)this.host.dev('god');this.endlessStamina=true;this.freeCraft(true);
      return cs?'Testovací režim zapnutý: nesmrtelnost, nekonečná výdrž, všechny recepty odemčené, výroba a stavění zdarma. Skutečné ceny: craft off. Létání: fly. Čas: time. Počasí: weather. Přesun: tp. Hra se teď neukládá.\nKonec: testmode off':'Test mode on: god mode, endless stamina, every recipe unlocked, free crafting and building. Real costs: craft off. Flight: fly. Time: time. Weather: weather. Travel: tp. Nothing is saved now.\nEnd: testmode off';
    }
    if(!this.host.testingSessionDirty)return cs?'Testovací režim už je vypnutý.':'Test mode is already off.';
    this.host.flyMode=false;this.host.godMode=false;this.endlessStamina=false;this.host.timeMultiplier=1;this.host.ui.setDevModes(false,false);
    const slot=this.host.activeSaveSlot;if(slot===null)return cs?'Schopnosti vypnuté. Tento svět je dočasný a neukládá se, vrať se do menu.':'Powers off. This world is temporary and is never saved; go back to the menu.';
    const saved=loadGame(slot);if(!saved)throw Error(cs?'Uložený svět nejde načíst.':'The saved world could not be loaded.');
    this.host.terminal.close(false);await this.host.start(saved.seed,saved,slot);return cs?'Testovací režim vypnutý. Tvůj uložený svět je zpátky.':'Test mode off. Your saved world is back.';
  }
  /** Every recipe without research, bench, materials or waiting; building, upgrades and repairs cost nothing either. */
  private freeCraft(on:boolean):void{const s=this.host.simulation;s.testingRealCosts=!on;s.testingInstantCraft=on;s.testingFreeBuild=on;s.testingNoCostUpgrades=on;s.testingInstantRepair=on;this.host.ui.refreshInventory();}
  private testPowers():string{const cs=this.host.settings.language==='cs';return [this.host.godMode&&(cs?'nesmrtelnost':'god mode'),this.endlessStamina&&(cs?'nekonečná výdrž':'endless stamina'),this.host.simulation.testCraftingEnabled()&&(cs?'výroba zdarma':'free crafting'),this.host.flyMode&&(cs?'létání':'flight'),this.host.timeMultiplier!==1&&`${cs?'čas':'time'} ${this.host.timeMultiplier}×`].filter(Boolean).join(', ');}
  /** Always on screen while a session cannot be saved. */
  updateTestBadge():void{
    const on=!!this.host.activeWorld&&this.host.testingSessionDirty&&!!this.host.simulation?.testingMode&&!this.host.developmentIslandActive,cs=this.host.settings.language==='cs',text=on?`${cs?'TESTOVACÍ REŽIM':'TEST MODE'}|${cs?'neukládá se':'not saved'}${this.testPowers()?` · ${this.testPowers()}`:''}`:'';
    if(text===this.testBadgeText)return;this.testBadgeText=text;if(!this.testBadge){this.testBadge=document.createElement('div');this.testBadge.className='test-badge v9';this.testBadge.setAttribute('role','status');this.host.uiContainer.append(this.testBadge);}
    const [title='',detail='']=text.split('|'),strong=document.createElement('strong'),span=document.createElement('span');strong.textContent=title;span.textContent=detail;this.testBadge.replaceChildren(strong,span);this.testBadge.hidden=!on;
  }
  /** Nearest dry spot next to a place where the player fits. */
  safeSpot(x:number,z:number):Vec3|null{for(const r of [0,2.5,4,6,9,13,18,25,34,45])for(let i=0;i<(r?12:1);i++){const a=i/12*Math.PI*2,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r,spot=this.host.respawnCandidate({x:px,y:this.host.environment.heightAt(px,pz)+.1,z:pz});if(spot)return spot;}return null;}
  private testTeleport(place:string):string{
    if(!this.host.activeWorld||!this.host.player)throw Error('Enter a world first');const here=this.host.simulation.state.player.position,poi=this.host.worldSurvival.pois.find(entry=>entry.id.toLowerCase()===place);let target:Vec3|null=null,look:Vec3|null=null,label=place;
    if(place==='spawn'){const home=this.host.landingPoint();target=this.safeSpot(home.x,home.z)??{...home};}
    else if(poi){target=this.safeSpot(poi.position.x,poi.position.z+7);look=poi.position;label=poi.name;}
    else if(Object.hasOwn(TEST_BIOMES,place)){
      const pattern=TEST_BIOMES[place]!,half=this.host.environment.terrain.halfSize,options:{x:number;z:number;far:number}[]=[];
      for(let x=-half+20;x<half;x+=20)for(let z=-half+20;z<half;z+=20){const h=this.host.environment.heightAt(x,z);if(h<1||(place!=='mountain'&&this.host.environment.terrain.slopeAt(x,z)>.45)||!(place==='mountain'?[[0,0]]:[[0,0],[14,0],[-14,0],[0,14],[0,-14]]).every(([dx,dz])=>pattern.test(this.host.environment.biomeAt(x+dx!,z+dz!))))continue;options.push({x,z,far:Math.hypot(x-here.x,z-here.z)});}
      options.sort((a,b)=>a.far-b.far);for(const option of options.slice(0,40))if((target=this.safeSpot(option.x,option.z)))break;if(!target)throw Error(`This island has no ${place}`);
    }else throw Error('Unknown place. Type places for the list.');
    if(!target)throw Error('No free spot there');
    this.host.player.teleport(target);this.host.simulation.state.player.position={...target};if(look){this.host.player.yaw=Math.atan2(target.x-look.x,target.z-look.z);this.host.player.pitch=0;}return `→ ${label} (${target.x.toFixed(0)}, ${target.z.toFixed(0)})`;
  }
  registerCommands(){
    const t=this.host.terminal;
    const test={access:'testing' as const};
    const fixture={...test,qaFixture:true};
    const items=()=>Object.keys(ITEMS);
    const join=async(target:string)=>{
      if(this.host.loading||this.host.worldStartFailed)throw Error('World is unavailable');
      if(target!=='island'&&target!=='test')throw Error('Use join island or join test');
      this.host.terminal.close(false);
      if(target==='island')await this.host.launchDevelopmentIsland();
      else await this.host.start(this.host.environment?.seed??WORLD.SEED,undefined,null,true);
    };
    t.register('camdebug','on | off',args=>{this.host.ui.setDiagnostics(args[0]!=='off');return this.host.player.debugText();},{suggest:(_args,index)=>index===0?['on','off']:[]});
    t.register('fov','60–100',args=>{const value=Number(args[0]);if(!Number.isFinite(value)||value<60||value>100)throw Error('FOV must be 60–100');this.host.applySettings({...this.host.settings,fov:value});});
    t.register('join','island | test',args=>join(args[0]??''),{suggest:(_args,index)=>index===0?['island','test']:[]});
    t.register('join.island','Development Island',()=>join('island'));
    t.register('join.test','Temporary Test World',()=>join('test'));
    const onOff=(value:string|undefined,current:boolean)=>{if(value===undefined)return !current;if(value!=='on'&&value!=='off')throw Error('Use on or off');return value==='on';},switches=()=>['on','off'];
    t.register('testmode','on | off | status · flight, god mode, endless stamina, time, weather, teleport',args=>this.testMode(args[0]??'status'),{suggest:(_args,index)=>index===0?['on','off','status']:[]});
    t.register('fly','on | off · fly with WASD, Space up, Crouch down, Shift fast',args=>{const on=onOff(args[0],this.host.flyMode);if(on!==this.host.flyMode)this.host.dev('fly');return on?'Flight on':'Flight off';},{...test,suggest:switches});
    t.register('underground','ground | line · while flying: see-through or hidden ground, metro line with names',args=>{if(args[0]!=='ground'&&args[0]!=='line')throw Error('Use ground or line');this.host.dev(args[0]==='ground'?'undergroundGround':'undergroundMarks');},{...test,suggest:(_args,index)=>index===0?['ground','line']:[]});
    t.register('stamina','on | off · endless stamina',args=>{this.endlessStamina=onOff(args[0],this.endlessStamina);return this.endlessStamina?'Endless stamina on':'Endless stamina off';},{...test,suggest:switches});
    t.register('craft','on | off · every recipe unlocked, free and at once; building is free too',args=>{const cs=this.host.settings.language==='cs',on=onOff(args[0],this.host.simulation.testCraftingEnabled());this.freeCraft(on);return on?cs?'Všechny recepty odemčené, výroba i stavění zdarma. Otevři inventář (Tab).':'Every recipe unlocked, crafting and building are free. Open the inventory (Tab).':cs?'Platí skutečné ceny, výzkum a pracovní stoly.':'Real costs, research and workbenches apply.';},{...test,suggest:switches});
    t.register('time','0–24 | dawn | day | noon | evening | sunset | night',args=>{const hours:Record<string,number>={dawn:6.4,day:10,noon:12,evening:17.5,sunset:17.7,night:0},value=args[0]??'',hour=Object.hasOwn(hours,value)?hours[value]!:value===''?NaN:Number(value.replace(':30','.5').replace(':00',''));if(!Number.isFinite(hour)||hour<0||hour>24)throw Error('Use 0–24, dawn, day, noon, evening, sunset or night');this.host.simulation.state.timeOfDay=hour%24;},{...fixture,suggest:(_args,index)=>index===0?['dawn','day','noon','evening','sunset','night']:[]});
    t.register('timespeed','0–200 · 1 is normal, 0 stops the day',args=>{const value=Number(args[0]);if(args[0]===undefined||!Number.isFinite(value)||value<0||value>200)throw Error('Use 0–200');this.host.timeMultiplier=value;return `Day runs ${value}×`;},{...test,suggest:(_args,index)=>index===0?['0','1','20','100']:[]});
    t.register('day','Set daytime',()=>this.host.dev('day'),test);
    t.register('night','Set nighttime',()=>this.host.dev('night'),test);
    t.register('give','<item> [1–1000] | resources | buildkit',args=>{
      if(args[0]==='resources'){for(const id of ['wood','stone','fiber','ore','metal'] as ItemId[])this.host.simulation.addItem(id,2000);}
      else if(args[0]==='buildkit'){for(const id of ['plan','storage','furnace','workbench1','workbench2','workbench3','campfire','bedroll','generator','powerSwitch','lamp'] as ItemId[])this.host.simulation.addItem(id,1);}
      else{const id=items().find(item=>item.toLowerCase()===(args[0]??'').toLowerCase()),count=args[1]===undefined?1:Number(args[1]);if(!id||!isItemId(id)||!Number.isSafeInteger(count)||count<1||count>1000||args.length>2)throw Error('Use give <item> [1–1000]');this.host.devGive(id,count);return;}
      this.host.syncHeld();this.host.ui.refreshInventory();
    },{...fixture,suggest:(args,index)=>index===0?[...items(),'resources','buildkit']:index===1&&args[0]!=='resources'&&args[0]!=='buildkit'?['1','10','100','1000']:[]});
    t.register('spawn','<station>',args=>{if(!STATION_KINDS.includes(args[0] as StationKind))throw Error('Unknown station');const p=this.host.dropPosition();return this.host.placeStation(args[0] as StationKind,new THREE.Vector3(p.x,p.y,p.z),0,true)?.id;},{...fixture,suggest:(_args,index)=>index===0?STATION_KINDS:[]});
    const places=(_args:readonly string[],index:number)=>index===0?['spawn',...Object.keys(TEST_BIOMES),...(this.host.worldSurvival?.pois??[]).map(p=>p.id)]:[];
    const teleport=(args:string[])=>this.testTeleport((args[0]??'').toLowerCase());
    t.register('teleport','spawn | <biome> | <landmark> · names: places',teleport,{...fixture,suggest:places});
    t.register('tp','spawn | <biome> | <landmark> · short for teleport',teleport,{...test,suggest:places});
    t.register('places','Landmarks and biomes you can teleport to',()=>{const here=this.host.simulation.state.player.position,rows=this.host.worldSurvival.pois.map(poi=>({poi,far:Math.hypot(poi.position.x-here.x,poi.position.z-here.z)})).sort((a,b)=>a.far-b.far).map(({poi,far})=>`${poi.id}  ${poi.name} · ${far.toFixed(0)} m`);return ['spawn',`biomes: ${Object.keys(TEST_BIOMES).join(', ')}`,...rows].join('\n');},test);
    t.register('music',`${MOOD_NAMES.join(' | ')} | off`,args=>{const mood=args[0]??'';if(mood==='off'){this.host.audio.director.stop();return 'Music off until the next piece';}if(!(MOOD_NAMES as readonly string[]).includes(mood))throw Error('Unknown mood');this.host.audio.director.play(mood as Mood,true);return `Music: ${mood}`;},{suggest:(_args,index)=>index===0?[...MOOD_NAMES,'off']:[]});
    t.register('hud','on | off | 1 | 0 · hides everything drawn over the world',args=>{const root=document.documentElement,on=onOff(args[0]==='1'?'on':args[0]==='0'?'off':args[0],!root.classList.contains('hud-off'));root.classList.toggle('hud-off',!on);return on?'HUD on':'HUD off';},{suggest:switches});
    t.register('combatlog','[1–60] · last hits given and taken',args=>{const n=args[0]===undefined?20:Number(args[0]);if(!Number.isInteger(n)||n<1||n>COMBAT_LINES)throw Error(`Use 1–${COMBAT_LINES}`);return combatLog(n,this.host.settings.language==='cs');},{suggest:(_args,index)=>index===0?['10','20','60']:[]});
    t.register('kill','Ends this life; the pack stays where you fall',()=>{const cs=this.host.settings.language==='cs';if(!this.host.activeWorld||this.host.loading||!this.host.simulation)throw Error(cs?'Nejdřív vstup do světa.':'Enter a world first.');if(this.host.godMode)throw Error(cs?'Nesmrtelnost je zapnutá. Vypni ji příkazem god off.':'God mode is on. Turn it off with god off.');const stats=this.host.simulation.state.player.stats;if(stats.health<=0)throw Error(cs?'Už nežiješ.':'You are already dead.');/* a last breath first, so the clothes do not wear by a huge blow */stats.health=Math.min(stats.health,.01);this.host.terminal.close(false);this.host.damagePlayer(1,'kill');});
    t.register('perf','0 | 1 | 2 | 3 · nothing, FPS, small panel, telemetry',args=>{const level=Number(args[0]??'');if(args[0]===undefined||![0,1,2,3].includes(level))throw Error('Use perf 0, 1, 2 or 3');this.host.ui.setPerformance(level as 0|1|2|3);},{suggest:(_args,index)=>index===0?['0','1','2','3']:[]});
    t.register('clear.drops','Removes everything lying on the ground',()=>{const drops=this.host.simulation.state.drops,n=drops.length;drops.length=0;this.host.syncWorldItems();return this.host.settings.language==='cs'?`Odstraněno: ${n}`:`Removed: ${n}`;},test);
    t.register('seed','Seed of this world',()=>`Seed ${this.host.environment?.seed??'—'} · world ${this.host.environment?.worldRevision??'—'}`);
    t.register('winter',SNOW_STAGES.join(' | '),args=>{const stage=args[0]??'';if(!(SNOW_STAGES as readonly string[]).includes(stage))throw Error('Unknown stage');snowStage(ensureProgression(this.host.simulation.state).weather,stage);return `Winter: ${stage}`;});
    t.register('ship','call | dock | leave | status · the cargo ship',args=>this.host.shipCommand((args[0]??'call').toLowerCase()),{...fixture,suggest:(_args,index)=>index===0?['call','dock','leave','status']:[]});
    t.register('weather','clear | rain | fog | storm | snow',args=>{if(!ALL_WEATHER.includes(args[0] as typeof ALL_WEATHER[number]))throw Error('Unknown weather');const w=ensureProgression(this.host.simulation.state).weather;w.kind=args[0] as typeof w.kind;w.chill=1;w.remaining=300;},{...fixture,suggest:(_args,index)=>index===0?ALL_WEATHER:[]});
    t.register('heal','Restore all vitals',()=>this.host.dev('heal'),test);
    t.register('god','on | off · no damage, hunger or thirst',args=>{const on=onOff(args[0],this.host.godMode);if(on!==this.host.godMode)this.host.dev('god');return on?'God mode on':'God mode off';},{...test,suggest:switches});
    t.register('noclip','Toggle flight mode',()=>this.host.dev('fly'),test);
    t.register('status','Version and session',()=>`Tideland ${DISPLAY_VERSION} · ${DISPLAY_BUILD} · ${this.host.testingSessionDirty?'SAVES LOCKED':'Normal session'}`);
    t.register('worldart','sites | enable | disable | stats · temporary v4 world-art preview',async args=>{
      const action=args[0]??'stats';
      if(action==='go'){
        if(args.length<2||args.length>3)throw Error('Use worldart go <site> [view]');
        this.host.testingSessionDirty=true;await this.host.setWorldArtPreview('enable');
        const sites=await this.host.setWorldArtPreview('sites') as unknown as {id:string;biome:string;views:{id:string;from:{x:number;y:number;z:number};to:{x:number;y:number;z:number}}[]}[];
        const site=sites.find(candidate=>candidate.id===args[1]);if(!site)throw Error(`Unknown site. Available: ${sites.map(candidate=>candidate.id).join(', ')}`);
        const view=site.views.find(candidate=>candidate.id===args[2])??(args[2]?undefined:site.views[0]);if(!view)throw Error(`Unknown view. Available: ${site.views.map(candidate=>candidate.id).join(', ')}`);
        this.host.player.teleport({x:view.from.x,y:view.from.y-PLAYER.EYE_HEIGHT,z:view.from.z});this.host.simulation.state.player.position={x:view.from.x,y:view.from.y-PLAYER.EYE_HEIGHT,z:view.from.z};
        const dx=view.to.x-view.from.x,dy=view.to.y-view.from.y,dz=view.to.z-view.from.z;this.host.player.yaw=Math.atan2(-dx,-dz);this.host.player.pitch=Math.atan2(dy,Math.hypot(dx,dz));this.host.player.renderCamera(1);
        return `World art · ${site.id} · ${view.id} · ${site.biome}`;
      }
      if(args.length>1||!['sites','enable','disable','stats'].includes(action))throw Error('Use worldart sites, enable, disable, stats or go <site> [view]');
      if(!this.host.activeWorld||this.host.developmentIslandActive||!this.host.simulation.testingMode||!this.host.environment)throw Error('World art preview requires the isolated Temporary Test World');
      if(action==='enable')this.host.testingSessionDirty=true;
      return JSON.stringify(await this.host.setWorldArtPreview(action as 'sites'|'enable'|'disable'|'stats'));
    },{...test,suggest:(args,index)=>index===0?['sites','enable','disable','stats','go']:index===1&&args[0]==='go'?['forest','coast','meadow','camp','workshop','alpine','arid']:[]});
    t.register('save','Save current world',()=>this.host.save()?'Saved':'Save refused');
    t.register('load','Continue saved world',async()=>{const slot=latestSaveSlot(),saved=slot!==null?loadGame(slot):null;if(!saved||slot===null)throw Error('No valid save');this.host.terminal.close(false);await this.host.start(saved.seed,saved,slot);});
  }
}
