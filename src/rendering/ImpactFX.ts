import * as THREE from 'three';
import type {Vec3} from '../core/types';
import {StoneChips} from './StoneChips';

type Particle={life:number;max:number;x:number;y:number;z:number;vx:number;vy:number;vz:number;gravity:number;drag:number;size:number;color:THREE.Color};

/** Small pooled bursts for gathering and building feedback. */
export class ImpactFX {
  readonly points:THREE.Points;
  private readonly maxParticles=160;
  private readonly particles:Particle[]=[];
  private readonly positions=new Float32Array(this.maxParticles*3);
  private readonly colors=new Float32Array(this.maxParticles*3);
  private readonly sizes=new Float32Array(this.maxParticles);
  private next=0;
  private seed=1;
  private readonly positionAttribute:THREE.BufferAttribute;
  private readonly colorAttribute:THREE.BufferAttribute;
  private readonly sizeAttribute:THREE.BufferAttribute;

  readonly chips:StoneChips;
  constructor(scene:THREE.Scene,groundAt:(x:number,z:number,top:number)=>number=(_x,_z,top)=>top-1){
    this.chips=new StoneChips(scene,groundAt);
    const geometry=new THREE.BufferGeometry();
    this.positionAttribute=new THREE.BufferAttribute(this.positions,3);this.colorAttribute=new THREE.BufferAttribute(this.colors,3);this.sizeAttribute=new THREE.BufferAttribute(this.sizes,1);
    geometry.setAttribute('position',this.positionAttribute);geometry.setAttribute('color',this.colorAttribute);geometry.setAttribute('particleSize',this.sizeAttribute);
    const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,vertexColors:true,uniforms:{pixelRatio:{value:Math.min(devicePixelRatio||1,2)}},vertexShader:`attribute float particleSize;varying vec3 vColor;uniform float pixelRatio;void main(){vColor=color;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_PointSize=particleSize*pixelRatio*(150.0/max(1.0,-mvPosition.z));gl_Position=projectionMatrix*mvPosition;}`,fragmentShader:`varying vec3 vColor;void main(){float d=length(gl_PointCoord-vec2(.5));float a=1.0-smoothstep(.12,.5,d);if(a<=.01)discard;gl_FragColor=vec4(vColor,a*.82);}`});
    this.points=new THREE.Points(geometry,material);this.points.name='Gathering impact particles';this.points.frustumCulled=false;scene.add(this.points);
    for(let i=0;i<this.maxParticles;i++){this.particles.push({life:0,max:0,x:0,y:-1000,z:0,vx:0,vy:0,vz:0,gravity:4.8,drag:2.6,size:0,color:new THREE.Color()});this.positions[i*3+1]=-1000;this.sizes[i]=0;}
    this.positionAttribute.needsUpdate=true;this.sizeAttribute.needsUpdate=true;
  }

  private random(){this.seed=(this.seed*1664525+1013904223)>>>0;return this.seed/4294967296;}

  burst(position:Vec3,kind:'wood'|'stone'|'metal'|'fiber'|'berries'|'build'|'dust'='stone',strength=1){
    const palettes:Record<string,number[]>={wood:[0xc7955d,0x9c6234,0xe0b77a],stone:[0xd7d3c4,0xa9a69d,0xede8dc],metal:[0xd6b171,0x8f877c,0xf1d08a],fiber:[0x9caf63,0x6e8748,0xc2ca7d],berries:[0xb85155,0x7f2937,0xd77673],build:[0xd4b276,0xa17d4c],dust:[0x9b8b72,0xb6a588,0x756b5a]};
    const force=Math.max(.7,Math.min(1.85,strength)),base=kind==='build'?18:kind==='wood'?25:kind==='metal'?23:kind==='stone'?21:kind==='berries'?16:kind==='dust'?30:14,amount=Math.round(base*force),colors=palettes[kind]??palettes.stone!;
    for(let i=0;i<amount;i++){
      const index=this.next++%this.maxParticles,p=this.particles[index],angle=this.random()*Math.PI*2,rad=.38+this.random()*.82,color=new THREE.Color(colors[Math.floor(this.random()*colors.length)]!);
      const dust=kind==='dust',lift=kind==='wood'?1.35:kind==='metal'?1.15:kind==='stone'?.95:1.05;
      p.life=p.max=dust ? .56+this.random()*.38 : .28+this.random()*(kind==='wood'?.42:.30);p.x=position.x+(this.random()-.5)*.20;p.y=position.y+.18+this.random()*.28;p.z=position.z+(this.random()-.5)*.20;
      p.vx=Math.cos(angle)*rad*(dust ? .68 : 1.5)*force;p.vz=Math.sin(angle)*rad*(dust ? .68 : 1.5)*force;p.vy=dust ? (.12+this.random()*.34)*force : (.55+this.random()*1.85)*force*lift;p.gravity=dust ? 1.15 : 4.8;p.drag=dust ? 3.5 : 2.6;p.size=(dust ? .12+this.random()*.09 : kind==='wood'?.065+this.random()*.055:kind==='metal'?.05+this.random()*.045:.045+this.random()*.04)*(1+(force-1)*.4);p.color.copy(color).offsetHSL((this.random()-.5)*.035,(this.random()-.5)*.07,(this.random()-.5)*.08);
      this.write(index,p);
    }
    this.positionAttribute.needsUpdate=true;this.colorAttribute.needsUpdate=true;this.sizeAttribute.needsUpdate=true;
  }

  /** Where a bullet struck: sparks of steel, splinters of wood or dust of stone and soil fly off the face. */
  spray(at:Vec3,normal:Vec3,kind:'metal'|'wood'|'stone'|'dust',strength=1){
    const colors=kind==='metal'?[0xffd27a,0xffa53c,0xfff0c0]:kind==='wood'?[0xc7955d,0x9c6234,0xe0b77a]:kind==='stone'?[0xb9b4a6,0x8f8b82,0xd6d1c4]:[0x8c7c62,0x6f614c,0xa8977a],amount=Math.round((kind==='metal'?11:9)*strength),pace=kind==='metal'?4.6:kind==='wood'?2.6:1.7;
    for(let i=0;i<amount;i++){
      const index=this.next++%this.maxParticles,p=this.particles[index]!,cloud=kind!=='metal'&&i%3===0,out=(cloud?.5:.55+this.random()*.9)*pace,side=(cloud?.35:.75)*pace,s=()=>(this.random()-.5)*side;
      p.life=p.max=cloud?.5+this.random()*.3:.16+this.random()*(kind==='metal'?.22:.3);p.x=at.x+normal.x*.03;p.y=at.y+normal.y*.03;p.z=at.z+normal.z*.03;p.vx=normal.x*out+s();p.vy=normal.y*out+s()+(cloud?.25:.5);p.vz=normal.z*out+s();
      p.gravity=cloud?.4:6.5;p.drag=cloud?4:1.8;p.size=cloud?.13+this.random()*.09:kind==='metal'?.022+this.random()*.018:.028+this.random()*.03;p.color.set(colors[Math.floor(this.random()*colors.length)]!);if(kind==='metal')p.color.multiplyScalar(2.2);this.write(index,p);
    }
    this.positionAttribute.needsUpdate=true;this.colorAttribute.needsUpdate=true;this.sizeAttribute.needsUpdate=true;
  }

  update(dt:number){
    this.chips.update(dt);
    let dirty=false;
    for(let i=0;i<this.particles.length;i++){
      const p=this.particles[i]!;if(p.life<=0)continue;p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vy-=p.gravity*dt;p.vx*=Math.max(0,1-dt*p.drag);p.vz*=Math.max(0,1-dt*p.drag);this.write(i,p);dirty=true;
    }
    if(dirty){this.positionAttribute.needsUpdate=true;this.colorAttribute.needsUpdate=true;this.sizeAttribute.needsUpdate=true;}
  }

  private write(index:number,p:Particle){
    const i=index*3,alive=p.life>0;this.positions[i]=alive?p.x:0;this.positions[i+1]=alive?p.y:-1000;this.positions[i+2]=alive?p.z:0;this.colors[i]=p.color.r;this.colors[i+1]=p.color.g;this.colors[i+2]=p.color.b;this.sizes[index]=alive?p.size*(.55+.45*Math.min(1,p.life/.14)):0;
  }

  dispose(){this.chips.dispose();this.points.geometry.dispose();(this.points.material as THREE.Material).dispose();this.points.removeFromParent();}
}
