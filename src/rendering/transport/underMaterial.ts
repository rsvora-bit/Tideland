import * as THREE from 'three';
import {snowOutside,withoutSnow} from '../snowCover';

/** Loops over the sun leave the program: below the ground it never shines, whatever the shadow map knows. */
import '../steadyLights';
const NO_SUN=THREE.ShaderChunk.lights_fragment_begin.replace('( NUM_DIR_LIGHTS > 0 )','( 0 > 0 )');
const SUN='getDirectionalLightInfo( directionalLight, directLight );';
/** The lamp of the train, the only moving light the tunnels know. */
export const headlight={at:{value:new THREE.Vector3()},way:{value:new THREE.Vector3(0,0,1)},on:{value:0}};
/** Weather on the windows and light in the cabs: rain 0 to 1, seconds, daylight outside 0 to 1, ceiling lamp 0 to 1. */
export const cabin={rain:{value:0},time:{value:0},day:{value:1},lamp:{value:0},/** Frost on the panes, 0 to 1. */frost:{value:0}};
/** Middles of the lit halls: a vehicle that stands there is lit by their tubes. The fourth number is the share of the light that is on, 0 for no hall. */
export const trainHalls={value:[new THREE.Vector4(0,-999,0,0),new THREE.Vector4(0,-999,0,0)]};
/** Trains stay readable in a tunnel, where neither sun nor sky lights them; the lamp in the ceiling reaches only what `cabin` marks as inside. */
export function trainMaterial(material:THREE.Material,slot=''):void{
  if(!(material instanceof THREE.MeshStandardMaterial)||material.name.includes('glow')||material.transparent)return;const before=material.onBeforeCompile,key=material.customProgramCacheKey;
  material.onBeforeCompile=function(shader,renderer){Reflect.apply(before,this,[shader,renderer]);shader.uniforms.cabinLamp=cabin.lamp;shader.uniforms.cabinDay=cabin.day;shader.uniforms.trainHalls=trainHalls;
    shader.vertexShader=shader.vertexShader.replace('void main() {','attribute float cabin;varying float vCabin;varying vec3 vPlace;\nvoid main() {vCabin=cabin;vec4 place=vec4(position,1.);\n#ifdef USE_INSTANCING\nplace=instanceMatrix*place;\n#endif\nvPlace=(modelMatrix*place).xyz;');
    shader.fragmentShader=shader.fragmentShader.replace('*skOpen;','*skOpen*hallSky;').replace('void main() {','varying float vCabin;varying vec3 vPlace;uniform float cabinLamp,cabinDay;uniform vec4 trainHalls[2];\nvoid main() {/* neither sun nor sky gets into a hall whose light is off; lamps in hands still do */float hallSky=1.;for(int i=0;i<2;i++){vec3 d=vPlace-trainHalls[i].xyz;hallSky-=.96*(1.-trainHalls[i].w)*(1.-smoothstep(26.,44.,length(d.xz)))*(1.-smoothstep(6.,8.,abs(d.y)));}').replace('#include <lights_fragment_begin>',THREE.ShaderChunk.lights_fragment_begin.replace(SUN,`${SUN}\ndirectLight.color*=hallSky;`)).replace('#include <metalnessmap_fragment>',`${/* Paint of vehicles is kept: worn at the edges, not blotched all over, and nearly clean inside. */slot==='enamel'?'{float worn=clamp(enamelWear*5.5,.42,1.18);diffuseColor.rgb*=mix(1.,worn,mix(.30,.10,vCabin))/worn;}':''}\n#include <metalnessmap_fragment>`).replace('#include <aomap_fragment>','#include <aomap_fragment>\n/* the roof keeps the light of the track out at night */reflectedLight.directDiffuse*=mix(1.,.06+.94*cabinDay,vCabin);reflectedLight.indirectDiffuse+=diffuseColor.rgb*mix(vec3(.030,.034,.038),mix(vec3(.10,.11,.115),vec3(.34,.31,.25),cabinLamp),vCabin);\n{vec3 tn=normalize((vec4(normal,0.)*viewMatrix).xyz);float hall=0.;for(int i=0;i<2;i++){vec3 d=vPlace-trainHalls[i].xyz;hall+=trainHalls[i].w*(1.-smoothstep(26.,44.,length(d.xz)))*(1.-smoothstep(6.,8.,abs(d.y)));}reflectedLight.indirectDiffuse*=hallSky;reflectedLight.indirectSpecular*=hallSky;reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.92,1.,.84)*hall*(.20+.26*max(tn.y,0.)+.10*abs(tn.x))*(1.-.6*vCabin);}');};
  snowOutside(material,'vCabin');material.customProgramCacheKey=function(){return `${key.call(this)}|train|${slot}`;};material.needsUpdate=true;
}
/** Window of a cab: clear glass with a little dirt and fine drops in the rain. It never writes depth, so nothing behind it is lost. */
export function cabGlass():THREE.MeshBasicMaterial{
  const m=new THREE.MeshBasicMaterial({name:'Cab glass',transparent:true,depthWrite:false,color:0xffffff,opacity:1});
  m.onBeforeCompile=shader=>{Object.assign(shader.uniforms,{glassRain:cabin.rain,glassTime:cabin.time,glassDay:cabin.day,glassFrost:cabin.frost});
    shader.vertexShader=shader.vertexShader.replace('void main() {','varying vec3 vPane;\nvoid main() {vPane=position;');
    shader.fragmentShader=shader.fragmentShader.replace('void main() {',`varying vec3 vPane;uniform float glassRain,glassTime,glassDay,glassFrost;
float gh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y);}
// Drops sit in cells: each is born small, stays, runs down a little and dries.
vec2 drops(vec2 p,float size,float keep){vec2 c=p/size,i=floor(c);float seed=gh(i+size),life=fract(seed*7.3+glassTime*(.05+.06*seed));if(gh(i*1.7+floor(seed*7.3+glassTime*(.05+.06*seed)))>keep)return vec2(0.);vec2 o=vec2(.3+.4*gh(i+3.),.35+.35*gh(i+5.)-.18*life*life),d=fract(c)-o;float r=.10+.14*seed*smoothstep(0.,.2,life),e=length(d*vec2(1.,.82))/r;float body=1.-smoothstep(.75,1.,e);return vec2(body*(1.-smoothstep(.85,1.,life)),clamp(.5-d.y/r*.6,0.,1.));}
void main() {`).replace('#include <opaque_fragment>',`vec2 q=abs(dFdx(vPane.x))+abs(dFdy(vPane.x))>abs(dFdx(vPane.z))+abs(dFdy(vPane.z))?vPane.xy:vPane.zy;
float dirt=smoothstep(.45,.95,gn(q*2.3)*.6+gn(q*7.)*.4),dust=gn(q*60.)*.5+.5;float a=.012+.035*dirt*dust;vec3 tint=mix(vec3(.02),vec3(.46,.47,.44),glassDay);
if(glassRain>.01){vec2 b=drops(q,.055,glassRain*.42),s=drops(q+3.1,.026,glassRain*.42);vec2 w=b.x>s.x?b:s;tint=mix(tint,mix(vec3(.03),vec3(.72,.76,.80),glassDay)*(.55+.7*w.y),w.x);a=mix(a+.02*glassRain,.22,w.x);}
/* a thin veil of ice in patches; the way ahead stays clear to read */if(glassFrost>.01){float big=gn(q*1.7+4.)*.6+gn(q*4.3)*.4,fern=1.-abs(gn(q*21.+gn(q*9.)*2.6)*2.-1.),ice=smoothstep(.80-.34*glassFrost,1.02-.24*glassFrost,big+.16*fern);tint=mix(tint,mix(vec3(.045,.055,.07),vec3(.74,.80,.86),glassDay),ice);a=mix(a,.10+.24*fern*fern,ice*glassFrost);}
outgoingLight=tint;diffuseColor.a=a;
#include <opaque_fragment>`);};
  m.customProgramCacheKey=()=>'cab-glass';return m;
}
/** Ballast: loose stones of the granite texture, each with its own shade and a dark gap round it. */
export function gravelMaterial(material:THREE.Material):void{
  if(!(material instanceof THREE.MeshStandardMaterial))return;const before=material.onBeforeCompile,key=material.customProgramCacheKey;
  material.onBeforeCompile=function(shader,renderer){Reflect.apply(before,this,[shader,renderer]);
    shader.fragmentShader=shader.fragmentShader.replace('void main() {','vec2 gravelAt(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.xx+p.yy)*p.yx);}\nfloat gravelSoft(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(gravelAt(i).x,gravelAt(i+vec2(1.,0.)).x,f.x),mix(gravelAt(i+vec2(0.,1.)).x,gravelAt(i+vec2(1.,1.)).x,f.x),f.y);}\nvoid main() {')
      .replace('#include <map_fragment>','#include <map_fragment>\n{/* patches of coarser and finer stone, pushed about so that no row can be followed */float coarse=gravelSoft(vMapUv*.83+3.1),wide=gravelSoft(vMapUv*.17+9.7);vec2 gp=vMapUv*15.+vec2(gravelSoft(vMapUv*2.3),gravelSoft(vMapUv*2.3+17.))*1.3;gp*=1.-.36*smoothstep(.45,.7,coarse);vec2 gi=floor(gp),gf=fract(gp);float near=9.,next=9.;vec2 who=gi;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 c=vec2(float(i),float(j)),o=c+gravelAt(gi+c)-gf;float d=dot(o,o);if(d<near){next=near;near=d;who=gi+c;}else next=min(next,d);}float gap=sqrt(next)-sqrt(near),fade=1.-smoothstep(.25,.9,fwidth(gp.x)+fwidth(gp.y));vec2 r=gravelAt(who+7.);diffuseColor.rgb*=mix(.62,(.24+.76*smoothstep(.02,.34,gap))*(.52+.80*r.x),fade)*mix(vec3(1.),vec3(1.06,.97,.86),r.y)*mix(vec3(.80,.81,.84),vec3(1.12,1.07,.98),wide)*mix(1.,.78,smoothstep(.55,.85,coarse));}');};
  material.customProgramCacheKey=function(){return `${key.call(this)}|gravel3`;};material.needsUpdate=true;
}
/** Shared state of everything below the ground: time, light of the sky at the entrances and the nearest tubes for glints. */
export const below={/** 1 while somebody flies outside the tunnels and looks in: light to see them by. */look:{value:0},time:{value:0},day:{value:new THREE.Color(1,1,1)},lamps:{value:Array.from({length:4},()=>new THREE.Vector4(0,-999,0,0))}};
/** Share of the light of each station that is on, 0 to 1; the first four stations have a switch. */
export const underZones={value:new THREE.Vector4(1,1,1,1)};
/** Places without a switch, zone 0 and any station after the fourth, always burn. */
export const zoneLit=(zone:number):boolean=>!(zone>=1&&zone<=4)||underZones.value.getComponent(zone-1)>.5;
/** Printed boards of the stations, lit by the tubes above them; `zone` in the shape names the station whose switch turns them dark. */
export function boardMaterial(map:THREE.Texture,name:string):THREE.MeshBasicMaterial{
  const m=new THREE.MeshBasicMaterial({map,color:0x9d9a90,fog:false,name});m.onBeforeCompile=s=>{s.uniforms.underZone=underZones;s.uniforms.underLook=below.look;s.vertexShader=s.vertexShader.replace('void main() {','attribute float zone;uniform vec4 underZone;uniform float underLook;varying float vLit;\nvoid main() {vLit=zone<.5?1.:zone<1.5?underZone.x:zone<2.5?underZone.y:zone<3.5?underZone.z:underZone.w;vLit=max(vLit,underLook);');s.fragmentShader=s.fragmentShader.replace('void main() {','varying float vLit;\nvoid main() {').replace('#include <opaque_fragment>','outgoingLight*=.05+.95*vLit;\n#include <opaque_fragment>');};
  m.customProgramCacheKey=()=>'under-board';return m;
}
/** Share of the light of the sky that loose stones by the track get: next to nothing below the ground. */
export const stoneSky={value:1};
export function skyDimmed(material:THREE.Material):void{const before=material.onBeforeCompile,key=material.customProgramCacheKey;material.onBeforeCompile=function(s,r){Reflect.apply(before,this,[s,r]);s.uniforms.stoneSky=stoneSky;s.fragmentShader=s.fragmentShader.replace('void main() {','uniform float stoneSky;\nvoid main() {').replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.indirectDiffuse*=stoneSky;');};material.customProgramCacheKey=function(){return `${key.call(this)}|dim`;};}
/** Things of the island that also lie below the ground, such as crates: the nearest tubes light them there, and nothing changes above. */
export function tubeLit(material:THREE.Material):void{
  if(!(material instanceof THREE.MeshStandardMaterial)||material.userData.tubeLit)return;material.userData.tubeLit=true;const before=material.onBeforeCompile,key=material.customProgramCacheKey;
  material.onBeforeCompile=function(s,r){Reflect.apply(before,this,[s,r]);s.uniforms.tubeAt=below.lamps;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vTubeAt,vTubeN;').replace('#include <project_vertex>','#include <project_vertex>\n{vec4 tp=vec4(transformed,1.);vec3 tn=objectNormal;\n#ifdef USE_INSTANCING\ntp=instanceMatrix*tp;tn=mat3(instanceMatrix)*tn;\n#endif\nvTubeAt=(modelMatrix*tp).xyz;vTubeN=mat3(modelMatrix)*tn;}');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vTubeAt,vTubeN;uniform vec4 tubeAt[4];').replace('#include <aomap_fragment>','#include <aomap_fragment>\nif(tubeAt[0].w+tubeAt[1].w+tubeAt[2].w+tubeAt[3].w>0.){vec3 tn=normalize(vTubeN);float sum=0.;for(int i=0;i<4;i++){vec3 d=tubeAt[i].xyz-vTubeAt;float far=length(d);sum+=tubeAt[i].w*(.35+.65*max(0.,dot(d/max(far,.01),tn)))*(1.-smoothstep(5.,17.,far))/(1.+far*far*.07);}reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.92,1.,.84)*min(sum,1.4)*.62;}');};
  material.customProgramCacheKey=function(){return `${key.call(this)}|tube`;};material.needsUpdate=true;
}
const fract=(x:number)=>x-Math.floor(x),hash=(x:number)=>fract(Math.sin(x*12.9898)*43758.5453);
/** Light of a tired tube, .3 to 1: mostly steady, now and then a short soft falter. Same rule as in the shader. */
export function flicker(time:number,phase:number):number{const calm=hash(Math.floor(time*.45+phase*17)+phase*91)<.74;return calm?1:1-.7*(hash(Math.floor(time*6)+phase*31)<.45?1:0);}
const FLICKER=`float underHash(float x){return fract(sin(x*12.9898)*43758.5453);}
float underFlick(float p){return underHash(floor(underTime*.45+p*17.)+p*91.)<.74?1.:1.-.7*step(underHash(floor(underTime*6.)+p*31.),.45);}`;
const NOISE=`float un3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
#define UH(q) fract(sin(dot(q,vec3(127.1,311.7,74.7)))*43758.5453)
vec4 l=vec4(UH(i),UH(i+vec3(1,0,0)),UH(i+vec3(0,1,0)),UH(i+vec3(1,1,0))),h=vec4(UH(i+vec3(0,0,1)),UH(i+vec3(1,0,1)),UH(i+vec3(0,1,1)),UH(i+vec3(1,1,1)));vec4 m=mix(l,h,f.z);return mix(mix(m.x,m.y,f.x),mix(m.z,m.w,f.x),f.y);}`;
/** Walls of the stations. The look says what they are made of: 1 bricks of a works, 3 slabs of stone, 4 small old tiles; 0 is plain paint, as on doors. */
const TILES=(metres:number):string=>`{float wear=clamp(enamelWear*5.5,.42,1.18),look=floor(vLook+.5);if(look<.5)diffuseColor.rgb*=mix(1.,wear,.45)/wear;else{vec3 own=vColor.rgb*mix(.92,wear,.18);vec2 at=vMapUv/${metres.toFixed(5)},size=look<2.5?vec2(.26,.13):look<3.5?vec2(1.24,.62):vec2(.15,.15),m=at/size;m.x+=.5*mod(floor(m.y),2.)*step(look,3.5);vec2 id=floor(m),e=fwidth(m)+1e-4,gap=vec2(look<3.5&&look>2.5?.004:.0055)/size,g=abs(fract(m)-.5),j=smoothstep(.5-gap*1.4-e,.5-gap*.8+e*.2,g);
float seen=1.-smoothstep(.25,.8,max(e.x,e.y)),h=fract(sin(dot(id,vec2(12.9898,78.233)))*43758.5453),h2=fract(h*91.7+.13),grime=un3(vec3(vUnder.x*.7,vUnder.y*.22,vUnder.z*.7))*.65+un3(vUnder*2.3)*.35,rough=.34;own*=mix(1.,look>3.5?.78+.40*h:look>2.5?.84+.28*h:.90+.18*h,seen);
if(look>2.5&&look<3.5){float vein=abs(un3(vUnder*1.7+h*9.)-.5)+abs(un3(vUnder*5.1+h*5.)-.5)*.5;own*=mix(.80,1.05,smoothstep(.0,.16,vein));rough=.26;}
if(look>3.5){own=mix(own,own.grb*vec3(1.5,.62,1.1),.10*h2*seen);float lost=step(.60,un3(vec3(id*.095,3.))*.72+h*.28)*step(h2,.86);vec3 bed=vec3(.125,.108,.088)*(.7+.6*un3(vUnder*17.));own=mix(own,bed,lost*mix(.7,1.,seen));rough=mix(rough,.9,lost);}
own*=1.-(look>2.5&&look<3.5?.38:.5)*max(j.x,j.y)*seen;own*=mix(1.12,.62,smoothstep(.34,.80,grime));diffuseColor.rgb=own;roughnessFactor=mix(roughnessFactor,mix(rough,.7,smoothstep(.5,.85,grime)),.7);}}`;
/** Floors, ceilings and sprayed walls are cast in place: the picture of the old concrete has streaks that only belong on a wall, and it would repeat every two metres. */
const CEMENT=(metres:number):string=>`{float look=floor(vLook+.5),spray=step(1.5,look)*step(look,2.5),flat_=smoothstep(.55,.75,abs(uN.y)),poured=max(flat_,spray);if(poured>.01){float away=length(vUnder-cameraPosition),a=un3(vUnder*.47),b=un3(vUnder*2.1+9.),c=mix(un3(vUnder*13.),.5,smoothstep(9.,30.,away)),d=mix(un3(vUnder*53.),.5,smoothstep(3.,11.,away));
vec3 own=vec3(.150,.146,.137)*(.62+.42*a+.30*b)*(.76+.26*c+.22*d);vec2 at=vMapUv/${metres.toFixed(5)};
if(spray>.5){float lump=un3(vUnder*4.3)*.40+c*.32+d*.28;lump=smoothstep(.22,.78,lump);own=mix(own,vec3(.165,.150,.130)*(.45+1.05*lump)*(.82+.36*b),1.-flat_*.4);}
if(look>.5&&uN.y>.7){vec2 w=fwidth(at)+1e-4,q=abs(fract(at/vec2(1.9,4.)+vec2(0.,.5))-.5)*vec2(1.9,4.);float joint=1.-min(smoothstep(.008,.014+w.x,q.x),smoothstep(.008,.014+w.y,q.y));own*=1.-.55*joint;}
if(uN.y<-.5){float plank=at.y/.31,w=fwidth(plank);own*=mix(1.,(.90+.20*fract(sin(floor(plank)*43.7)*917.3))*(1.-.30*smoothstep(.46-w,.49,abs(fract(plank)-.5))),1.-smoothstep(.2,.7,w));}
diffuseColor.rgb=mix(diffuseColor.rgb,vColor.rgb*own,poured);}}`;
/**
 * Turns a surface of the island into one below the ground: its light is the `bake` in the shape, point lights still work. `live` holds
 * what changes: light of a faltering tube, its phase and the share of daylight. Floors keep puddles and walls damp streaks with glints
 * of the nearest tubes; nothing here adds a real light.
 */
export function underMaterial(material:THREE.Material,slot=''):void{
  withoutSnow(material);if('fog' in material)material.fog=false;if(!(material instanceof THREE.MeshStandardMaterial))return;
  const before=material.onBeforeCompile,key=material.customProgramCacheKey,glow=slot==='glow',damp=slot==='concrete'||slot==='stone',tiles=slot==='enamel',metres=material.map?.repeat.x??1;
  material.onBeforeCompile=function(shader,renderer){Reflect.apply(before,this,[shader,renderer]);Object.assign(shader.uniforms,{trainAt:headlight.at,trainWay:headlight.way,trainOn:headlight.on,underTime:below.time,underLook:below.look,underDay:below.day,underLamp:below.lamps,underZone:underZones});
    shader.vertexShader=shader.vertexShader.replace('void main() {',`attribute vec3 bake,live;attribute float zone;uniform vec4 underZone;varying vec3 vBake,vUnder;varying float vNarrow,vLook;uniform float underTime,underLook;uniform vec3 underDay;\n${FLICKER}\nvoid main() {vLook=floor(live.y*.25);float zi=floor(zone+.001),zoned=1.-fract(zone)*1.0204*(1.-(zi<.5?1.:zi<1.5?underZone.x:zi<2.5?underZone.y:zi<3.5?underZone.z:underZone.w));float phase=live.y-4.*vLook;vNarrow=step(1.5,phase);${glow?'vBake=vec3(live.x>0.?underFlick(live.y):1.)*zoned;':'vBake=(bake+vec3(.92,1.,.84)*live.x*underFlick(phase-2.*vNarrow))*zoned+underDay*live.z+underLook*(.34+.16*normal.y);'}vUnder=(modelMatrix*vec4(position,1.)).xyz;`);
    if(glow){shader.fragmentShader=shader.fragmentShader.replace('void main() {','varying vec3 vBake,vUnder;\nvoid main() {').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance=vColor*1.9*vBake;');return;}
    // No sky is mirrored below the ground.
    shader.fragmentShader=shader.fragmentShader.replace('*skOpen;','*0.;').replace('void main() {',`varying float vNarrow,vLook;varying vec3 vBake,vUnder;uniform vec3 trainAt,trainWay;uniform float trainOn;uniform vec4 underLamp[4];\n${damp||tiles?NOISE:''}\nvoid main() {float uWet=0.,uDamp=0.;vec3 uN=normalize((vec4(vNormal,0.)*viewMatrix).xyz);`).replace('#include <lights_fragment_begin>',NO_SUN)
      .replace('#include <metalnessmap_fragment>',`${tiles?TILES(metres):''}${slot==='concrete'?CEMENT(metres):''}${damp?`if(uN.y>.85){float w=un3(vec3(vUnder.x*.42,0.,vUnder.z*.42))*.68+un3(vec3(vUnder.x*1.7,3.,vUnder.z*1.7))*.32;uDamp=smoothstep(.46,.60,w);uWet=smoothstep(.585,.62,w)*(1.-vNarrow);}else if(abs(uN.y)<.8){float w=un3(vec3(vUnder.x*.8,vUnder.y*.11,vUnder.z*.8))*.7+un3(vec3(vUnder.x*3.1,vUnder.y*.3,vUnder.z*3.1))*.3;uDamp=smoothstep(.52,.72,w);}else uDamp=smoothstep(.56,.72,un3(vUnder*.5));diffuseColor.rgb*=(1.-.42*uDamp)*(1.-.45*uWet);roughnessFactor=mix(mix(roughnessFactor,.55,uDamp),.07,uWet);`:''}\n#include <metalnessmap_fragment>`)
      .replace('#include <aomap_fragment>',`#include <aomap_fragment>
reflectedLight.indirectDiffuse=diffuseColor.rgb*vBake;if(trainOn>0.){vec3 ray=vUnder-trainAt;float far=length(ray);ray/=max(far,.01);float cone=smoothstep(.72,.97,dot(ray,trainWay));reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.93,.76)*cone*trainOn*(.25+.75*abs(dot(ray,normalize((vec4(normal,0.)*viewMatrix).xyz))))*5./(1.+far*.12+far*far*.006);}reflectedLight.indirectSpecular=vBake*mix(vec3(.012),material.specularColor*.55,metalnessFactor);
${damp?`float shine=max(uWet,uDamp*.16);if(shine>.01){vec3 V=normalize(vUnder-cameraPosition),nn=uWet>.01?vec3(0.,1.,0.):uN,R=reflect(V,nn);float F=.05+.75*pow(1.-clamp(dot(R,nn),0.,1.),4.),s=0.,k=uWet>.01?26.:.9;for(int i=0;i<4;i++){vec3 L=underLamp[i].xyz-vUnder;float t=max(dot(L,R),0.);vec3 o=L-R*t;s+=underLamp[i].w*(exp(-dot(o,o)*k)+uWet*.10*exp(-dot(o,o)*1.6));}reflectedLight.indirectSpecular+=shine*F*(vec3(.92,1.,.84)*s*(uWet>.01?5.:.8)+vBake*uWet*.55);}`:''}`);};
  material.customProgramCacheKey=function(){return `${key.call(this)}|under6|${glow?'g':damp?`d${slot==='concrete'?`c${metres.toFixed(3)}`:''}`:tiles?`t${metres.toFixed(3)}`:''}`;};material.needsUpdate=true;
}
