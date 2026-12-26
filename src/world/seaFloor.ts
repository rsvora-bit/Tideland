import {smoothstep,type Noise} from './noise';

/**
 * The sea of worlds of revision 13. The fine ground of the island keeps its size and its squares; only the part under water gets deeper with the
 * distance from the shore. Round it lies a ring of coarse ground, worked out when somebody first goes there.
 */
export const OCEAN={/** Fine squares along one coarse one. */STRIDE:5,/** Coarse squares from the edge of the fine ground outwards. */RING:24} as const;
/** Half the edge of the sea, in metres, for the fine ground of revision 6 and later (832 m, 500 squares). */
export const OCEAN_HALF=832+OCEAN.RING*OCEAN.STRIDE*1664/500;

/** Where outcrops of rock stand in groups, 0 to 1. */
export const seaRocky=(noise:Noise,x:number,z:number):number=>smoothstep(.56,.70,noise.fbm(x*.0105+211,z*.0105+19,2));
/**
 * Bed of the sea. `out` is how far off the shore a place lies, `h` the shallow bed older islands have there: a shelf, a slope and then
 * the open bottom, with swells, sand banks and outcrops of rock.
 */
export function seaBed(noise:Noise,x:number,z:number,out:number,h:number):number{
  // Shallows round the small islands stay shallow however far from the main shore they lie.
  const slope=smoothstep(58,215,out)*smoothstep(-5,-7.4,h);if(slope<=0)return h;
  const swell=noise.fbm(x*.0058+91,z*.0058-37,3)-.5,far=smoothstep(240,760,out),ripple=noise.fbm(x*.031-17,z*.031+53,2)-.5;
  let bed=h-slope*(14.5+swell*13)-far*9+ripple*1.5*slope;
  // Outcrops stand in groups: a slow field says where, a sharp one makes backs and ledges.
  const where=seaRocky(noise,x,z)*slope;
  if(where>0){const v=1-Math.abs(noise.fbm(x*.036+7,z*.036-81,3)*2-1),rock=smoothstep(.72,.97,v);bed+=where*rock*(4.2+3.4*noise.at(x*.021-9,z*.021+4));}
  return Math.min(h,Math.max(-46,bed));
}
/** Share of bare rock and of dark silt on the bed, for its picture and for what grows there. The rest is sand. */
export function seaGround(noise:Noise,x:number,z:number,h:number,slope:number):{rock:number;silt:number}{
  const patch=noise.fbm(x*.023+5,z*.023-61,3),rock=Math.max(smoothstep(.10,.24,slope),seaRocky(noise,x,z)*.9*smoothstep(-7,-11,h),smoothstep(.60,.72,patch)*.55*smoothstep(-3,-8,h)),silt=smoothstep(.50,.36,patch)*smoothstep(-4,-13,h);
  return{rock,silt:silt*(1-rock)};
}

