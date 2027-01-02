import {poiName} from '../crafting/craftingGuidance';
import {DEVELOPMENT_ALL_PLACES} from '../world/developmentTransport';
import {DEVELOPMENT_ISLAND,DEVELOPMENT_ZONES,developmentTerrainHeight} from '../world/developmentIsland';

export type DevelopmentTool='place'|'sky'|'style'|'bird'|'critter'|'voice'|'supply'|'snow';
type Pair=readonly [en:string,cs:string];
const SKY:readonly (readonly [string,Pair])[]=[['sunrise',['Sunrise','Východ']],['noon',['Noon','Poledne']],['sunset',['Sunset','Západ']],['midnight',['Night','Noc']],['clear',['Clear','Jasno']],['fog',['Fog','Mlha']],['rain',['Rain','Déšť']],['storm',['Storm','Bouřka']]];
const SNOW:readonly (readonly [string,Pair])[]=[['begin',['Clouds come first','Začátek: přicházejí mraky']],['light',['Light snow','Slabé sněžení']],['heavy',['Heavy snow','Silné sněžení']],['covered',['Everything white','Vše pod sněhem']],['frozen',['Lakes frozen','Zamrzlá jezera']],['melting',['Melting','Tání']],['normal',['Back to normal weather','Zpět na běžné počasí']]];
const STYLE:readonly (readonly [string,Pair])[]=[['original',['Original','Original']],['cinematic',['Cinematic Coast','Cinematic Coast']],['vibrant',['Vibrant Survival','Vibrant Survival']]];
const BIRDS:readonly (readonly [string,Pair])[]=[['gull',['Gull','Racek']],['tit',['Tit','Sýkora']],['robin',['Robin','Červenka']],['finch',['Finch','Pěnkava']],['raven',['Raven','Krkavec']],['buzzard',['Buzzard','Káně']],['owl',['Owl','Sova']],['all',['Natural mix','Přirozená směs']]];
const CRITTERS:readonly (readonly [string,Pair])[]=[['squirrel',['Squirrel','Veverka']],['crab',['Crab','Krab']],['frog',['Frog','Žába']],['butterfly',['Butterfly','Motýl']],['dragonfly',['Dragonfly','Vážka']],['all',['Natural mix','Přirozená směs']]];
/** Every sound a tester may want to place around the listener. */
export const VOICES:readonly (readonly [cue:string,label:Pair])[]=[
  ['bird.gull.call',['Gull','Racek']],['bird.tit.song',['Tit','Sýkora']],['bird.robin.song',['Robin','Červenka']],['bird.finch.song',['Finch','Pěnkava']],['bird.raven.call',['Raven','Krkavec']],['bird.buzzard.call',['Buzzard','Káně']],['bird.owl.call',['Owl','Sova']],
  ['wildlife.wolf.howl',['Wolf howl','Vlk · vytí']],['wildlife.wolf.growl',['Wolf growl','Vlk · vrčení']],['wildlife.boar.grunt',['Boar','Kanec']],['wildlife.deer.bark',['Deer','Jelen']],['wildlife.goat.bleat',['Goat','Koza']],['wildlife.fox.bark',['Fox','Liška']],['wildlife.bear.growl',['Bear','Medvěd']],['wildlife.polarbear.roar',['Polar bear','Lední medvěd']],['wildlife.snake.hiss',['Viper','Zmije']],['wildlife.crocodile.bellow',['Crocodile','Krokodýl']],['wildlife.chicken.cluck',['Hen','Slepice']],
  ['nature.crickets',['Crickets','Cvrčci']],['nature.frog',['Frog','Žába']],['nature.creak',['Creaking tree','Vrzání stromu']],['foley.wood',['Axe into wood','Sekera do dřeva']],['foley.stone',['Pick into stone','Krumpáč do kamene']],['foley.water.enter',['Splash','Šplouchnutí']],
];
const FROM:readonly (readonly [string,Pair])[]=[['0',['Ahead','Vpředu']],['90',['Right','Vpravo']],['180',['Behind','Vzadu']],['270',['Left','Vlevo']],['circle',['Walk around me','Obejít mě']]];
const two=(pair:Pair)=>`data-en="${pair[0]}" data-cs="${pair[1]}"`,buttons=(tool:DevelopmentTool,list:readonly (readonly [string,Pair])[])=>list.map(([value,label])=>`<button data-development-tool="${tool}" data-value="${value}" ${two(label)}>${label[0]}</button>`).join('');
const group=(title:Pair,body:string,cls='')=>`<div class="development-group ${cls}"><h5 ${two(title)}>${title[0]}</h5><div>${body}</div></div>`;
/** Part of the world on the map of the panel: the land without the empty sea round it. */
const MAP={x:55,z:0,size:900},percent=(v:number)=>`${v.toFixed(1)}%`,onMap=(p:{x:number;z:number})=>({x:((p.x-MAP.x)/MAP.size+.5)*100,y:((p.z-MAP.z)/MAP.size+.5)*100});
/** Percent of the map between the middles of two zone buttons, so that none covers another. */
export const ZONE_GAP=8.8;
/** Moves crowded buttons apart, each as little as it can; the order of the points stays. */
export function spreadZones(points:readonly {x:number;y:number}[],gap=ZONE_GAP):{x:number;y:number}[]{
  const out=points.map(p=>({...p}));for(let round=0;round<400;round++){let moved=false;for(let i=0;i<out.length;i++)for(let j=0;j<i;j++){const a=out[i]!,b=out[j]!;let dx=a.x-b.x,dy=a.y-b.y,d=Math.hypot(dx,dy);if(d>=gap)continue;if(d<.01){dx=1;dy=i%2?.5:-.5;d=Math.hypot(dx,dy);}const push=(gap+.05-Math.min(d,gap))/2/d;a.x+=dx*push;a.y+=dy*push;b.x-=dx*push;b.y-=dy*push;moved=true;}
    for(const p of out){p.x=Math.max(5,Math.min(95,p.x));p.y=Math.max(5,Math.min(95,p.y));}if(!moved)break;}return out;}
