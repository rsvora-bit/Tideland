import * as THREE from 'three';

/** Direction of the wind over the island, the same as in `addInstanceWindResponse` of the plants. */
export const WIND_ALONG={x:.85,z:.527} as const;
/** How far smoke has been carried after `phase` of its way, in metres. Slow above the fire, then with the wind. The shader uses the same rule. */
export const smokeDrift=(phase:number,wind:number):number=>phase*phase*(.25+wind*2.1);

/** One soft cloud that always faces the eye. `puff`: part of its way, its own number, metres it still rises. */
export function smokeMaterial():THREE.ShaderMaterial{
  return new THREE.ShaderMaterial({name:'station smoke',transparent:true,depthWrite:false,uniforms:{light:{value:1},wind:{value:.3}},
    vertexShader:`attribute vec3 puff;uniform float wind;varying vec2 vAt;varying vec3 vPuff;
void main(){vAt=position.xy*2.;vPuff=puff;mat4 place=modelMatrix*instanceMatrix;vec3 middle=place[3].xyz;float t=puff.x;
middle+=vec3(${WIND_ALONG.x},0.,${WIND_ALONG.z})*t*t*(.25+wind*2.1);middle.y+=puff.z*t*(1.-.28*t*wind);
float size=length(place[1].xyz)*(1.7+t*1.7);vec4 seen=viewMatrix*vec4(middle,1.);seen.xy+=position.xy*size;gl_Position=projectionMatrix*seen;}`,
    fragmentShader:`uniform float light;varying vec2 vAt;varying vec3 vPuff;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
void main(){float turn=vPuff.y*6.28+vPuff.x*1.6;vec2 q=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*vAt;vec2 p=q*1.7+vPuff.y*19.+vec2(0.,vPuff.x*1.2);
float body=noise(p)*.62+noise(p*2.3+7.)*.38,edge=1.-smoothstep(.15,1.,length(vAt)+(body-.5)*.55);
float life=smoothstep(0.,.07,vPuff.x)*(1.-smoothstep(.45,1.,vPuff.x)),alpha=edge*(.45+body*.55)*life*.62;if(alpha<.004)discard;
vec3 lit=mix(vec3(.20,.205,.21),vec3(.52,.53,.54),clamp(body*.7+vAt.y*.18+vPuff.x*.25,0.,1.))*light;
// At night a fire lights its own smoke from below.
lit+=vec3(.55,.24,.07)*pow(1.-vPuff.x,3.)*step(1.,vPuff.z)*(1.-light)*.55;gl_FragColor=vec4(lit,alpha);}`});
}
