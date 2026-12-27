/**
 * Repairs in old asphalt, shared by the painted roads (landscapeGround.ts) and the decks of bridges (deckMaterial.ts) so that a road runs
 * over a bridge without a seam. Every repair lies in a cell of its own, turned and shaped by chance, with an edge of tar; no squares of a grid show.
 * Returns the repair, its edge and its shade. `hash` is the hash of the shader that uses it; `ragged` is noise from 0 to 1.
 */
export const asphaltPatchGLSL=(name:string,hash:string):string=>`vec3 ${name}(vec2 g,float ragged,float px){vec2 i=floor(g/5.2);if(${hash}(i+91.)<.60)return vec3(0.);
vec2 c=(i+.5)*5.2+(vec2(${hash}(i+3.),${hash}(i+7.))-.5)*1.1,d=g-c;float a=${hash}(i+11.)*6.2832,s=sin(a),k=cos(a);d=vec2(k*d.x-s*d.y,s*d.x+k*d.y)/(vec2(.75,.5)+vec2(.75,.55)*${hash}(i+13.));
d*=d;float r=pow(dot(d,d),.25)-1.+(ragged-.5)*.22;return vec3(1.-smoothstep(-px,px,r),1.-smoothstep(.01,.045+px,abs(r)),${hash}(i+17.));}`;
