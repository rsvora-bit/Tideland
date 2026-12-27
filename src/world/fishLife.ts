import type {FreshWaterPlan} from './freshWater';
/** Schools of fish around a swimmer. Where they live follows from the island's seed; where they swim is a pure function of time, so nothing is saved. */
export type FishKind='sprat'|'mackerel'|'cod'|'trout'|'perch'|/* deep sea of revision 13 */'bream'|'pollock'|'basker';
export const FISH_LIMIT=72;
/** Size in metres, fish in a school, metres kept from the bottom, metres per second. */
export const FISH:Readonly<Record<FishKind,{size:number;count:number;above:number;pace:number;spread:number}>>={
  sprat:{size:.21,count:30,above:1.1,pace:1.1,spread:1.3},mackerel:{size:.42,count:14,above:1.3,pace:1.7,spread:1.9},cod:{size:.62,count:4,above:.45,pace:.55,spread:2.4},
  trout:{size:.34,count:4,above:.16,pace:.35,spread:.7},perch:{size:.25,count:9,above:.3,pace:.5,spread:1.1},
  bream:{size:.36,count:11,above:.5,pace:.6,spread:1.8},pollock:{size:.74,count:9,above:2,pace:1,spread:3},/** A basking shark: slow, alone and harmless. */basker:{size:5.4,count:1,above:3.4,pace:.85,spread:.4},
};
export interface School {id:string;kind:FishKind;x:number;z:number;/** Lowest and highest a fish may swim here. */low:number;high:number;radius:number;turn:number;phase:number;/** Pushed aside by a swimmer. */dx:number;dz:number;/** In a lake or a river. */fresh?:boolean}
export interface FishFrame {x:number;y:number;z:number;yaw:number;pitch:number;beat:number;size:number;kind:FishKind;shade:number}
/** What stands in the water. Asked once when a school is laid out, never while it swims. */
export interface FishSpace{/** True when a building, wreck or pier stands within `reach` metres. */blocked(x:number,z:number,reach:number):boolean;/** Top of the highest rock there. */top(x:number,z:number,reach:number):number}
/** Furthest a fish of this kind gets from the middle of its school, a frightened one included. */
export const fishReach=(kind:FishKind,circle:number):number=>circle+SHY+FISH[kind].spread*1.2+.4+FISH[kind].size/2;
const CELL=34,REACH=62,WANDER=5,SHY=4;
const roll=(seed:number,x:number,z:number,n:number)=>{const v=Math.sin(seed*.000173+x*127.1+z*311.7+n*74.7)*43758.5453;return v-Math.floor(v);};

