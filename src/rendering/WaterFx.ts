import * as THREE from 'three';

const DROPS=90,BUBBLES=60,MOTES=140,TOTAL=DROPS+BUBBLES+MOTES,RINGS=10,BOX=7;
/** What the swimmer sees in the water: splash drops, rings on the surface, bubbles, and fine specks that show movement under water. One draw for all points. */
export class WaterFx {
  private readonly position=new Float32Array(TOTAL*3);private readonly velocity=new Float32Array(TOTAL*3);private readonly life=new Float32Array(TOTAL);private readonly look=new Float32Array(TOTAL*2);
  private readonly points:THREE.Points<THREE.BufferGeometry,THREE.ShaderMaterial>;private readonly rings:{mesh:THREE.Mesh<THREE.RingGeometry,THREE.MeshBasicMaterial>;age:number;life:number;size:number;x:number;z:number}[]=[];
  private readonly ringGeometry=new THREE.RingGeometry(.86,1,48,2).rotateX(-Math.PI/2);private nextDrop=0;private nextBubble=0;private nextRing=0;private breath=0;private seed=7;
  constructor(private scene:THREE.Scene){
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(this.position,3).setUsage(THREE.DynamicDrawUsage));g.setAttribute('look',new THREE.BufferAttribute(this.look,2).setUsage(THREE.DynamicDrawUsage));
    const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{scale:{value:700},tint:{value:new THREE.Color()}},vertexShader:'attribute vec2 look;uniform float scale;varying float a;void main(){vec4 v=modelViewMatrix*vec4(position,1.);a=look.y*smoothstep(.12,.45,-v.z);gl_PointSize=clamp(look.x*scale/max(.05,-v.z),0.,48.);gl_Position=projectionMatrix*v;}',fragmentShader:'uniform vec3 tint;varying float a;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.||a<.004)discard;float rim=smoothstep(.25,.95,r);gl_FragColor=vec4(tint*(.72+.5*rim),a*(.45+.55*rim)*(1.-smoothstep(.86,1.,r)));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'});
    this.points=new THREE.Points(g,m);this.points.name='water-fx';this.points.frustumCulled=false;this.points.visible=false;this.points.renderOrder=4;scene.add(this.points);
    // A ripple fades to both sides: clear, bright, clear.
    const n=this.ringGeometry.attributes.position!.count,colors=new Float32Array(n*4).fill(1);for(let i=0;i<n;i++)colors[i*4+3]=Math.floor(i/49)===1?1:0;this.ringGeometry.setAttribute('color',new THREE.BufferAttribute(colors,4));
    for(let i=0;i<RINGS;i++){const mesh=new THREE.Mesh(this.ringGeometry,new THREE.MeshBasicMaterial({color:0xdcebe8,transparent:true,opacity:0,vertexColors:true,depthWrite:false,side:THREE.DoubleSide,fog:true}));mesh.name='water-ring';mesh.visible=false;mesh.renderOrder=3;scene.add(mesh);this.rings.push({mesh,age:1,life:1,size:1,x:0,z:0});}
  }
  private random(){this.seed=this.seed*16807%2147483647;return this.seed/2147483647;}
  splash(at:THREE.Vector3Like,strength:number):void{
    const n=Math.round(8+strength*34);for(let k=0;k<n;k++){const i=this.nextDrop;this.nextDrop=(this.nextDrop+1)%DROPS;const a=this.random()*Math.PI*2,out=(.35+this.random()*1.15)*(.6+strength),r=.18+this.random()*.28;this.put(i,at.x+Math.cos(a)*r,at.y+.03,at.z+Math.sin(a)*r,Math.cos(a)*out,(1.1+this.random()*2.4)*(.45+strength*.75),Math.sin(a)*out,1.1,.010+this.random()*.016,.72);}
    this.ring(at,.7+strength*1.6,1.5+strength*.6);this.ring(at,.35+strength*.9,1.1);
  }
  ring(at:THREE.Vector3Like,size:number,life=1.4):void{const r=this.rings[this.nextRing]!;this.nextRing=(this.nextRing+1)%RINGS;r.age=0;r.life=life;r.size=size;r.x=at.x;r.z=at.z;r.mesh.visible=true;}
  bubbles(at:THREE.Vector3Like,count:number):void{for(let k=0;k<count;k++){const i=DROPS+this.nextBubble;this.nextBubble=(this.nextBubble+1)%BUBBLES;const a=this.random()*Math.PI*2,r=this.random()*.16;this.put(i,at.x+Math.cos(a)*r,at.y+(this.random()-.5)*.14,at.z+Math.sin(a)*r,Math.cos(a)*.12,.75+this.random()*.7,Math.sin(a)*.12,2.6,.007+this.random()*.015,.5);}}
  private put(i:number,x:number,y:number,z:number,vx:number,vy:number,vz:number,life:number,size:number,alpha:number){this.position.set([x,y,z],i*3);this.velocity.set([vx,vy,vz],i*3);this.life[i]=life;this.look[i*2]=size;this.look[i*2+1]=alpha;}
  update(dt:number,camera:THREE.PerspectiveCamera,under:number,daylight:number,height:number,seaAt:(x:number,z:number)=>number):void{
    let alive=0;const p=this.position,v=this.velocity,c=camera.position,wet=under>.3;
    for(let i=0;i<DROPS+BUBBLES;i++){if(this.life[i]!<=0)continue;this.life[i]!-=dt;const o=i*3,drop=i<DROPS;
      if(drop)v[o+1]!-=9.8*dt;else{p[o]!+=Math.sin(this.life[i]!*9+i)*.12*dt;}
      p[o]!+=v[o]!*dt;p[o+1]!+=v[o+1]!*dt;p[o+2]!+=v[o+2]!*dt;const sea=seaAt(p[o]!,p[o+2]!);if(this.life[i]!<=0||(drop?v[o+1]!<0&&p[o+1]!<sea:p[o+1]!>sea-.02)){this.life[i]=0;this.look[i*2+1]=0;}else alive++;}
    for(let k=0;k<MOTES;k++){const i=DROPS+BUBBLES+k,o=i*3;if(!wet){this.look[i*2+1]=0;continue;}
      if(this.life[i]===0){this.life[i]=1;this.look[i*2]=.004+this.random()*.006;p[o]=this.random()*BOX*2;p[o+1]=this.random()*BOX*2;p[o+2]=this.random()*BOX*2;}
      // The specks belong to the water; the box around the eyes only repeats them.
      p[o+1]!-=.035*dt;p[o]!+=.05*dt;const near=[c.x,c.y,c.z] as const;let far=0;for(let a=0;a<3;a++){let d=p[o+a]!-near[a]!;d-=Math.round(d/(BOX*2))*BOX*2;p[o+a]=near[a]!+d;far=Math.max(far,Math.abs(d)/BOX);}
      this.look[i*2+1]=p[o+1]!<seaAt(p[o]!,p[o+2]!)-.05?.34*under*(1-far*far):0;alive++;}
    if(wet){this.breath-=dt;if(this.breath<=0){this.breath=2.6+this.random()*1.4;const d=camera.getWorldDirection(new THREE.Vector3());this.bubbles({x:c.x+d.x*.42,y:c.y-.2+d.y*.3,z:c.z+d.z*.42},7);}}
    for(const r of this.rings){if(!r.mesh.visible)continue;r.age+=dt;const t=r.age/r.life;if(t>=1){r.mesh.visible=false;continue;}const s=.12+r.size*(1-(1-t)*(1-t));r.mesh.scale.set(s,1,s);r.mesh.position.set(r.x,seaAt(r.x,r.z)+.02,r.z);r.mesh.material.opacity=.3*(1-t)*(1-t)*(.2+.8*daylight);}
    this.points.visible=alive>0;if(!alive)return;const m=this.points.material.uniforms;m.scale!.value=height/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2)));(m.tint!.value as THREE.Color).setRGB(.62,.80,.82).multiplyScalar(.12+.88*daylight);
    this.points.geometry.attributes.position!.needsUpdate=true;this.points.geometry.attributes.look!.needsUpdate=true;
  }
  get stats(){let drops=0,bubbles=0;for(let i=0;i<DROPS+BUBBLES;i++)if(this.life[i]!>0){if(i<DROPS)drops++;else bubbles++;}return{drops,bubbles,rings:this.rings.filter(r=>r.mesh.visible).length,visible:this.points.visible};}
  /** Shows the points and one ring, both still clear, so the loading prepares their shaders. `reset` hides them. */
  warm():void{this.points.visible=true;const ring=this.rings[0]!.mesh;ring.visible=true;ring.frustumCulled=false;}
  reset():void{this.rings[0]!.mesh.frustumCulled=true;this.life.fill(0);this.look.fill(0);this.points.visible=false;for(const r of this.rings)r.mesh.visible=false;}
  dispose():void{this.scene.remove(this.points);this.points.geometry.dispose();this.points.material.dispose();for(const r of this.rings){this.scene.remove(r.mesh);r.mesh.material.dispose();}this.ringGeometry.dispose();}
}
