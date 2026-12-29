import * as THREE from 'three';
import {snowHold} from '../snowCover';
import {ROAD_HALF,type TransportPlan} from '../../world/transport';
import {asphaltPatchGLSL} from '../asphalt';
import {beside,stations} from './kit';
import {crossingAprons,type CrossingShape} from './crossing';

/** Asphalt of the bridges. Same cracks, patches and worn paint as the painted roads of landscapeGround.ts, so a road runs over a bridge without a seam: change both together. */
const DECK=/* glsl */`
float dkH(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float dkN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(dkH(i),dkH(i+vec2(1,0)),f.x),mix(dkH(i+vec2(0,1)),dkH(i+1.),f.x),f.y);}
float dkCrack(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y)),o=g+vec2(dkH(i+g),dkH(i+g+17.3))-f;float d=dot(o,o);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(b)-sqrt(a);}
${asphaltPatchGLSL('dkMend','dkH')}
`;
/** Asphalt. Dark and smooth, it holds less snow than grass, so its lines stay readable for a while. */
export function deckMaterial(wetness:{value:number}):THREE.MeshStandardMaterial{
  const m=new THREE.MeshStandardMaterial({name:'Road deck',roughness:.86,metalness:0});m.userData.surfaceWetness=wetness;
  m.onBeforeCompile=s=>{s.uniforms.dkWet=wetness;
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 lane;varying vec3 vLane;varying vec2 vDeck;').replace('#include <begin_vertex>','#include <begin_vertex>\nvLane=lane;vDeck=(modelMatrix*vec4(position,1.)).xz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nuniform float dkWet;varying vec3 vLane;varying vec2 vDeck;${DECK}`)
      .replace('#include <map_fragment>',`vec2 g=vDeck;float viewD=length(vViewPosition),n1=dkN(g*.05),n2=dkN(g*.31),n3=dkN(g*1.7),far=smoothstep(14.,60.,viewD),fine=mix(dkN(g*31.),.5,far),grit=mix(dkN(g*83.+4.),.5,smoothstep(5.,18.,viewD));
vec2 cp=g+vec2(n3-.5,n2-.5)*1.3+vec2(fine-.5,grit-.5)*.10;float c1=dkCrack(cp*.42),c2=dkCrack(cp*1.9+7.),net=smoothstep(.54,.68,dkN(g*.17+5.)*.6+n2*.4),crack=min(1.,(1.-smoothstep(.004,.016,c1))*.85+(1.-smoothstep(.012,.05,c2))*net*.9)*(1.-far*.6);
float across=vLane.x,inside=vLane.y-abs(across),patchy=0.;vec3 mend=dkMend(g,n3,.012+length(fwidth(g))*.7);patchy=mend.x;vec3 tar=mix(vec3(.066,.067,.069),vec3(.112,.109,.102),n2*.6+n1*.4)*(.80+fine*.26+grit*.22);tar*=mix(1.,mix(.66,.94,mend.z),patchy)*(1.-mend.y*.42);tar*=mix(1.,mix(1.13,.84,dkWet),exp(-pow((abs(across)-1.55)/.55,2.)));crack*=1.-patchy*.85;tar=mix(tar,vec3(.050,.047,.042),crack*.75);
/* dust gathers along the kerb */tar=mix(tar,vec3(.20,.165,.115),smoothstep(.25,-.35,inside)*.55*(.5+n3));
float dash=vLane.z<-.5?0.:.5+.5*cos(vLane.z/9.*6.2831853),main=step(-.5,vLane.z),px=max(.012,fwidth(across)*.75),wear=smoothstep(.30,.56,n3*.55+fine*.45),centre=(1.-smoothstep(.07,.07+px,abs(across)))*smoothstep(.45,.62,dash),side=1.-smoothstep(.055,.055+px,abs(inside-.42)),paint=max(centre,side*.9)*main*wear*(1.-crack*.8);tar=mix(tar,vec3(.50,.49,.44),paint*.78);
diffuseColor.rgb=tar*(1.-.38*dkWet);`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(mix(.86,.72,patchy),.34,dkWet*.8);')
      .replace('#include <normal_fragment_maps>','{vec3 bump=vec3((fine-.5)*.35,0.,(grit-.5)*.35)*(1.-far);normal=normalize(normal+mat3(viewMatrix)*bump*.6);}');};
  snowHold(m,.72);m.customProgramCacheKey=()=>'road-deck-v2';return m;
}
/** Top of every asphalted bridge between its kerbs and the asphalt up to the rails; null on an island without either. */
export function roadDecks(plan:TransportPlan,rise:(road:TransportPlan['roads'][number],from:number,to:number,i:number)=>number,crossings:readonly CrossingShape[]=[]):THREE.BufferGeometry|null{
  const pos:number[]=[],nor:number[]=[],lane:number[]=[],index:number[]=[],busy=new Map<string,number>();for(const r of plan.roads)if(r.kind!=='track')for(const e of r.ends)busy.set(e,(busy.get(e)??0)+1);
  for(const road of plan.roads){if(road.kind==='track')continue;const way=stations(road.points),half=ROAD_HALF[road.kind],total=(way.length-1)*3;for(const b of road.bridges){const from=Math.max(0,b.from-1),to=Math.min(way.length-1,b.to+1),start=pos.length/3;
    for(let i=from;i<=to;i++){const s=way[i]!,p=way[Math.max(from,i-1)]!,q=way[Math.min(to,i+1)]!,slope=(q.p.y-p.p.y)/(Math.hypot(q.p.x-p.p.x,q.p.z-p.p.z)||1),l=Math.hypot(1,slope),at=i*3,open=Math.min((busy.get(road.ends[0])??0)>2?at:99,(busy.get(road.ends[1])??0)>2?total-at:99);
      for(const u of [-1,1]){const v=beside(s,u*(half+.23),rise(road,b.from,b.to,i));pos.push(v.x,v.y,v.z);nor.push(-s.dx*slope/l,1/l,-s.dz*slope/l);lane.push(u*(half+.23),half,road.kind==='main'&&open>=9?at:-1);}
      if(i>from){const k=start+(i-from)*2;index.push(k-2,k-1,k+1,k-2,k+1,k);}}}}
  crossingAprons(crossings,{pos,nor,lane,index});if(!index.length)return null;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('lane',new THREE.Float32BufferAttribute(lane,3));g.setIndex(index);return g;
}
