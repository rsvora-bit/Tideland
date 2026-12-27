import * as THREE from 'three';
import {seaUniforms} from './seaLight';

const CELL=5.2,SIDE=9,LAYERS=2;
/**
 * Sunlight falling through the waves: soft slanted sheets that stay at their place in the sea while the diver swims among them. They follow the
 * sun, fade with depth, night and storm, and are drawn only for an eye under water: one draw of 162 quads.
 */
export class SeaRays{
  readonly mesh:THREE.Mesh<THREE.BufferGeometry,THREE.ShaderMaterial>;
  constructor(sun:THREE.Vector3){
    const corner:number[]=[],cell:number[]=[],index:number[]=[];for(let k=0;k<LAYERS;k++)for(let i=0;i<SIDE;i++)for(let j=0;j<SIDE;j++){const at=corner.length/3;for(const [u,v] of [[-1,0],[1,0],[1,1],[-1,1]] as const){corner.push(u,v,k);cell.push(i-(SIDE-1)/2,j-(SIDE-1)/2);}index.push(at,at+1,at+2,at,at+2,at+3);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(corner,3));g.setAttribute('cell',new THREE.Float32BufferAttribute(cell,2));g.setIndex(index);
    this.mesh=new THREE.Mesh(g,new THREE.ShaderMaterial({name:'Sun through the waves',transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,uniforms:{sun:{value:sun},...seaUniforms},
      vertexShader:`attribute vec2 cell;uniform vec3 sun;uniform float seaTime,seaSun,seaView;varying vec2 vAt;varying float vA,vSeed;
float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
void main(){vec2 id=floor(cameraPosition.xz/${CELL})+cell+position.z*37.,own=floor(cameraPosition.xz/${CELL})+cell;float a=h(id),b=h(id+7.3),c=h(id+19.1);vec2 at=(own+vec2(a,b))*${CELL};
/* light bends towards straight down when it enters the water */vec3 fall=-normalize(vec3(sun.x*.75,max(.35,sun.y)*.95+.25,sun.z*.75));float run=11.+9.*c;vec3 top=vec3(at.x,-.25,at.y),p=top+fall*run*position.y;
vec3 look=normalize(cameraPosition-p),side=normalize(cross(fall,look));float wide=(.28+.75*b)*(1.+position.y*.7);p+=side*position.x*wide;
float beat=.5+.5*sin(seaTime*(.35+.5*a)+a*40.);float near=smoothstep(1.2,5.,distance(cameraPosition,p)),far=1.-smoothstep(13.,21.,length(at-cameraPosition.xz));
vA=seaView*seaSun*beat*beat*near*far*step(.38,c)*exp(-max(0.,-cameraPosition.y)*.045);vAt=vec2(position.x,position.y);vSeed=a*50.;gl_Position=vA>.004?projectionMatrix*viewMatrix*vec4(p,1.):vec4(2.,2.,2.,1.);}`,
      fragmentShader:`varying vec2 vAt;varying float vA,vSeed;uniform float seaTime;void main(){float edge=1.-vAt.x*vAt.x,strands=.62+.38*sin(vAt.x*5.+vSeed+seaTime*.4)*sin(vAt.x*11.-vSeed-seaTime*.27);gl_FragColor=vec4(vec3(.42,.80,.86)*edge*edge*strands*smoothstep(0.,.2,vAt.y)*pow(1.-vAt.y,1.4)*vA*.17,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}));this.mesh.name='Sun through the waves';this.mesh.frustumCulled=false;this.mesh.visible=false;this.mesh.renderOrder=5;
  }
  /** Inside a laboratory or below the ground there are none. */
  update(open:boolean):void{this.mesh.visible=open&&seaUniforms.seaView.value>.05&&seaUniforms.seaSun.value>.03;}
  dispose():void{this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose();}
}