/** The nearest place clear of everything built, at most 28 m away: schools live round a laboratory, not in it. */
function clearOf(space:FishSpace|undefined,x:number,z:number,reach:number):{x:number;z:number}|null{
  if(!space?.blocked(x,z,reach))return{x,z};for(let r=4;r<=28;r+=4)for(let i=0;i<12;i++){const a=i/12*Math.PI*2+r,u=x+Math.cos(a)*r,v=z+Math.sin(a)*r;if(!space.blocked(u,v,reach))return{x:u,z:v};}return null;
}
/** The school of one square of the sea, or none: too shallow, too uneven or simply empty. */
export function schoolIn(seed:number,cx:number,cz:number,heightAt:(x:number,z:number)=>number,space?:FishSpace):School|null{
  if(roll(seed,cx,cz,0)>.62)return null;
  const pick=roll(seed,cx,cz,3),kind:FishKind=pick<.45?'sprat':pick<.75?'mackerel':'cod',look=FISH[kind],at=clearOf(space,(cx+.25+roll(seed,cx,cz,1)*.5)*CELL,(cz+.25+roll(seed,cx,cz,2)*.5)*CELL,fishReach(kind,WANDER));if(!at)return null;const {x,z}=at;
  // The whole circle they use must be deep enough, with the reach of a frightened school.
  let bottom=-Infinity;const reach=WANDER+SHY+look.spread;for(let i=0;i<16;i++){const a=i/16*Math.PI*2;for(const r of [reach*.5,reach])bottom=Math.max(bottom,heightAt(x+Math.cos(a)*r,z+Math.sin(a)*r));}bottom=Math.max(bottom,heightAt(x,z),space?.top(x,z,fishReach(kind,WANDER))??-Infinity);
  const low=bottom+look.above,high=-1.1;if(high-low<.7)return null;
  return {id:`${cx}:${cz}`,kind,x,z,low,high:kind==='cod'?Math.min(high,low+.9):high,radius:WANDER*(.55+.45*roll(seed,cx,cz,4)),turn:roll(seed,cx,cz,5)<.5?-1:1,phase:roll(seed,cx,cz,6)*Math.PI*2,dx:0,dz:0};
}
/** The same for the deep sea: bream round rocks, pollock over the open bed and now and then one large, slow shark. */
export function deepSchoolIn(seed:number,cx:number,cz:number,heightAt:(x:number,z:number)=>number,space?:FishSpace):School|null{
  let x=(cx+.25+roll(seed,cx,cz,1)*.5)*CELL,z=(cz+.25+roll(seed,cx,cz,2)*.5)*CELL,bed=heightAt(x,z);if(bed>-9.5)return schoolIn(seed,cx,cz,heightAt,space);if(roll(seed,cx,cz,0)>.68)return null;
  const pick=roll(seed,cx,cz,3),kind:FishKind=bed<-17&&pick<.05?'basker':bed<-13?(pick<.36?'pollock':pick<.58?'bream':pick<.72?'cod':pick<.88?'mackerel':'sprat'):pick<.34?'bream':pick<.52?'cod':pick<.76?'mackerel':'sprat',look=FISH[kind],circle=kind==='basker'?15:kind==='pollock'?8:WANDER,at=clearOf(space,x,z,fishReach(kind,circle));if(!at)return null;x=at.x;z=at.z;
  let bottom=Math.max(heightAt(x,z),space?.top(x,z,fishReach(kind,circle))??-Infinity);const reach=circle+(kind==='basker'?2:SHY)+look.spread;for(let i=0;i<16;i++){const a=i/16*Math.PI*2;for(const r of [reach*.5,reach])bottom=Math.max(bottom,heightAt(x+Math.cos(a)*r,z+Math.sin(a)*r));}
  const low=bottom+look.above,top=kind==='basker'?-3.2:-1.4;if(top-low<.8)return null;const high=kind==='cod'||kind==='bream'?Math.min(top,low+1.6):kind==='pollock'?Math.min(top,low+5):top;
  return {id:`${cx}:${cz}`,kind,x,z,low,high,radius:circle*(.6+.4*roll(seed,cx,cz,4)),turn:roll(seed,cx,cz,5)<.5?-1:1,phase:roll(seed,cx,cz,6)*Math.PI*2,dx:0,dz:0};
}
/** Perch in the lakes and trout in the deeper reaches of the rivers. They follow from the island, like the schools of the sea. */
export function freshSchools(seed:number,plan:FreshWaterPlan,heightAt:(x:number,z:number)=>number,space?:FishSpace):School[]{
  const out:School[]=[],add=(id:string,kind:FishKind,x:number,z:number,level:number,room:number)=>{
    const look=FISH[kind],reach=room+look.spread*.6;if(space?.blocked(x,z,reach+.5))return;let bottom=heightAt(x,z);for(let i=0;i<10;i++){const a=i/10*Math.PI*2;bottom=Math.max(bottom,heightAt(x+Math.cos(a)*reach,z+Math.sin(a)*reach));}
    const low=bottom+look.above,high=level-.14;if(high-low<.12)return;out.push({id,kind,x,z,low,high,radius:room,turn:roll(seed,x,z,5)<.5?-1:1,phase:roll(seed,x,z,6)*Math.PI*2,dx:0,dz:0,fresh:true});};
  plan.lakes.forEach((l,i)=>{const n=Math.min(3,1+Math.floor(l.rx*l.rz/220));for(let k=0;k<n;k++){const a=(k+roll(seed,l.x,l.z,k))/n*Math.PI*2,r=n>1?.34:.1;add(`lake${i}:${k}`,'perch',l.x+Math.cos(a)*l.rx*r,l.z+Math.sin(a)*l.rz*r,l.level,1.6);}});
  plan.streams.forEach((s,i)=>{let since=30;for(let k=1;k<s.length;k++){const a=s[k-1]!,b=s[k]!;since+=Math.hypot(b.x-a.x,b.z-a.z);if(since<46||b.level<.4||b.half<1.9||roll(seed,b.x,b.z,1)>.8)continue;since=0;add(`river${i}:${k}`,'trout',b.x,b.z,b.level,.35);}});
  return out;
}
export class FishLife {
  readonly schools=new Map<string,School|null>();readonly frames:FishFrame[]=[];count=0;private time=0;
  private readonly inland:readonly School[];
  constructor(private readonly seed:number,private readonly heightAt:(x:number,z:number)=>number,plan:FreshWaterPlan|null=null,/** Older islands have no fish in the sea. */private readonly sea=true,/** Bed of revision 13 with its own species. */private readonly deep=false,private readonly space?:FishSpace){this.inland=plan?freshSchools(seed,plan,heightAt,space):[];for(let i=0;i<FISH_LIMIT;i++)this.frames.push({x:0,y:0,z:0,yaw:0,pitch:0,beat:0,size:0,kind:'sprat',shade:1});}
  /** A school of a lake or river within this distance, for rings on the water. */
  risingNear(x:number,z:number,reach:number):School|null{let best:School|null=null,far=reach;for(const s of this.inland){const d=Math.hypot(s.x-x,s.z-z);if(d<far){far=d;best=s;}}return best;}
  /** Schools close enough to be seen through the water, nearest first. */
  near(x:number,z:number):School[]{
    const cx=Math.floor(x/CELL),cz=Math.floor(z/CELL),found:{school:School;d:number}[]=[];
    for(const school of this.inland){const d=Math.hypot(school.x-x,school.z-z);if(d<REACH*.8)found.push({school,d});}
    if(this.sea)for(let i=-2;i<=2;i++)for(let k=-2;k<=2;k++){const key=`${cx+i}:${cz+k}`;let school=this.schools.get(key);if(school===undefined)this.schools.set(key,school=(this.deep?deepSchoolIn:schoolIn)(this.seed,cx+i,cz+k,this.heightAt,this.space));if(!school)continue;const d=Math.hypot(school.x-x,school.z-z);if(d<REACH)found.push({school,d});}
    // A long swim does not collect the whole sea.
    if(this.schools.size>240)for(const key of this.schools.keys()){if(this.schools.size<=120)break;this.schools.delete(key);}
    return found.sort((a,b)=>a.d-b.d).map(f=>f.school);
  }
  /** `clear`: from above only the fish of lakes and rivers can be seen; the sea is drawn solid. */
  update(dt:number,viewer:{x:number;y:number;z:number},clear=true,/** Metres kept free round the viewer: more round the hull of a submarine. */bubble=1.5):void{
    this.time+=dt;this.count=0;
    for(const s of this.near(viewer.x,viewer.z)){if(!clear&&!s.fresh)continue;
      const look=FISH[s.kind];if(this.count+look.count>FISH_LIMIT)continue;
      const w=look.pace/s.radius*s.turn,a=s.phase+this.time*w,cx=s.x+Math.cos(a)*s.radius+s.dx,cz=s.z+Math.sin(a)*s.radius*.8+s.dz,cy=(s.low+s.high)/2+Math.sin(this.time*.21+s.phase)*(s.high-s.low)*.3;
      const ax=cx-viewer.x,az=cz-viewer.z,away=Math.hypot(ax,az)||1,fear=Math.max(0,1-away/4.2)*Math.max(0,1-Math.abs(cy-viewer.y)/5),ease=1-Math.exp(-dt*(fear>0?2.4:.35)),tx=fear>0?ax/away*SHY*fear*1.6:0,tz=fear>0?az/away*SHY*fear*1.6:0;
      s.dx+=(tx-s.dx)*ease;s.dz+=(tz-s.dz)*ease;const over=Math.hypot(s.dx,s.dz)/SHY;if(over>1){s.dx/=over;s.dz/=over;}
      const vx=-Math.sin(a)*w*s.radius,vz=Math.cos(a)*w*s.radius*.8,yaw=Math.atan2(vx,vz),cos=Math.cos(yaw),sin=Math.sin(yaw);
      for(let i=0;i<look.count;i++){
        const r=(n:number)=>roll(this.seed,s.x+i*3.7,s.z,n),sway=this.time*(.5+r(1)*.5)+r(2)*6.28,side=(r(3)*2-1)*look.spread*.62+Math.sin(sway)*.16,along=(r(4)*2-1)*look.spread+Math.sin(sway*.7)*.24,up=(r(5)*2-1)*Math.min(look.spread*.5,(s.high-s.low)*.5)+Math.sin(sway*1.1)*.07;
        const f=this.frames[this.count++]!;f.x=cx+cos*side+sin*along;f.z=cz-sin*side+cos*along;f.y=Math.min(s.high,Math.max(s.low,cy+up));
        // They part around a swimmer instead of passing through.
        const px=f.x-viewer.x,py=f.y-viewer.y,pz=f.z-viewer.z,d=Math.hypot(px,pz)||1,room=bubble-Math.hypot(d,py);if(room>0){f.x+=px/d*room;f.z+=pz/d*room;}
        f.yaw=yaw+Math.sin(sway*1.3)*.13;f.pitch=Math.cos(sway*1.1)*.05;f.beat=this.time*(7+4*r(6))*(1+fear*1.4)*(s.kind==='cod'?.5:s.kind==='basker'?.16:s.kind==='pollock'?.6:1)+r(7)*6.28;f.size=look.size*(.85+r(8)*.3);f.kind=s.kind;f.shade=.86+r(9)*.24;
      }
    }
  }
}
