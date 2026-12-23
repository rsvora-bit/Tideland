/**
 * Moves the loading picture on its own thread, so clouds, water and leaves keep going while the main thread builds the island.
 * It reads the approved key art and a small mask rendered from the same scene (R leaves, G water, B nearness, black sky).
 */
const VERTEX = '#version 300 es\nout vec2 uv;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
const FRAGMENT = `#version 300 es
precision highp float;in vec2 uv;out vec4 color;uniform sampler2D art,mask;uniform vec2 cover;uniform float time;
vec3 look(vec2 p){return texture(art,vec2(p.x,1.-p.y)).rgb;}vec3 data(vec2 p){return texture(mask,vec2(p.x,1.-p.y)).rgb;}
vec3 around(vec2 p,float level){return textureLod(mask,vec2(p.x,1.-p.y),level).rgb;}
float sky(vec3 d){return 1.-smoothstep(.04,.13,max(d.b,d.g));}
float wave(vec2 p,float a,float f,float s){return sin(dot(p,vec2(cos(a),sin(a)))*f+time*s);}
float hash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec2 p=(uv-.5)*cover*.968+.5+vec2(sin(time*.05)*.0095,sin(time*.037)*.006);
  // Near things glide a little more than far ones.
  float near=data(p).b;p+=vec2(sin(time*.05),sin(time*.037)*.5)*(near-.35)*.0035;p=clamp(p,.001,.999);
  vec3 d=data(p),soft=around(p,3.5);
  // Everything that moves is one continuous bend of the picture. Its strength fades towards the edge of each material, so
  // nothing is cut out and no crumbs of leaf, rock or cloud appear along an outline.
  float gust=.45+.55*sin(time*.42+p.x*3.1);vec2 bend=vec2(sin(time*1.25+p.x*13.+p.y*7.)+.45*sin(time*2.7+p.x*41.-p.y*23.),.35*sin(time*1.6+p.x*29.))*.0021*(.35+near)*gust*soft.r;
  float sea=smoothstep(.62,.98,around(p,2.5).g),close=mix(.12,1.,smoothstep(.15,.95,d.b)),ripple=0.;vec2 w=vec2(p.x*1.7,p.y*(9.-6.*close));
  // Water: small ripples that grow towards the viewer, with a moving glint.
  if(sea>0.){ripple=wave(w,1.45,46.,1.3)+.7*wave(w,1.75,83.,-1.9)+.5*wave(w,1.2,131.,2.6);bend+=vec2(ripple*.0012,ripple*.0026)*close*sea;}
  vec3 c=look(p+bend);c+=c*max(0.,wave(w,1.5,190.,2.2)*wave(w,.9,71.,-1.1)*ripple-.55)*.2*close*sea;
  // Clouds: two overlapping phases of a slow drift, held still next to land and leaves.
  float open=sky(d),drift=open*(1.-smoothstep(.02,.2,max(max(around(p,5.).b,around(p,5.).g),around(p,5.).r)));
  if(drift>0.){vec3 sum=vec3(0.);for(int i=0;i<2;i++){float f=fract(time*.016+float(i)*.5);vec2 q=p+vec2(.045,-.003)*(f-.5)*drift;sum+=mix(c,look(q),sky(around(q,2.5)))*(1.-abs(f*2.-1.));}c=mix(c,sum,drift);}
  // Cloud shadows cross the land and the light slowly warms; both start from the still picture.
  float start=smoothstep(0.,3.,time),shade=smoothstep(.42,.72,noise(vec2(p.x*2.2-time*.045,p.y*3.1+near*1.5)));
  c*=1.-start*.24*shade*(1.-open);c*=mix(vec3(1.),vec3(1.07,1.01,.93),start*(.5-.5*cos(time*.08)));
  color=vec4(c,1.);
}`;
type Message = { canvas: OffscreenCanvas; art: string; mask: string } | { size: [number, number] };
let gl: WebGL2RenderingContext | null = null, size: [number, number] = [1, 1];
const image = async (url: string) => { const reply = await fetch(url); if (!reply.ok) throw new Error(`${url}: ${reply.status}`); return createImageBitmap(await reply.blob()); };
async function start(canvas: OffscreenCanvas, artUrl: string, maskUrl: string): Promise<void> {
  const [art, mask] = await Promise.all([image(artUrl), image(maskUrl)]);
  gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false }); if (!gl) throw new Error('No WebGL 2 in the worker');
  const context = gl, program = context.createProgram()!;
  for (const [type, source] of [[context.VERTEX_SHADER, VERTEX], [context.FRAGMENT_SHADER, FRAGMENT]] as const) { const shader = context.createShader(type)!; context.shaderSource(shader, source); context.compileShader(shader); context.attachShader(program, shader); }
  context.linkProgram(program); if (!context.getProgramParameter(program, context.LINK_STATUS)) throw new Error(`Loading picture shader: ${context.getProgramInfoLog(program) ?? ''}`);
  context.useProgram(program);
  for (const [unit, source, name] of [[0, art, 'art'], [1, mask, 'mask']] as const) {
    context.activeTexture(context.TEXTURE0 + unit); context.bindTexture(context.TEXTURE_2D, context.createTexture()); context.texImage2D(context.TEXTURE_2D, 0, context.RGBA, context.RGBA, context.UNSIGNED_BYTE, source);
    context.texParameteri(context.TEXTURE_2D, context.TEXTURE_WRAP_S, context.CLAMP_TO_EDGE); context.texParameteri(context.TEXTURE_2D, context.TEXTURE_WRAP_T, context.CLAMP_TO_EDGE); context.texParameteri(context.TEXTURE_2D, context.TEXTURE_MIN_FILTER, context.LINEAR_MIPMAP_LINEAR); context.generateMipmap(context.TEXTURE_2D); context.uniform1i(context.getUniformLocation(program, name), unit);
  }
  const cover = context.getUniformLocation(program, 'cover'), clock = context.getUniformLocation(program, 'time'), aspect = art.width / art.height, begun = performance.now(); let shown = false, drawn = -1e9; art.close(); mask.close();
  const frame = (now: number): void => {
    // Displays up to 200 Hz get every refresh, faster ones every second or third: even steps, and the graphics card stays free for the island.
    requestAnimationFrame(frame); if (now - drawn < 4.9) return; drawn = now; const [w, h] = size; if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; context.viewport(0, 0, w, h); }
    const a = w / h; context.uniform2f(cover, Math.min(1, a / aspect), Math.min(1, aspect / a)); context.uniform1f(clock, (now - begun) / 1000); context.drawArrays(context.TRIANGLES, 0, 3);
    if (!shown) { shown = true; postMessage('shown'); }
  };
  frame(begun);
}
self.onmessage = (event: MessageEvent<Message>): void => {
  const message = event.data; if ('size' in message) { size = message.size; return; }
  start(message.canvas, message.art, message.mask).catch((error: unknown) => { console.warn('The loading picture stays still.', error); });
};
