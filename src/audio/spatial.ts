// CP04 Spatial Audio 2.0 — pure spatial helpers (no Web Audio, unit-testable).

export interface Vec3Like {x:number;y:number;z:number}

/** Game event -> mixer contract from the v0.19.0 plan (section 5). */
export interface SpatialSoundEvent {
  cueId:string;
  /** World position; omit for listener-centric sounds (UI, the player's own body). */
  position?:Vec3Like;
  /** Multiplier on the cue's own level, 0..1.5 (above 1 only for accented hits such as weak spots). */
  volume?:number;
  /** Overrides the cue's playback-rate jitter, e.g. 0.08 = ±8 %. */
  pitchJitter?:number;
  /** Forces the gentle occlusion lowpass (walls, explicit cover). Terrain occlusion is computed. */
  occluded?:boolean;
  maxDistanceMeters?:number;
}

export type HeightSampler=(x:number,z:number)=>number;

export const clamp01=(v:number)=>v<0?0:v>1?1:v;

/**
 * Gain from distance: inverse-distance law beyond `ref` (matches PannerNode 'inverse'),
 * multiplied by a smooth fade over the last 25 % before `max`, so culled voices never pop.
 */
export function distanceGain(distance:number,ref:number,max:number,rolloff=1){
  if(!(distance>=0)||max<=0||distance>=max)return 0;
  const inverse=ref/(ref+rolloff*(Math.max(distance,ref)-ref));
  return inverse*edgeFade(distance,max);
}

/** 1 until 75 % of `max`, then a smoothstep down to 0 at `max`. */
export function edgeFade(distance:number,max:number){
  const start=max*.75;if(distance<=start)return 1;if(distance>=max)return 0;
  const t=(distance-start)/(max-start);return 1-t*t*(3-2*t);
}

/**
 * Fraction (0..1) of samples along the listener->source segment where the terrain rises above
 * the line of sight. Endpoints are skipped so a source sitting on the ground is not self-occluded.
 */
export function terrainOcclusion(height:HeightSampler,from:Vec3Like,to:Vec3Like,samples=6,clearance=.35){
  let blocked=0;
  for(let i=1;i<=samples;i++){
    const t=i/(samples+1),x=from.x+(to.x-from.x)*t,y=from.y+(to.y-from.y)*t,z=from.z+(to.z-from.z)*t;
    if(height(x,z)>y+clearance)blocked++;
  }
  return blocked/samples;
}

/** Lowpass cutoff and gain for an occlusion amount: gentle, never fully muffled. */
export function occlusionFilter(amount:number){
  const a=clamp01(amount);
  return {cutoff:Math.round(16000*Math.pow(1100/16000,a)),gain:1-.42*a};
}

export interface ShoreProbe {
  /** 0 inland .. 1 standing in the surf. */
  proximity:number;
  /** Distance in metres to the nearest sampled water, Infinity when none was found. */
  distance:number;
  /** Unit XZ direction from the listener towards the weighted nearest water. */
  dirX:number;dirZ:number;
}

export const SHORE_RADII=[4,9,16,26,40,58] as const;
export const SHORE_DIRECTIONS=12;
export const SHORE_RANGE=64;

/**
 * Samples terrain in a ring of 12 directions x 6 radii (72 height samples) for sea water.
 * Used a few times per second to place a directional surf emitter and size the coast bed.
 */
export function probeShore(height:HeightSampler,x:number,z:number,seaLevel=0):ShoreProbe{
  if(height(x,z)<seaLevel-.15)return {proximity:1,distance:0,dirX:0,dirZ:0};
  let nearest=Infinity,wx=0,wz=0;
  for(let i=0;i<SHORE_DIRECTIONS;i++){
    const a=i/SHORE_DIRECTIONS*Math.PI*2,dx=Math.cos(a),dz=Math.sin(a);
    for(const r of SHORE_RADII){
      if(height(x+dx*r,z+dz*r)<seaLevel-.15){
        const w=1/(r*r);wx+=dx*w;wz+=dz*w;if(r<nearest)nearest=r;break;
      }
    }
  }
  if(!Number.isFinite(nearest))return {proximity:0,distance:Infinity,dirX:0,dirZ:0};
  const len=Math.hypot(wx,wz)||1;
  return {proximity:clamp01(1-nearest/SHORE_RANGE),distance:nearest,dirX:wx/len,dirZ:wz/len};
}

/** Small deterministic PRNG (mulberry32) for reproducible variation pools. */
export function seededRandom(seed:number){
  let s=seed>>>0;
  return ()=>{s=(s+0x6d2b79f5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
}

export function hashString(text:string){let h=2166136261;for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}

/** Picks a variation index, avoiding an immediate repeat when the pool has more than one entry. */
export function pickVariation(count:number,previous:number,random:()=>number){
  if(count<=1)return 0;
  if(previous<0||previous>=count)return Math.min(count-1,Math.floor(random()*count));
  const next=Math.min(count-2,Math.floor(random()*(count-1)));
  return next>=previous?next+1:next;
}