/** Writes the picture of one corner of the bed: how much sand, rock and silt, and its shade. `w` is 0 at the beach, 1 where the open bed begins. */
export function drawSeaGround(noise:Noise,x:number,z:number,h:number,slope:number,rock:number,i:number,weights:Float32Array,climate:Float32Array,colors:Float32Array):void{
  const bed=seaGround(noise,x,z,h,slope),w=smoothstep(-2.4,-4.5,h),stone=Math.max(rock,bed.rock*w),silt=(1-stone)*bed.silt*w,shade=.87+noise.fbm(x*.09,z*.09,3)*.24;
  weights[i*3]=1-stone-silt;weights[i*3+1]=stone;weights[i*3+2]=silt;
  // Neither meadow nor snow: what is not sand or stone is dark silt.
  climate[i*4]=climate[i*4+1]=climate[i*4+2]=0;climate[i*4+3]=1;colors[i*3]=shade*.92;colors[i*3+1]=shade*.98;colors[i*3+2]=shade;
}
/** Heights of the coarse ground: a square net over the whole sea, of which the middle is left out. */
export interface SeaTile{positions:Float32Array;index:Uint32Array;normals:Float32Array;colors:Float32Array;weights:Float32Array;climate:Float32Array}
export class SeaFloor{
  readonly half:number;readonly cell:number;/** Coarse squares along the whole sea. */readonly count:number;private made:Float32Array|null=null;
  constructor(readonly inner:number,step:number,private readonly noise:Noise,private readonly shape:(x:number,z:number)=>number){this.cell=step*OCEAN.STRIDE;this.count=Math.round(inner*2/this.cell)+OCEAN.RING*2;this.half=inner+OCEAN.RING*this.cell;}
  /** Land that reaches the edge of the fine ground slopes away into the sea outside of it. */
  private raw(x:number,z:number):number{const h=this.shape(x,z),out=Math.max(Math.abs(x),Math.abs(z))-this.inner;return out<=0||h<-14?h:h-smoothstep(0,95,out)*(h+14);}
  /** Is this corner needed: on the edge of the fine ground or outside of it? */
  private needed(i:number,k:number):boolean{const a=OCEAN.RING,b=this.count-OCEAN.RING;return i<=a||k<=a||i>=b||k>=b;}
  get ready():boolean{return !!this.made;}
  get heights():Float32Array{
    if(this.made)return this.made;const n=this.count+1,h=new Float32Array(n*n);for(let k=0;k<n;k++)for(let i=0;i<n;i++)if(this.needed(i,k))h[k*n+i]=this.raw(i*this.cell-this.half,k*this.cell-this.half);return this.made=h;
  }
  /** Bed outside the fine ground, along the triangles that are drawn. Beyond the ring it goes on level. */
  heightAt(x:number,z:number):number{
    const h=this.heights,n=this.count,u=Math.max(0,Math.min(n-1e-4,(x+this.half)/this.cell)),v=Math.max(0,Math.min(n-1e-4,(z+this.half)/this.cell)),i=Math.floor(u),k=Math.floor(v),fx=u-i,fz=v-k,at=k*(n+1)+i,a=h[at]!,b=h[at+1]!,c=h[at+n+1]!,d=h[at+n+2]!;
    return fx+fz<=1?a+(b-a)*fx+(c-a)*fz:d+(c-d)*(1-fx)+(b-d)*(1-fz);
  }
  /** The ring as triangles, in squares of `tile` coarse cells so that only the near ones are drawn. */
  tiles(tile=16):SeaTile[]{return[...this.grow(tile)];}
  /** The same one by one, so that a menu need not wait for all of them. */
  *grow(tile=16):Generator<SeaTile,void>{const n=this.count;for(let z=0;z<n;z+=tile)for(let x=0;x<n;x+=tile){const t=this.net(x,z,tile,-1e3);if(t)yield t;}}
  /** Only the triangles that reach above `y`: what can be seen of the bed through the surface. */
  shallows(y:number,tile=16):SeaTile[]{const out:SeaTile[]=[],n=this.count;for(let z=0;z<n;z+=tile)for(let x=0;x<n;x+=tile){const t=this.net(x,z,tile,y);if(t)out.push(t);}return out;}
  /** What stops a body there: the same triangles, only places, for the physics that must be ready at once. */
  solids(tile=16):{positions:Float32Array;index:Uint32Array}[]{
    const out:{positions:Float32Array;index:Uint32Array}[]=[],h=this.heights,n=this.count,a=OCEAN.RING,b=n-a;
    for(let z=0;z<n;z+=tile)for(let x=0;x<n;x+=tile){const w=Math.min(tile,n-x),d=Math.min(tile,n-z),positions=new Float32Array((w+1)*(d+1)*3),index:number[]=[];
      for(let k=0;k<d;k++)for(let i=0;i<w;i++){const cx=x+i,cz=z+k;if(cx>=a&&cx<b&&cz>=a&&cz<b)continue;const p=k*(w+1)+i;index.push(p,p+w+1,p+1,p+1,p+w+1,p+w+2);}if(!index.length)continue;
      for(let k=0;k<=d;k++)for(let i=0;i<=w;i++){const o=(k*(w+1)+i)*3;positions[o]=(x+i)*this.cell-this.half;positions[o+1]=h[(z+k)*(n+1)+x+i]!;positions[o+2]=(z+k)*this.cell-this.half;}
      out.push({positions,index:new Uint32Array(index)});}
    return out;
  }
  private net(x:number,z:number,tile:number,above:number):SeaTile|null{
    const h=this.heights,n=this.count,a=OCEAN.RING,b=n-a,w=Math.min(tile,n-x),d=Math.min(tile,n-z),at=new Map<number,number>(),index:number[]=[],high=(p:number)=>h[(z+Math.floor(p/(w+1)))*(n+1)+x+p%(w+1)]!,put=(...c:number[])=>{if(above>-1e3&&!c.some(p=>high(p)>above))return;for(const p of c){let q=at.get(p);if(q===undefined)at.set(p,q=at.size);index.push(q);}};
    for(let k=0;k<d;k++)for(let i=0;i<w;i++){const cx=x+i,cz=z+k;if(cx>=a&&cx<b&&cz>=a&&cz<b)continue;const p=k*(w+1)+i;put(p,p+w+1,p+1);put(p+1,p+w+1,p+w+2);}
    if(!index.length)return null;const count=at.size,pos=new Float32Array(count*3),normals=new Float32Array(count*3),colors=new Float32Array(count*3),weights=new Float32Array(count*3),climate=new Float32Array(count*4),e=this.cell;
    for(const [p,q] of at){const i=p%(w+1),k=Math.floor(p/(w+1)),px=pos[q*3]=(x+i)*this.cell-this.half,pz=pos[q*3+2]=(z+k)*this.cell-this.half;pos[q*3+1]=high(p);
      const gx=(this.raw(px-e,pz)-this.raw(px+e,pz))/(2*e),gz=(this.raw(px,pz-e)-this.raw(px,pz+e))/(2*e),l=Math.hypot(gx,1,gz);normals[q*3]=gx/l;normals[q*3+1]=1/l;normals[q*3+2]=gz/l;drawSeaGround(this.noise,px,pz,pos[q*3+1]!,1-1/l,0,q,weights,climate,colors);}
    return{positions:pos,index:new Uint32Array(index),normals,colors,weights,climate};
  }
  /** Corners on the edge of the fine ground take the straight line between two coarse ones, so that no gap opens. */
  hem(heights:Float32Array,resolution:number):void{
    const n=resolution,s=OCEAN.STRIDE,side=(at:(i:number)=>number,x:(i:number)=>number,z:(i:number)=>number)=>{for(let i=0;i<n;i+=s){const p=this.raw(x(i),z(i)),q=this.raw(x(i+s),z(i+s));for(let k=0;k<=s;k++)heights[at(i+k)]=p+(q-p)*k/s;}},m=(i:number)=>i/n*this.inner*2-this.inner,e=this.inner;
    side(i=>i,m,()=>-e);side(i=>n*(n+1)+i,m,()=>e);side(i=>i*(n+1),()=>-e,m);side(i=>i*(n+1)+n,()=>e,m);
  }
}