export const ZONE_PLACES=spreadZones(DEVELOPMENT_ZONES.map(zone=>onMap(zone.position)));

/** Markup of the Development Island tools: a map of the zones and places, then everything a tester can call up. */
export function developmentPanel():string{
  return `<div class="development-map" role="group" aria-label="Development Island test zones"><canvas width="192" height="192" aria-hidden="true"></canvas>${DEVELOPMENT_ZONES.map((zone,i)=>`<button data-development-action="zone" data-zone="${zone.id}" style="--zone-x:${percent(ZONE_PLACES[i]!.x)};--zone-y:${percent(ZONE_PLACES[i]!.y)}">${zone.letter}</button>`).join('')}${DEVELOPMENT_ALL_PLACES.map(place=>`<button class="development-place" data-development-tool="place" data-value="${place.id}" data-kind="${place.kind}" style="--zone-x:${percent(onMap(place).x)};--zone-y:${percent(onMap(place).y)}" aria-label="${poiName('en',place.kind)}"></button>`).join('')}</div>`
    +`<p class="development-use" data-development-use aria-live="polite"></p>`
    +group(['Zones','Zóny'],DEVELOPMENT_ZONES.map(zone=>`<button data-development-action="zone" data-zone="${zone.id}" data-label="zone">${zone.letter} · ${zone.name.en}</button>`).join(''),'development-list')
    +group(['Places','Lokace'],DEVELOPMENT_ALL_PLACES.map(place=>`<button data-development-tool="place" data-value="${place.id}" data-kind="${place.kind}" data-label="place">${poiName('en',place.kind)}</button>`).join(''),'development-list')
    +group(['Time and weather','Čas a počasí'],buttons('sky',SKY))+group(['Snowfall (zone W)','Sněžení (zóna W)'],buttons('snow',SNOW))+group(['Graphics style','Grafický styl'],buttons('style',STYLE))+group(['Call a bird','Přivolat ptáka'],buttons('bird',BIRDS))+group(['Call a small animal','Přivolat zvířátko'],buttons('critter',CRITTERS))
    +group(['Sound from a direction','Zvuk ze směru'],`<select data-development-voice aria-label="Sound">${VOICES.map(([cue,label])=>`<option value="${cue}" ${two(label)}>${label[0]}</option>`).join('')}</select><select data-development-distance aria-label="Distance">${[3,10,25,60].map(m=>`<option value="${m}"${m===10?' selected':''}>${m} m</option>`).join('')}</select>${buttons('voice',FROM)}`)
    +group(['Supplies','Zásoby'],buttons('supply',[['tools',['Tools and torch','Nástroje a pochodeň']],['throw',['Things to throw','Věci k házení']],['new',['New items of v0.20','Nové předměty v0.20']],['fish',['Fishing rod and bait','Prut a návnada']],['fuel',['Fuel, pry bar, substation parts','Palivo, páčidlo, díly rozvodny']],['sea',['Diving gear, paddle, card and parts','Výstroj na potápění, pádlo, karta a díly']],['drop',['Call the supply plane','Přivolat letadlo se zásobami']],['build',['Building materials','Stavební materiál']],['refill',['Refill ores and trees','Obnovit rudy a stromy']]]));
}
/** Language of the generated labels and the drawing of the map, which is made only when the panel first shows. */
export function refreshDevelopmentPanel(root:HTMLElement,cs:boolean,draw:boolean):void{
  const panel=root.querySelector<HTMLElement>('.development-island-controls');if(!panel)return;
  for(const node of panel.querySelectorAll<HTMLElement>('[data-en]'))node.textContent=(cs?node.dataset.cs:node.dataset.en)??'';
  for(const zone of DEVELOPMENT_ZONES){const name=cs?zone.name.cs:zone.name.en;for(const node of panel.querySelectorAll<HTMLElement>(`[data-zone="${zone.id}"]`)){node.title=`${name} · ${cs?zone.use.cs:zone.use.en}`;node.setAttribute('aria-label',name);if(node.dataset.label)node.textContent=`${zone.letter} · ${name}`;}}
  for(const node of panel.querySelectorAll<HTMLElement>('[data-kind]')){const name=poiName(cs?'cs':'en',Number(node.dataset.kind));node.title=name;node.setAttribute('aria-label',name);if(node.dataset.label)node.textContent=name;}
  const canvas=panel.querySelector('canvas'),c=draw&&canvas&&!canvas.dataset.drawn?canvas.getContext('2d'):null;if(!canvas||!c)return;canvas.dataset.drawn='1';
  const n=canvas.width,image=c.createImageData(n,n),at=(i:number,middle:number)=>(i/(n-1)-.5)*MAP.size+middle;
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=at(i,MAP.x),z=at(j,MAP.z),h=developmentTerrainHeight(DEVELOPMENT_ISLAND.seed,x,z),slope=h-developmentTerrainHeight(DEVELOPMENT_ISLAND.seed,x+3,z+3),shade=1+Math.max(-.22,Math.min(.22,slope*.09)),color=h<-13?[16,48,68]:h<-7?[24,66,86]:h<-2.4?[33,86,106]:h<-.12?[62,122,134]:h<1.3?[196,180,138]:h<14?[106,128,80]:h<27?[128,128,106]:[176,178,172],k=(j*n+i)*4;for(let q=0;q<3;q++)image.data[k+q]=color[q]!*(h<-.12?1:shade);image.data[k+3]=255;}
  c.putImageData(image,0,0);
}
