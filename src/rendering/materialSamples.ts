import * as THREE from 'three';
import type {InteractionInfo,Language,ShaderStyle} from '../core/types';
import {DEVELOPMENT_MATERIAL_VARIANTS,type ApprovedDevelopmentMaterial} from './developmentMaterialVariants';

type Pair=readonly [en:string,cs:string];
/** The balls at the viewpoint of the Development Island. Each shows one kind of surface, so that a change of light, weather or graphics style can be judged on all of them at once. */
export interface StyleSample {id:string;name:Pair;type:Pair;/** What to look at. */watch:Pair;color:number;roughness:number;metalness:number}
export const STYLE_SAMPLES:readonly StyleSample[]=[
  {id:'mirror ball',name:['Mirror ball','Zrcadlová koule'],type:['polished metal','leštěný kov'],watch:['sky, clouds and sun are mirrored; ground below the skyline is a plain dark shape','odráží se obloha, mraky a slunce; pod obzorem je jen tmavý obrys země'],color:0xffffff,roughness:.04,metalness:1},
  {id:'brushed metal',name:['Brushed steel','Broušená ocel'],type:['bare metal','holý kov'],watch:['soft sheen of the sky and a wide highlight of the sun','měkký lesk oblohy a široký odlesk slunce'],color:0xb9bec0,roughness:.38,metalness:1},
  {id:'rust',name:['Rust','Rez'],type:['corroded metal','zrezivělý kov'],watch:['warm colour without shine','teplá barva bez lesku'],color:0x8a5236,roughness:.82,metalness:.35},
  {id:'stone sample',name:['Stone','Kámen'],type:['rough mineral','drsný nerost'],watch:['shadow side and wetness in rain','stinná strana a vlhkost v dešti'],color:0x878378,roughness:.92,metalness:0},
  {id:'wood sample',name:['Wood','Dřevo'],type:['raw timber','surové dřevo'],watch:['darkening in rain','ztmavnutí v dešti'],color:0x80603c,roughness:.86,metalness:0},
  {id:'white sample',name:['White reference','Bílá reference'],type:['white paint','bílý nátěr'],watch:['tint and brightness of the light','zabarvení a jas světla'],color:0xeeeeea,roughness:.6,metalness:0},
  {id:'glazed blue',name:['Blue glaze','Modrá glazura'],type:['glazed ceramic','glazovaná keramika'],watch:['sharp highlight on a dark colour','ostrý odlesk na tmavé barvě'],color:0x2c5f78,roughness:.12,metalness:0},
];
const STYLE_NAMES:Readonly<Record<ShaderStyle,Pair>>={original:['Original','Původní'],cinematic:['Cinematic Coast','Filmové pobřeží'],vibrant:['Vibrant Survival','Živé barvy'],ultra:['Ultra Atmosphere','Ultra atmosféra']};
const SURFACES:Readonly<Record<string,Pair>>={terrain:['ground','povrch země'],rock:['rock','skála'],bark:['bark','kůra stromu'],structure:['building part','stavební díl'],equipment:['equipment','vybavení']};
export type SampleTag={style:string}|{material:ApprovedDevelopmentMaterial;mode:'original'|'candidate'};
const number=(value:number,cs:boolean)=>cs?String(value).replace('.',','):String(value);

/** What the crosshair says about a sample. */
export function sampleInfo(tag:SampleTag,language:Language,style:ShaderStyle):InteractionInfo{
  const cs=language==='cs',at=cs?1:0;
  if('style' in tag){const sample=STYLE_SAMPLES.find(item=>item.id===tag.style)!;
    return{title:sample.name[at],action:'',key:'',detail:`${sample.type[at]} · ${cs?'drsnost':'roughness'} ${number(sample.roughness,cs)} · ${cs?'kovovost':'metalness'} ${number(sample.metalness,cs)}`,note:cs?`Všimni si: ${sample.watch[1]} · styl grafiky: ${STYLE_NAMES[style][1]}`:`Look for: ${sample.watch[0]} · graphics style: ${STYLE_NAMES[style][0]}`};}
  const profile=DEVELOPMENT_MATERIAL_VARIANTS[tag.material],surface=SURFACES[profile.surface]![at],original=tag.mode==='original';
  return{title:profile.label,action:'',key:'',detail:`${surface} · ${original?cs?'PŮVODNÍ':'ORIGINAL':cs?'KANDIDÁT':'CANDIDATE'}`,note:original?cs?'Dnešní povrch hry':'The surface the game uses today':cs?'Navržená náhrada, jen k porovnání tady na ostrově':'A proposed replacement, only for comparison on this island'};
}
export const sampleTag=(object:THREE.Object3D):SampleTag|undefined=>object.userData.materialSample as SampleTag|undefined;

/** A small board over a compared material: its name and whether it is today's surface or the proposed one. */
export function sampleLabel(id:ApprovedDevelopmentMaterial,mode:'original'|'candidate'):{sprite:THREE.Sprite;material:THREE.SpriteMaterial;map:THREE.CanvasTexture}{
  const profile=DEVELOPMENT_MATERIAL_VARIANTS[id],canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;const c=canvas.getContext('2d');
  if(c){c.fillStyle='rgba(10,18,16,.86)';c.fillRect(0,0,512,128);c.fillStyle=mode==='original'?'#cbbf9f':'#d98f62';c.fillRect(0,0,10,128);c.textBaseline='middle';c.fillStyle='#f1efe4';c.font="700 54px 'Barlow Condensed',sans-serif";c.fillText(profile.label.replace(/^.*?· /,'').replace(/_/g,' '),30,44,466);c.fillStyle=mode==='original'?'#cbbf9f':'#e6a57c';c.font="600 36px 'Barlow Condensed',sans-serif";c.fillText(`${SURFACES[profile.surface]![1]} · ${mode==='original'?'PŮVODNÍ':'KANDIDÁT'}`,30,96,466);}
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;const material=new THREE.SpriteMaterial({map,toneMapped:false,fog:false,depthTest:false}),sprite=new THREE.Sprite(material);sprite.name='Material sample label';sprite.scale.set(3.3,.825,1);sprite.renderOrder=20;return{sprite,material,map};
}
