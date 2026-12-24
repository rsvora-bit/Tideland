/**
 * Moves the loading picture on its own thread, so clouds, water and leaves keep going while the main thread builds the island.
 * It reads the approved key art and a small mask rendered from the same scene (R leaves, G water, B nearness, black sky).
 */
const VERTEX = '#version 300 es\nout vec2 uv;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
const FRAGMENT = `#version 300 es
precision highp float;in vec2 uv;out vec4 color;uniform sampler2D art,mask;uniform vec2 cover;uniform float time,since,horizon;
vec3 look(vec2 p){return texture(art,vec2(p.x,1.-p.y)).rgb;}vec3 data(vec2 p){return texture(mask,vec2(p.x,1.-p.y)).rgb;}
vec3 around(vec2 p,float level){return textureLod(mask,vec2(p.x,1.-p.y),level).rgb;}
float sky(vec3 d){return 1.-smoothstep(.04,.13,max(d.b,d.g));}
float hash(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*37.);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float cloud(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=noise(p)*a;p=p*2.03+vec2(7.1,3.7);a*=.5;}return v;}
// Height of the sea on its own plane: a long swell, wind waves across it and small chop.
float sea3(vec2 q,float wind){return sin(q.y*1.5+time*1.05+noise(q*.35)*4.)*.42+(noise(q*vec2(1.3,2.6)+vec2(time*.32,time*.62))-.5)*(.95+wind*.5)+(noise(q*vec2(3.4,7.)+vec2(-time*.55,time*1.25))-.5)*.5+(noise(q*vec2(8.,17.)+vec2(time*.9,time*2.1))-.5)*.22;}
void main(){
  vec2 p=(uv-.5)*cover*.968+.5+vec2(sin(time*.05)*.0095,sin(time*.037)*.006);
  // Near things glide a little more than far ones.
  float near=data(p).b;p+=vec2(sin(time*.05),sin(time*.037)*.5)*(near-.35)*.0035;p=clamp(p,.001,.999);
  // Weather and hour. Both begin as the still picture and change over minutes.
  float shower=smoothstep(.52,.86,sin(time*.026-1.35)),day=fract(time/420.),gold=smoothstep(.10,.27,day)*(1.-smoothstep(.36,.47,day)),night=smoothstep(.36,.52,day)*(1.-smoothstep(.70,.84,day)),dawn=smoothstep(.72,.84,day)*(1.-smoothstep(.90,.995,day)),wind=.55+.45*sin(time*.031)+shower*.7;
  vec3 d=data(p),soft=around(p,3.5);
  // Leaves and grass bend as one continuous picture. The bend fades towards the edge of each material, so nothing is cut out along an outline.
  float front=noise(vec2(p.x*2.6-time*.38,p.y*1.4)),gust=(.35+1.15*smoothstep(.3,.75,front))*(.6+wind*.55);
  vec2 bend=vec2(sin(time*1.25+p.x*13.+p.y*7.)+.45*sin(time*2.7+p.x*41.-p.y*23.)+.9*smoothstep(.45,.8,front),.35*sin(time*1.6+p.x*29.))*.0023*(.35+near)*gust*soft.r;
  float water=smoothstep(.62,.98,around(p,2.5).g),glint=0.,slope=0.;
  if(water>0.){
    float away=1./(max(0.,horizon-p.y)+.012);vec2 q=vec2((p.x-.36)*away*1.75,away*.62);float fine=1.-smoothstep(9.,42.,away),e=.05+away*.006,h=sea3(q,wind);vec2 n=vec2(sea3(q+vec2(e,0.),wind)-h,sea3(q+vec2(0.,e),wind)-h)/e;
    slope=n.y*mix(.25,1.,fine);bend+=vec2(n.x*.0020,n.y*.0030)*mix(.28,1.,fine)*water*(1.+shower*.3);glint=smoothstep(.62,1.25,h+n.x*.12)*mix(.35,1.,fine);
  }
  vec3 c=look(clamp(p+bend,.001,.999));
  if(water>0.){vec3 air=look(vec2(p.x,min(.98,horizon+(horizon-p.y)*.7+.04)));c+=c*clamp(slope*.055,-.26,.34)*water;c=mix(c,air*1.06,clamp(glint*.34,0.,.4)*water);
    // Rings of rain on the near water.
    if(shower>.01){vec2 r=vec2(p.x*150.,p.y*260.),cell=floor(r),f=fract(r)-.5;float at=fract(time*1.3+hash(cell)*7.),ring=smoothstep(.09,.0,abs(length(f)-at*.45))*(1.-at)*step(.55,hash(cell+floor(time*1.3+hash(cell)*7.)));c+=ring*.10*shower*water*smoothstep(.2,.75,d.b);}}
  // The painted clouds drift in two overlapping phases, held still next to land and leaves; higher ones pass in front of them.
  float open=sky(d),edge=max(max(around(p,5.).b,around(p,5.).g),around(p,5.).r),drift=open*(1.-smoothstep(.02,.2,edge));
  if(drift>0.){vec3 sum=vec3(0.);for(int i=0;i<2;i++){float f=fract(time*.011+float(i)*.5);vec2 q=clamp(p+vec2(-.115,.004)*(f-.5)*drift,.001,.999);vec3 m=around(q,4.6);sum+=mix(c,look(q),1.-smoothstep(.004,.03,max(max(m.r,m.g),m.b)))*(1.-abs(f*2.-1.));}c=mix(c,sum,drift);}
  float ramp=smoothstep(0.,2.5,since);
  if(open>.01){
    float up=max(0.,p.y-horizon),reach=1./(up*1.35+.20);vec2 q=vec2((p.x-.5)*reach*1.15-time*.021,reach*1.35);float body=cloud(q*1.25+vec2(0.,time*.004)),cover2=mix(.56,.30,shower)-.05*sin(time*.019),mass=smoothstep(cover2,cover2+.26,body)*smoothstep(.02,.16,up),lit=clamp((body-cloud(q*1.25+vec2(-.16,-.10)+vec2(0.,time*.004)))*3.2+.55,0.,1.);
    vec3 shine=mix(vec3(.62,.63,.68),vec3(1.,.93,.84),lit)*mix(1.,.66,shower);c=mix(c,shine*mix(.86,1.,lit),mass*mix(.42,.78,shower)*open*ramp);
  }
  // Cloud shadows cross the land and the water.
  float shade=smoothstep(.42,.72,noise(vec2(p.x*2.2-time*.06,p.y*3.1+near*1.5)));c*=1.-ramp*.24*shade*(1.-open)*(1.-night*.7);
  float grey=dot(c,vec3(.3,.55,.15));
  c=mix(c,mix(vec3(grey),c,.55)*vec3(.72,.77,.84),shower*.85);c=mix(c,vec3(.55,.60,.66)*mix(1.,.4,night),shower*.32*(1.-near)*(1.-open*.5));
  c=mix(c,c*vec3(1.16,.92,.70)+vec3(.05,.012,0.)*open,gold*.8*(1.-shower*.6));c=mix(c,c*vec3(1.08,.92,.96)+vec3(.02,.0,.02)*open,dawn*.7);
  c=mix(c,(mix(vec3(grey),c,.5)*vec3(.26,.36,.58)+vec3(.006,.012,.028)),night*.9);
  if(night>.02&&open>.5){vec2 s=p*vec2(210.,118.),cell=floor(s);float r=hash(cell+3.1),up=p.y-horizon;vec2 o=fract(s)-.5-(vec2(hash(cell+9.),hash(cell+17.))-.5)*.6;c+=vec3(.75,.85,1.)*step(.965,r)*smoothstep(.16,.0,length(o))*(.55+.45*sin(time*(1.+r*3.)+r*90.))*night*smoothstep(.10,.34,up)*(1.-shower)*open*.8;}
  if(shower>.01){float rain=0.;for(int i=0;i<2;i++){float k=1.+float(i)*.8;vec2 r=vec2(uv.x*62.*k+uv.y*7.*k,uv.y*3.1*k+time*(3.4+float(i)));vec2 cell=floor(r);rain+=smoothstep(.055,.0,abs(fract(r.x)-.5-(hash(cell)-.5)*.6))*smoothstep(.0,.5,fract(r.y))*(1.-smoothstep(.5,1.,fract(r.y)))*step(.45,hash(cell+5.));}c+=rain*vec3(.55,.62,.68)*.16*shower*mix(1.,.5,night);}
  color=vec4(mix(look(p),c,ramp),1.);
}`;
type Message = { canvas: OffscreenCanvas; art: string; mask: string; /** Seconds the picture has already been alive. */ age: number; horizon: number } | { size: [number, number] } | { calm: boolean };
let gl: WebGL2RenderingContext | null = null, size: [number, number] = [1, 1], calm = false;
const image = async (url: string) => { const reply = await fetch(url); if (!reply.ok) throw new Error(`${url}: ${reply.status}`); return createImageBitmap(await reply.blob()); };
async function start(canvas: OffscreenCanvas, artUrl: string, maskUrl: string, age: number, horizon: number): Promise<void> {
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
  const at = (name: string) => context.getUniformLocation(program, name), cover = at('cover'), clock = at('time'), since = at('since'), aspect = art.width / art.height, begun = performance.now(); let shown = false, drawn = -1e9, count = 0, counted = begun, slow = 0, quick = 0, detail = 1, last = begun, fence: WebGLSync | null = null, sent = 0, rest = 0, late = 0; art.close(); mask.close(); context.uniform1f(at('horizon'), horizon);
  const frame = (now: number): void => {
    // About 60 pictures a second whatever the display does, half of that once the menu has been left alone: water needs no more and the graphics card stays cool.
    const next = requestAnimationFrame(frame);
    // The game loads through the same graphics process. Never queue a picture behind an unfinished one, and after a slow one leave
    // the graphics alone for three times as long. A browser that draws in software gives up after three: the still picture stays.
    if (fence) {
      const status = context.clientWaitSync(fence, 0, 0); if (status === context.TIMEOUT_EXPIRED) return;
      context.deleteSync(fence); fence = null; const cost = performance.now() - sent; rest = cost > 60 ? performance.now() + cost * 3 : 0;
      late = cost > 400 ? late + 1 : 0; if (late >= 3) { cancelAnimationFrame(next); postMessage('still'); return; }
    }
    if (performance.now() < rest) return;
    const gap = now - last; last = now; if (now - drawn < (calm || detail < .7 ? 30 : 13)) return; drawn = now;
    // A graphics chip that cannot keep up gets a coarser picture instead of a stuttering one, and the fine one back when it can.
    if (now - begun > 2500) { if (gap > 30) { slow++; quick = 0; } else if (gap < 19) { quick++; if (quick > 40) slow = 0; } if (slow > 24 && detail > .5) { detail = Math.max(.5, detail - .2); slow = 0; } }
    const w = Math.round(size[0] * detail), h = Math.round(size[1] * detail); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; context.viewport(0, 0, w, h); }
    const a = w / h, s = (now - begun) / 1000; context.uniform2f(cover, Math.min(1, a / aspect), Math.min(1, aspect / a)); context.uniform1f(clock, age + s); context.uniform1f(since, s); context.drawArrays(context.TRIANGLES, 0, 3); fence = context.fenceSync(context.SYNC_GPU_COMMANDS_COMPLETE, 0); context.flush(); sent = performance.now();
    if (!shown) { shown = true; postMessage('shown'); } count++; if (now - counted >= 1000) { postMessage({ rate: Math.round(count * 1000 / (now - counted)), detail }); count = 0; counted = now; }
  };
  frame(begun);
}
self.onmessage = (event: MessageEvent<Message>): void => {
  const message = event.data; if ('size' in message) { size = message.size; return; } if ('calm' in message) { calm = message.calm; return; }
  start(message.canvas, message.art, message.mask, message.age, message.horizon).catch((error: unknown) => { console.warn('The loading picture stays still.', error); });
};
