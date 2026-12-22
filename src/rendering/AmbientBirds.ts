import * as THREE from 'three';
import {randomSource} from '../world/noise';

export interface BirdFlock {x:number;y:number;z:number;radius:number;forest:boolean}
const PER_FLOCK=9;
/** Flocks live over the shore and the forest. The seed alone places them; they are scenery and take part in nothing else. */
export function placeFlocks(seed:number,halfSize:number,heightAt:(x:number,z:number)=>number,biomeAt:(x:number,z:number)=>string,count=14):BirdFlock[]{
  const rand=randomSource(seed^0x51f15e),flocks:BirdFlock[]=[];
  for(let i=0;i<900&&flocks.length<count;i++){const forest=flocks.length%3===2,x=(rand()-.5)*halfSize*1.8,z=(rand()-.5)*halfSize*1.8,h=heightAt(x,z);if(forest?biomeAt(x,z)!=='TEMPERATE FOREST':h<-2||h>4||biomeAt(x,z)==='WETLAND / MARSH')continue;if(flocks.some(f=>Math.hypot(f.x-x,f.z-z)<130))continue;flocks.push({x,z,y:Math.max(0,h)+(forest?24:13)+rand()*9,radius:(forest?16:22)+rand()*16,forest});}
  return flocks;
}

/** One instanced draw for every bird: 6 triangles each, wing beats and circling done in the vertex shader. */
export class AmbientBirds {
  readonly mesh:THREE.InstancedMesh;readonly flocks:BirdFlock[];
  private readonly uniforms={time:{value:0},present:{value:1},light:{value:new THREE.Color(1,1,1)}};
  constructor(scene:THREE.Scene,seed:number,halfSize:number,heightAt:(x:number,z:number)=>number,biomeAt:(x:number,z:number)=>string){
    this.flocks=placeFlocks(seed,halfSize,heightAt,biomeAt);const geometry=new THREE.BufferGeometry();
    // Body, tail and two wings bent at the elbow. The third value of `wing` says how far a point swings.
    geometry.setAttribute('position',new THREE.Float32BufferAttribute([0,0,.30, .055,0,-.06, -.055,0,-.06,  0,.01,-.34, .05,0,.10, .27,.03,.05, .04,0,-.09, .62,0,-.11, -.05,0,.10, -.27,.03,.05, -.04,0,-.09, -.62,0,-.11],3));
    geometry.setAttribute('shade',new THREE.Float32BufferAttribute([1,.95,.95,.85,.92,.88,.9,.28,.92,.88,.9,.28],1));geometry.setIndex([0,1,2,2,1,3,4,6,5,5,6,7,8,9,10,9,11,10]);
    const material=new THREE.ShaderMaterial({side:THREE.DoubleSide,fog:false,uniforms:this.uniforms,
      vertexShader:`uniform float time;attribute float shade;attribute vec4 orbit;attribute vec4 trait;varying float vShade;varying float vForest;varying float vFar;
void main(){float turn=trait.w*(trait.x+time*trait.y),r=orbit.w*(1.+.16*sin(time*.21+trait.x*3.)),a=turn;vec3 centre=orbit.xyz+vec3(cos(a)*r,sin(time*.33+trait.x*5.)*1.8,sin(a)*r);
float glide=smoothstep(-.1,.5,sin(time*.42+trait.x*2.3)),beat=sin(time*(trait.z>.5?11.:7.5)+trait.x*9.)*mix(.75,.10,glide);
float side=abs(position.x);vec3 p=position*(trait.z>.5?1.05:1.6);p.y+=side*beat*(1.+side*.7)*(trait.z>.5?1.05:1.6);
vec3 forward=normalize(vec3(-sin(a),0.,cos(a)))*trait.w,right=vec3(forward.z,0.,-forward.x),up=normalize(vec3(0.,1.,0.)-vec3(cos(a),0.,sin(a))*.42);
vec4 seen=viewMatrix*vec4(centre+right*p.x+up*p.y+forward*p.z,1.);vShade=shade;vForest=trait.z;vFar=length(seen.xyz);gl_Position=projectionMatrix*seen;}`,
      fragmentShader:`uniform vec3 light;uniform float present;varying float vShade;varying float vForest;varying float vFar;void main(){if(present<.02||vFar>330.*present)discard;vec3 gull=vec3(.50,.53,.56)*vShade,dark=vec3(.055,.05,.045);gl_FragColor=vec4(mix(gull,dark,vForest)*light,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
    const count=this.flocks.length*PER_FLOCK,rand=randomSource(seed^0x7b1d),orbit=new Float32Array(count*4),trait=new Float32Array(count*4);
    this.flocks.forEach((flock,f)=>{for(let b=0;b<PER_FLOCK;b++){const i=(f*PER_FLOCK+b)*4;orbit.set([flock.x+(rand()-.5)*14,flock.y+(rand()-.5)*6,flock.z+(rand()-.5)*14,flock.radius*(.55+rand()*.65)],i);const radius=orbit[i+3]!;trait.set([rand()*Math.PI*2,(flock.forest?7.5:6.2)/radius*(.85+rand()*.3),flock.forest?1:0,f%2?1:-1],i);}});
    geometry.setAttribute('orbit',new THREE.InstancedBufferAttribute(orbit,4));geometry.setAttribute('trait',new THREE.InstancedBufferAttribute(trait,4));
    this.mesh=new THREE.InstancedMesh(geometry,material,count);this.mesh.name='Ambient birds';this.mesh.frustumCulled=false;this.mesh.raycast=()=>{};scene.add(this.mesh);
  }
  /** Birds rest at night and shelter from a storm. */
  update(dt:number,daylight:number,storm:number,camera:THREE.Vector3):void{
    this.uniforms.time.value+=dt;const target=daylight>.35&&storm<.4?1:0;this.uniforms.present.value=THREE.MathUtils.damp(this.uniforms.present.value,target,.5,dt);this.uniforms.light.value.setScalar(.12+daylight*.95-storm*.3);
    this.mesh.visible=this.uniforms.present.value>.02&&this.flocks.some(flock=>Math.hypot(flock.x-camera.x,flock.z-camera.z)<380);
  }
  dispose():void{this.mesh.removeFromParent();this.mesh.geometry.dispose();(this.mesh.material as THREE.Material).dispose();this.mesh.dispose();}
}
