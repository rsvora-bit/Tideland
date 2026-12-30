import * as THREE from 'three';
import type {GameState,ItemId,ResourceNode,Vec3} from '../core/types';
import type {WildlifeActor} from '../combat/wildlife';
import type {Track} from '../rendering/TrackMarks';
import {noteAnimal,noteFish,noteOres,radioNews,ROSE,roseTo,SURVEY,surveyOres,type Reading} from '../survival/fieldwork';
import type {FishName} from '../survival/fishing';
import {ORE_WORDS} from '../ui/notebookPanel';

export interface FieldHost{
  ui:HTMLElement;state():GameState;cs():boolean;has(item:ItemId):boolean;held():ItemId|null;nodes():readonly ResourceNode[];actors():readonly WildlifeActor[];horses():readonly Vec3[];camera:THREE.PerspectiveCamera;/** 0 to 1, how far the glasses are at the eye. */glass():number;clear(actor:WildlifeActor):boolean;
  /** Natural ground under the open sky or a roof, never a deck, a tunnel or water. */earth():boolean;speed():number;track(x:number,z:number):Track|null;name(species:string):string;storm():number;
  wear(item:ItemId):void;notify(text:string):void;sound(cue:string,volume?:number):void;save():void;open():void;
}
const clock=(s:number)=>s<90?`${Math.max(1,Math.round(s))} s`:`${Math.round(s/60)} min`;
/** The prospecting kit, the radio and the notebook in the hands of the player. */
export class FieldService{
  private readonly panel=document.createElement('div');private measuring=0;private readonly from=new THREE.Vector3();private look=0;private seen='';private told='';private shown=0;private readonly met=new Map<string,number>();readings:Reading[]=[];
  constructor(private readonly host:FieldHost){this.panel.className='field-panel';this.panel.hidden=true;host.ui.append(this.panel);}
  /** Left button with one of the things in the hand. True when it was one of them. */
  use(item:ItemId|null):boolean{
    if(item==='fieldNotebook'){this.host.sound('foley.bag');this.host.open();return true;}
    if(item==='fieldRadio'){this.listen();return true;}
    if(item!=='prospectorKit')return false;if(this.measuring>0)return true;const cs=this.host.cs();
    if(!this.host.earth()){this.host.notify(cs?'Sada měří jen na přírodní zemi':'The kit measures only on natural ground');this.host.sound('ui.error');return true;}
    this.measuring=SURVEY.SECONDS;this.from.copy(this.host.state().player.position as THREE.Vector3);this.host.sound('foley.crate',.6);return true;
  }
  private write(title:string,lines:readonly string[],seconds:number):void{this.panel.innerHTML='<b></b>'+lines.map(()=>'<span></span>').join('');this.panel.querySelector('b')!.textContent=title;this.panel.querySelectorAll('span').forEach((s,i)=>{s.textContent=lines[i]!;});this.panel.hidden=false;this.shown=seconds;}
  private measured():void{
    const h=this.host,s=h.state(),cs=h.cs(),lang=cs?'cs':'en';this.readings=surveyOres(h.nodes(),s.player.position);h.wear('prospectorKit');h.sound('device.reader.ok',.7);
    this.write(cs?'PRŮZKUM PŮDY':'SURVEY',this.readings.length?this.readings.map(r=>`${ORE_WORDS[r.kind][cs?1:0]} · ${r.metres} m · ${ROSE[lang][r.rose]}`):[cs?`Do ${SURVEY.REACH} m žádné ložisko`:`No deposit within ${SURVEY.REACH} m`],14);
    if(h.has('fieldNotebook')){const fresh=noteOres(s,this.readings);if(fresh)h.notify(cs?`Do zápisníku přibyla ložiska: ${fresh}`:`New deposits in the notebook: ${fresh}`);h.save();}
  }
  /** What is on the air now: ship, plane, robbers and weather. */
  private listen():void{
    const h=this.host,s=h.state(),cs=h.cs(),n=radioNews(s),t=(a:string,b:string)=>cs?a:b,lines:string[]=[],me=s.player.position;
    if(n.ship)lines.push(n.ship.stage==='wait'?t(`Nákladní loď asi za ${clock(n.ship.in!)}`,`Freighter in about ${clock(n.ship.in!)}`):n.ship.stage==='anchored'?t(`Loď kotví, odpluje za ${clock(n.ship.in!)}`,`Freighter at anchor, leaves in ${clock(n.ship.in!)}`):n.ship.stage==='coming'?t('Loď připlouvá','The freighter is coming in'):t('Loď odplouvá','The freighter is leaving'));
    if(n.plane)lines.push(n.plane.stage==='wait'?t(`Letadlo nejdřív za ${clock(n.plane.in!)}`,`Plane in ${clock(n.plane.in!)} at the earliest`):n.plane.stage==='landed'&&n.plane.at?t(`Zásoby leží ${Math.round(Math.hypot(n.plane.at.x-me.x,n.plane.at.z-me.z)/10)*10} m ${ROSE.cs[roseTo(me,n.plane.at)]}`,`Supplies lie ${Math.round(Math.hypot(n.plane.at.x-me.x,n.plane.at.z-me.z)/10)*10} m ${ROSE.en[roseTo(me,n.plane.at)]}`):t('Letadlo se zásobami je ve vzduchu','A supply plane is in the air'));
    if(n.raid!==null&&n.raid<1800)lines.push(t(`Cizí hlasy na pásmu · nájezd asi za ${clock(n.raid)}`,`Strange voices on the band · raid in about ${clock(n.raid)}`));
    lines.push(h.storm()>.3?t('Praskání · bouřka je nad ostrovem','Static · a storm is over the island'):t('Pásmo je čisté','The band is clear'));h.sound('device.reader.ok',.5);this.write(t('VYSÍLAČKA','FIELD RADIO'),lines,14);
  }
  caught(fish:FishName):void{if(this.host.has('fieldNotebook')&&noteFish(this.host.state(),fish))this.host.notify(this.host.cs()?'Nový druh v zápisníku':'A new kind in the notebook');}
  update(dt:number,live:boolean):void{
    const h=this.host;if(this.shown>0&&(this.shown-=dt)<=0)this.panel.hidden=true;if(!live){if(this.measuring){this.measuring=0;this.panel.hidden=true;}return;}
    if(this.measuring>0){
      const p=h.state().player.position,cs=h.cs();if(h.held()!=='prospectorKit'||Math.hypot(p.x-this.from.x,p.z-this.from.z)>.6){this.measuring=0;this.panel.hidden=true;h.notify(cs?'Měření přerušeno · stůj na místě':'Reading stopped · stand still');return;}
      this.measuring-=dt;const k=1-Math.max(0,this.measuring)/SURVEY.SECONDS;this.write(cs?'MĚŘENÍ PŮDY':'READING THE GROUND',['▮'.repeat(Math.round(k*12)).padEnd(12,'▯')],1);if(this.measuring<=0){this.measuring=0;this.measured();}return;}
    if((this.look-=dt)>0)return;this.look=.25;this.news();if(h.has('fieldNotebook'))this.watch();
  }
  /** The radio in the pack speaks up by itself when something begins. */
  private news():void{
    const h=this.host;if(!h.has('fieldRadio')){this.told='';return;}const n=radioNews(h.state()),soon=n.ship?.stage==='wait'&&n.ship.in!<240,key=`${soon?'soon':n.ship?.stage}|${n.plane?.stage}|${n.raid!==null&&n.raid<600}`;if(key===this.told)return;const before=this.told.split('|');this.told=key;if(before.length<3)return;const cs=h.cs(),now=key.split('|');
    if(now[0]!==before[0]&&soon){h.notify(cs?'Vysílačka: nákladní loď se blíží k ostrovu, do čtyř minut je tu':'Radio: a freighter nears the island, four minutes out');h.sound('device.reader.ok',.4);}
    if(now[1]!==before[1]&&now[1]==='landed'){h.notify(cs?'Vysílačka: zásoby z letadla dopadly · klikni s vysílačkou v ruce pro směr':'Radio: the supplies are down · click with the radio in hand for the bearing');h.sound('device.reader.ok',.4);}
    if(now[2]!==before[2]&&now[2]==='true'){h.notify(cs?'Vysílačka: cizí hlasy mluví o tvém táboře':'Radio: strange voices speak of your camp');h.sound('device.reader.ok',.4);}
  }
  /** An animal in the middle of the view is written down: near by, or far through the glasses. With the notebook in the hand prints are read too. */
  private watch():void{
    const h=this.host,s=h.state(),c=h.camera,look=c.getWorldDirection(new THREE.Vector3()),to=new THREE.Vector3(),reach=h.glass()>.6?230:32,cs=h.cs(),aimed=(x:number,y:number,z:number,wide:number)=>{to.set(x,y,z).sub(c.position);const d=to.length();return d<reach&&to.dot(look)/d>1-wide/Math.max(4,d);};
    let found='',id='';for(const a of h.actors())if(a.species!=='islandScavenger'&&a.state!=='dead'&&aimed(a.position.x,a.position.y+.5,a.position.z,.05)&&h.clear(a)){found=a.species;id=a.id;break;}
    if(!found)for(const [i,p] of h.horses().entries())if(aimed(p.x,p.y+1.2,p.z,.06)){found='horse';id=`horse-${i}`;break;}
    if(found){if(this.seen===id&&s.elapsed-(this.met.get(id)??-1e9)>600){this.met.set(id,s.elapsed);if(this.met.size>200)this.met.clear();if(noteAnimal(s,found)){h.notify(cs?`Zápisník: ${h.name(found)}`:`Notebook: ${h.name(found)}`);h.sound('foley.bag',.6);h.save();}}this.seen=id;return;}this.seen='';
    if(h.held()!=='fieldNotebook'||look.y>-.2)return;const d=Math.min(6,1.7/-look.y),x=c.position.x+look.x*d,z=c.position.z+look.z*d,mark=h.track(x,z);
    if(mark)this.write(cs?'STOPY':'TRACKS',[`${h.name(mark.species)} · ${mark.age<.15?(cs?'čerstvé':'fresh'):mark.age<.5?(cs?'nedávné':'recent'):cs?'staré':'old'}`,`${cs?'míří na':'heading'} ${ROSE[cs?'cs':'en'][roseTo({x:0,z:0},{x:Math.sin(mark.yaw),z:Math.cos(mark.yaw)})]}`],1.2);
  }
  report():{text:string;measuring:boolean}{return{text:this.panel.hidden?'':this.panel.textContent??'',measuring:this.measuring>0};}
  dispose():void{this.panel.remove();}
}
