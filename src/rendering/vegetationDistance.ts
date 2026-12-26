import * as THREE from 'three';

export {VEGETATION_REACH,type VegetationDistance} from '../config/vegetationDistance';

/** Distances from the eye at which a detail level comes in and goes out, as uniform `x..y` in and `z..w` out. */
export const EVERYWHERE=():THREE.Vector4=>new THREE.Vector4(-2,-1,1e6,1e6+1);
export interface VegetationFade{
  /** Eye on the ground plane, renewed every frame, so nothing waits for the next list of plants. */eye:{value:THREE.Vector2};reach:{value:number};band:{value:THREE.Vector4};
  /** Share of the reach at which the first plants end. Each plant has its own end between it and the reach. */thinFrom:number;/** How much wider the last plants stand for the missing ones. */widen:number;/** Low plants give way to things lying on the ground. */low?:boolean;
}
/** Things lying on the ground nearest to the eye: place and the radius in which grass is pressed down, so that small ones are not lost in it. */
export const LYING_MOST=6,LYING_REACH=12;
export const lying={places:{value:Array.from({length:LYING_MOST},()=>new THREE.Vector4())},count:{value:0}};
export function markLying(eye:{x:number;y:number;z:number},things:Iterable<{x:number;y:number;z:number}>,radius=.42):void{
  const near:{x:number;y:number;z:number;d:number}[]=[];for(const p of things){const d=Math.hypot(p.x-eye.x,p.y-eye.y,p.z-eye.z);if(d<LYING_REACH)near.push({x:p.x,y:p.y,z:p.z,d});}
  near.sort((a,b)=>a.d-b.d);lying.count.value=Math.min(near.length,LYING_MOST);for(let i=0;i<lying.count.value;i++){const p=near[i]!;lying.places.value[i]!.set(p.x,p.y,p.z,radius);}
}
/** Every plant has a fixed share between 0 and 1 from its place; it says where between `thinFrom` and the reach the plant ends. The shader works it out the same way. */
export const growthRank=(x:number,z:number):number=>{const v=Math.floor(x*8)*.7548777+Math.floor(z*8)*.5698403;return v-Math.floor(v);};
/** Whether a plant can still be seen from anywhere the player gets to before the next list. The last part allows for the coarser numbers of the shader. */
export const stillGrows=(x:number,z:number,far:number,reach:number,thinFrom:number,spare:number):boolean=>{const rank=growthRank(x,z);return rank>.98||rank<.02||far-spare<reach*(thinFrom+(1-thinFrom)*(rank+.02));};
const COMMON=`#include <common>
uniform vec2 vegetationEye;uniform float vegetationReach;uniform vec4 vegetationBand;varying vec2 vVegetationFade;`;
/**
 * Lets every plant grow in by its own distance and blends two detail levels through each other. Size and blend follow the live eye
 * in the shader; the lists of plants only have to hold a few metres more than what is seen.
 */
