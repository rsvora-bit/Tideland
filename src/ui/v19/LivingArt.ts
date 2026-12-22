/**
 * Moves the menu picture: clouds drift, water ripples, leaves and grass sway and the view glides slowly.
 * It reads the approved key art and a small mask rendered from the same scene (R leaves, G water, B nearness, black sky).
 * One full-screen triangle at up to 30 frames per second, only while the menu is on screen. Without WebGL 2, with motion
 * switched off or before the files arrive, the still picture underneath stays visible.
 */
const VERTEX = '#version 300 es\nout vec2 uv;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
const FRAGMENT = `#version 300 es
precision highp float;in vec2 uv;out vec4 color;uniform sampler2D art,mask;uniform vec2 cover;uniform float time;
vec3 look(vec2 p){return texture(art,vec2(p.x,1.-p.y)).rgb;}vec3 data(vec2 p){return texture(mask,vec2(p.x,1.-p.y)).rgb;}
float sky(vec3 d){return 1.-smoothstep(.04,.13,max(d.b,d.g));}
float wave(vec2 p,float a,float f,float s){return sin(dot(p,vec2(cos(a),sin(a)))*f+time*s);}
void main(){
  vec2 p=(uv-.5)*cover*.968+.5+vec2(sin(time*.05)*.0095,sin(time*.037+1.)*.006);
  // Near things glide a little more than far ones.
  float near=data(p).b;p+=vec2(sin(time*.05),sin(time*.037+1.)*.5)*(near-.35)*.0035;p=clamp(p,.001,.999);
  vec3 d=data(p),c=look(p);
  // Clouds: two overlapping phases of a slow drift, never taking colour from anything that is not sky.
  float open=sky(d);if(open>0.){vec3 sum=vec3(0.);for(int i=0;i<2;i++){float f=fract(time*.011+float(i)*.5);vec2 q=p+vec2(.03,-.002)*(f-.5);sum+=mix(c,look(q),sky(data(q)))*(1.-abs(f*2.-1.));}c=mix(c,sum,open);}
  // Water: small ripples that grow towards the viewer, with a moving glint.
  if(d.g>.35){float close=mix(.12,1.,smoothstep(.15,.95,d.b));vec2 w=vec2(p.x*1.7,p.y*(9.-6.*close));float r=wave(w,1.45,46.,1.3)+.7*wave(w,1.75,83.,-1.9)+.5*wave(w,1.2,131.,2.6);vec2 q=p+vec2(r*.0009,r*.0019)*close;if(data(q).g>.35)c=mix(c,look(q),d.g);c+=c*max(0.,wave(w,1.5,190.,2.2)*wave(w,.9,71.,-1.1)*r-.55)*.16*close;}
  // Leaves and grass: gusts travel across the picture; a leaf that moves uncovers what is behind it.
  float gust=.55+.45*sin(time*.31+p.x*3.1);vec2 q=p+vec2(sin(time*1.25+p.x*13.+p.y*7.)+.45*sin(time*2.7+p.x*41.-p.y*23.),.35*sin(time*1.6+p.x*29.))*.00125*(.35+near)*gust;
  float leaf=max(d.r,data(q).r);c=mix(c,look(q),leaf);
  color=vec4(c,1.);
}`;
const load = (url: string) => new Promise<HTMLImageElement>((done, fail) => { const i = new Image(); i.onload = () => done(i); i.onerror = () => fail(new Error(`Menu picture ${url} is missing`)); i.src = url; });

export class LivingArt {
  private canvas: HTMLCanvasElement | null = null; private gl: WebGL2RenderingContext | null = null; private raf = 0; private last = 0; private token = 0; private kind = '';
  private prepared: { canvas: HTMLCanvasElement; gl: WebGL2RenderingContext; program: WebGLProgram } | null;
  /** The shader is linked here, while the loading screen is up, so the first menu frames stay smooth. */
  constructor(private readonly host: HTMLElement, private readonly url: (file: string) => string) { this.prepared = this.prepare(); }
  private prepare(): LivingArt['prepared'] {
    const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); if (!gl) return null;
    canvas.className = 'living'; canvas.setAttribute('aria-hidden', 'true');
    const program = gl.createProgram()!; for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) { const shader = gl.createShader(type)!; gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader); } gl.linkProgram(program);
    return { canvas, gl, program };
  }
  get running(): boolean { return this.raf !== 0; }
  /** Call with the wanted picture, or null to stop and give the memory back. Repeated calls are free. */
  show(kind: 'coast' | 'forest' | null): void {
    if ((kind ?? '') === this.kind) return; this.stop(); this.kind = kind ?? ''; if (kind) void this.start(kind);
  }
  private async start(kind: string): Promise<void> {
    const token = ++this.token;
    try {
      const [art, mask] = await Promise.all([load(this.url(`${kind}.webp`)), load(this.url(`${kind}-mask.webp`))]); if (token !== this.token) return;
      this.prepared ??= this.prepare(); const prepared = this.prepared; this.prepared = null; if (!prepared) return;
      const { canvas, gl, program } = prepared; this.canvas = canvas; this.gl = gl;
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`Menu picture shader: ${gl.getProgramInfoLog(program) ?? ''}`);
      gl.useProgram(program); for (const [unit, image, name] of [[0, art, 'art'], [1, mask, 'mask']] as const) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, unit ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR); if (!unit) gl.generateMipmap(gl.TEXTURE_2D); gl.uniform1i(gl.getUniformLocation(program, name), unit); }
      const cover = gl.getUniformLocation(program, 'cover'), clock = gl.getUniformLocation(program, 'time'), aspect = art.width / art.height, begun = performance.now(); this.host.append(canvas);
      const frame = (now: number): void => {
        if (token !== this.token) return; this.raf = requestAnimationFrame(frame); if (document.hidden || now - this.last < 31) return; this.last = now;
        const scale = Math.min(devicePixelRatio || 1, 2, 2560 / Math.max(1, this.host.clientWidth)), w = Math.round(this.host.clientWidth * scale), h = Math.round(this.host.clientHeight * scale); if (!w || !h) return;
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
        const a = w / h; gl.uniform2f(cover, Math.min(1, a / aspect), Math.min(1, aspect / a)); gl.uniform1f(clock, (now - begun) / 1000); gl.drawArrays(gl.TRIANGLES, 0, 3); canvas.classList.add('on');
      };
      this.raf = requestAnimationFrame(frame);
    } catch (error) { console.warn('The menu picture stays still.', error); if (token === this.token) this.drop(); }
  }
  private stop(): void { this.token++; this.drop(); }
  private drop(): void { cancelAnimationFrame(this.raf); this.raf = 0; this.gl?.getExtension('WEBGL_lose_context')?.loseContext(); this.canvas?.remove(); this.canvas = null; this.gl = null; }
}