export function fadeVegetation<T extends THREE.Material>(material:T,fade:VegetationFade):T{
  const compile=material.onBeforeCompile,key=material.customProgramCacheKey,tag=`vegetation-fade-${fade.thinFrom}-${fade.widen}${fade.low?'-low':''}`;
  material.onBeforeCompile=function(shader,renderer){
    Reflect.apply(compile,this,[shader,renderer]);shader.uniforms.vegetationEye=fade.eye;shader.uniforms.vegetationReach=fade.reach;shader.uniforms.vegetationBand=fade.band;if(fade.low){shader.uniforms.lyingPlaces=lying.places;shader.uniforms.lyingCount=lying.count;}
    shader.vertexShader=shader.vertexShader.replace('#include <common>',fade.low?`${COMMON}\nuniform vec4 lyingPlaces[${LYING_MOST}];uniform int lyingCount;`:COMMON).replace('#include <project_vertex>',`float vegetationSize=1.;vVegetationFade=vec2(1.);
#ifdef USE_INSTANCING
{vec3 base=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;vec2 root=base.xz;${fade.low?'for(int i=0;i<lyingCount;i++){vec4 thing=lyingPlaces[i];if(abs(base.y-thing.y)<1.)transformed.y*=mix(.07,1.,smoothstep(thing.w*.7,thing.w*1.5,distance(root,thing.xz)));}':''}float far=distance(root,vegetationEye),rank=fract(dot(floor(root*8.),vec2(.7548777,.5698403))),end=vegetationReach*mix(${fade.thinFrom.toFixed(3)},1.,rank);
vegetationSize=1.-smoothstep(end*.8,end,far);float wide=1.+${fade.widen.toFixed(3)}*smoothstep(vegetationReach*${(fade.thinFrom*.8).toFixed(3)},vegetationReach,far);transformed*=vec3(wide,1.,wide)*vegetationSize;
vVegetationFade=vec2(smoothstep(vegetationBand.x,vegetationBand.y,far),1.-smoothstep(vegetationBand.z,vegetationBand.w,far));}
#endif
#include <project_vertex>
if(vegetationSize<=0.||vVegetationFade.x<=0.||vVegetationFade.y<=0.)gl_Position=vec4(2.,2.,2.,1.);`);
    // Both levels use the same screen pattern, one the pixels the other leaves out.
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vVegetationFade;').replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
if(vVegetationFade.x<1.||vVegetationFade.y<1.){float grain=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));if(grain>=vVegetationFade.x||grain<1.-vVegetationFade.y)discard;}`);
  };
  material.customProgramCacheKey=()=>`${key.call(material)}|${tag}`;material.needsUpdate=true;return material;
}
/** A copy that keeps the shader edits of its source; `Material.clone` alone loses them. */
export function fadedCopy<T extends THREE.Material>(source:T,fade:VegetationFade):T{
  const copy=source.clone() as T;copy.onBeforeCompile=source.onBeforeCompile;copy.customProgramCacheKey=source.customProgramCacheKey;return fadeVegetation(copy,fade);
}

/** The distant plants of one batch in four quarters around the player, so that those behind the back are not drawn. Near ones are always drawn. */
export class PlantQuarters{
  static readonly NEAR=24;/** Triangles from which leaving out the hidden part is worth more draw calls. */static readonly WORTH=40000;/** Up to this many plants it is cheaper to look at each one than to draw them behind the back. */static readonly FEW=48;private apart=false;private readonly size:number;readonly meshes:THREE.InstancedMesh[];private readonly counts=[0,0,0,0,0];
  constructor(geometry:THREE.BufferGeometry,material:THREE.Material,name:string,private readonly tinted:boolean,/** Near detail levels need no quarters. */private readonly split:boolean){
    this.size=(geometry.index?.count??geometry.getAttribute('position')?.count??0)/3;
    this.meshes=(split?[0,1,2,3,4]:[0]).map(i=>{const mesh=new THREE.InstancedMesh(geometry,material,16);if(tinted)mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(48),3);mesh.name=i?`${name} quarter ${i}`:name;mesh.count=0;mesh.visible=false;mesh.frustumCulled=false;mesh.castShadow=false;mesh.matrixAutoUpdate=false;return mesh;});
  }
  /** Quarter of a place `dx`, `dz` metres from the player; `far` is the distance of its nearest point. */
  static of(dx:number,dz:number,far:number):number{return far<PlantQuarters.NEAR?0:dx<0?dz<0?1:2:dz<0?3:4;}
  /** Starts a new list with room for the counted plants. */
  begin(room:readonly number[]):void{
    const total=room.reduce((a,b)=>a+b,0);this.apart=this.split&&total*this.size>=PlantQuarters.WORTH;
    this.meshes.forEach((mesh,i)=>{this.counts[i]=0;const wanted=this.apart?room[i]!:i?0:total;if(mesh.instanceMatrix.count>=wanted)return;const size=Math.ceil(wanted*1.5);mesh.dispose();mesh.instanceMatrix=new THREE.InstancedBufferAttribute(new Float32Array(size*16),16);if(this.tinted)mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(size*3),3);});
  }
  add(place:number,matrices:ArrayLike<number>,tones:ArrayLike<number>|undefined,from:number,take:number):void{
    const quarter=this.apart?place:0,mesh=this.meshes[quarter]!,at=this.counts[quarter]!,m=mesh.instanceMatrix.array as Float32Array;for(let n=0;n<take*16;n++)m[at*16+n]=matrices[from*16+n]!;
    if(tones&&mesh.instanceColor){const c=mesh.instanceColor.array as Float32Array;for(let n=0;n<take*3;n++)c[at*3+n]=tones[from*3+n]!;}this.counts[quarter]=at+take;
  }
  end():void{this.meshes.forEach((mesh,i)=>{const count=this.counts[i]!;mesh.count=count;if(!count)return;for(const [attribute,size] of [[mesh.instanceMatrix,16],[mesh.instanceColor,3]] as const){if(!attribute)continue;attribute.clearUpdateRanges();attribute.addUpdateRange(0,count*size);attribute.needsUpdate=true;}});}
  show(view:PlantView|null,shown=true):void{this.meshes.forEach((mesh,i)=>{mesh.visible=shown&&mesh.count>0&&(!view||(!i||view.quarters[i-1]!)&&(mesh.count>PlantQuarters.FEW||anyInView(mesh,view)));});}
  get drawn():number{return this.meshes.reduce((n,mesh)=>n+(mesh.visible?mesh.count:0),0);}
}
/** Which quarters around the player the camera can see. */
export interface PlantView{readonly quarters:boolean[];/** Eye, flat direction and half of the picture's width; missing while everything has to be drawn. */cone?:{x:number;z:number;dx:number;dz:number;tan:number}|undefined}
/** Metres a plant may reach beyond its root. */
const WIDTH=3;
/** Whether the camera can see one of the placed models; `width` is how far each may reach beyond its root. */
export function anyInView(mesh:THREE.InstancedMesh,{cone}:PlantView,width=WIDTH):boolean{
  if(!cone)return true;const m=mesh.instanceMatrix.array;
  for(let i=0;i<mesh.count;i++){const x=m[i*16+12]!-cone.x,z=m[i*16+14]!-cone.z,along=x*cone.dx+z*cone.dz;if(along>-width&&Math.abs(x*cone.dz-z*cone.dx)<Math.max(0,along)*cone.tan+width*1.5)return true;}
  return false;
}
const forward=new THREE.Vector3(),place=new THREE.Vector3();
export function plantView(camera:THREE.PerspectiveCamera,view:PlantView):PlantView{
  camera.getWorldDirection(forward);const flat=Math.hypot(forward.x,forward.z),half=Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*camera.aspect);
  // Looking steeply up or down the corners of the picture reach around; then everything is drawn. 20 degrees cover the way until the next list.
  const all=flat<.8,limit=Math.cos(Math.min(Math.PI,Math.PI/4+half/Math.max(.8,flat)+Math.PI/9));
  for(let i=0;i<4;i++)view.quarters[i]=all||((i<2?-1:1)*forward.x+(i%2?1:-1)*forward.z)*Math.SQRT1_2/flat>limit;
  // The corners of a tilted picture reach further aside than its middle.
  const up=Math.tan(THREE.MathUtils.degToRad(camera.fov/2)),room=flat-Math.abs(forward.y)*up;camera.getWorldPosition(place);
  view.cone=room<.15?undefined:{x:place.x,z:place.z,dx:forward.x/flat,dz:forward.z/flat,tan:up*camera.aspect/room*1.05};return view;
}
export interface PlantLevel{geometry:THREE.BufferGeometry;/** Metres up to which this level is drawn; the last one goes on to the reach. */until:number}
/** Metres the player walks before the lists are renewed, and how much more than the visible they hold for it. */
const STEP=3,SPARE=4.5;
/**
 * Draws one island-wide batch of bushes in several detail levels up to the chosen distance. The source keeps every matrix, colour and
 * count for statistics, quality and buildings; it is only taken out of rendering.
 */
export class PlantLevels{
  readonly levels:PlantQuarters[];readonly materials:THREE.Material[];private readonly bands:{from:number;to:number}[];
  private readonly last=new THREE.Vector3(Infinity,0,Infinity);private count=-1;private version=-1;private reachNow=-1;
  constructor(private readonly source:THREE.InstancedMesh,levels:readonly PlantLevel[],private readonly fade:Omit<VegetationFade,'band'>){
    const capacity=source.instanceMatrix.count,width=(metres:number)=>Math.min(8,metres*.14);
    this.bands=levels.map((level,i)=>({from:i?levels[i-1]!.until:-1,to:i===levels.length-1?Infinity:level.until}));
    this.materials=this.bands.map(({from,to})=>{const band=EVERYWHERE();if(from>0)band.x=from-width(from),band.y=from;if(to<Infinity)band.z=to-width(to),band.w=to;return fadedCopy(source.material as THREE.Material,{...fade,band:{value:band}});});
    this.levels=levels.map((level,i)=>{const quarters=new PlantQuarters(level.geometry,this.materials[i]!,`Drawn · ${source.name}`,!!source.instanceColor,i===levels.length-1);for(const mesh of quarters.meshes){mesh.receiveShadow=source.receiveShadow;source.parent?.add(mesh);}return quarters;});
    source.layers.disableAll();
  }
  update(eye:THREE.Vector3,view:PlantView|null=null):void{
    const {source,levels,bands}=this,reach=this.fade.reach.value,version=source.instanceMatrix.version,show=()=>{for(const level of levels)level.show(view,source.visible);};
    if(!source.visible||this.count===source.count&&this.version===version&&this.reachNow===reach&&(this.last.x-eye.x)**2+(this.last.z-eye.z)**2<STEP*STEP){show();return;}
    this.last.copy(eye);this.count=source.count;this.version=version;this.reachNow=reach;
    const from=source.instanceMatrix.array as Float32Array,tones=source.instanceColor?.array as Float32Array|undefined,limit=(reach+SPARE)**2,rooms=levels.map(()=>[0,0,0,0,0]);
    const each=(use:(plant:number,level:number,quarter:number)=>void)=>{for(let i=0;i<source.count;i++){const o=i*16,dx=from[o+12]!-eye.x,dz=from[o+14]!-eye.z,square=dx*dx+dz*dz;if(square>limit)continue;const far=Math.sqrt(square);if(!stillGrows(from[o+12]!,from[o+14]!,far,reach,this.fade.thinFrom,SPARE))continue;const quarter=PlantQuarters.of(dx,dz,far);
      for(let k=0;k<bands.length;k++){const band=bands[k]!;if(far<(band.from>0?band.from-Math.min(8,band.from*.14):-1)-SPARE||far>band.to+SPARE)continue;use(i,k,quarter);}}};
    each((_,k,quarter)=>{rooms[k]![quarter]!++;});levels.forEach((level,k)=>level.begin(rooms[k]!));each((i,k,quarter)=>levels[k]!.add(quarter,from,tones,i,1));for(const level of levels)level.end();show();
  }
}
