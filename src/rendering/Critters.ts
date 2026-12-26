import * as THREE from 'three';
import {withoutSnow} from './snowCover';
import {CRITTER_KINDS,CRITTER_LIMIT,CritterLife,type Critter,type CritterCall,type CritterFrame,type CritterKind,type CritterWorld} from '../world/critterLife';

type P=readonly [number,number,number];type Paint=(t:number,angle:number,at:THREE.Vector3)=>THREE.Color;
const rgb=(hex:string)=>new THREE.Color(hex),blend=(a:THREE.Color,b:THREE.Color,t:number)=>a.clone().lerp(b,Math.min(1,Math.max(0,t)));
/** Metres from the middle of the body to which each model is built; small animals are drawn a little larger than life so they can be seen. */
export const CRITTER_SCALE:Readonly<Record<CritterKind,number>>={squirrel:1.25,crab:1.35,frog:1.45,butterfly:1.5,dragonfly:1.6};

/** Collects smooth tubes, lumps and thin sheets. The same calls with another pose give the same points in other places. */
class Sculpt {
  readonly position:number[]=[];readonly color:number[]=[];readonly alpha:number[]=[];readonly index:number[]=[];
  private readonly at=new THREE.Vector3();
  /** `glassy`: the fourth colour value is opacity. Otherwise it says how much of the animal's own tint is taken: bellies, eyes and claw tips keep their colour. */
  constructor(private readonly glassy=false){}
  point(x:number,y:number,z:number,c:THREE.Color,a=this.glassy||Math.max(c.r,c.g,c.b)>.02&&Math.min(c.r,c.g,c.b)<.28?1:0):number{this.position.push(x,y,z);this.color.push(c.r,c.g,c.b);this.alpha.push(a);return this.position.length/3-1;}
  /** A closed tube through rings: middle, half width, half height. `spike` makes a furry edge. */
  tube(given:readonly (readonly [x:number,y:number,z:number,w:number,h?:number])[],sides:number,paint:Paint|THREE.Color,options:{up?:P;spike?:number;sharp?:boolean}={}):void{
    // One more ring between each two, on a smooth curve, so that joints bend instead of breaking.
    const full=given.map(([x,y,z,w,h=w])=>[x,y,z,w,h] as const),rings=options.sharp||given.length<4?full:full.flatMap((b,i)=>{const c=full[i+1];if(!c)return[b];const a=full[i-1]??b,d=full[i+2]??c;return[b,[0,1,2,3,4].map(k=>{const v=(9*(b[k]!+c[k]!)-a[k]!-d[k]!)/16;return k>2?Math.max(Math.min(b[k]!,c[k]!)*.9,v):v;}) as unknown as typeof b];});
    const tangent=new THREE.Vector3(),side=new THREE.Vector3(),top=new THREE.Vector3(),up=new THREE.Vector3(...(options.up??[0,1,0])),first=this.position.length/3,n=rings.length;
    for(let i=0;i<n;i++){const a=rings[Math.max(0,i-1)]!,b=rings[Math.min(n-1,i+1)]!,[x,y,z,w,h]=rings[i]!;tangent.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();side.crossVectors(up,tangent);if(side.lengthSq()<1e-4)side.set(1,0,0);side.normalize();top.crossVectors(tangent,side).normalize();
      for(let s=0;s<sides;s++){const angle=s/sides*Math.PI*2,r=options.spike&&(s+i)%2?1-options.spike:1,sx=Math.sin(angle)*w*r,sy=Math.cos(angle)*h*r;this.at.set(x+side.x*sx+top.x*sy,y+side.y*sx+top.y*sy,z+side.z*sx+top.z*sy);this.point(this.at.x,this.at.y,this.at.z,paint instanceof THREE.Color?paint:paint(i/(n-1),angle,this.at));}}
    for(let i=0;i<n-1;i++)for(let s=0;s<sides;s++){const a=first+i*sides+s,b=first+i*sides+(s+1)%sides,c=a+sides,d=b+sides;this.index.push(a,c,b,b,c,d);}
    for(const [ring,flip] of [[0,false],[n-1,true]] as const){const [x,y,z]=rings[ring]!,mid=this.point(x,y,z,paint instanceof THREE.Color?paint:paint(ring/(n-1),0,this.at.set(x,y,z)));for(let s=0;s<sides;s++){const a=first+ring*sides+s,b=first+ring*sides+(s+1)%sides;if(flip)this.index.push(mid,b,a);else this.index.push(mid,a,b);}}
  }
  /** An egg. */
  lump(x:number,y:number,z:number,w:number,h:number,l:number,paint:Paint|THREE.Color,sides=7,rows=5):void{
    const rings=Array.from({length:rows},(_,i)=>{const a=(i+.5)/rows*Math.PI,r=Math.sin(a);return[x,y,z-Math.cos(a)*l,w*r,h*r] as const;});this.tube(rings,sides,paint,{sharp:true});
  }
  /** A thin two-sided sheet from a root point through rows of points. */
  sheet(rows:readonly (readonly P[])[],paint:(u:number,v:number)=>THREE.Color,alpha:(u:number,v:number)=>number=()=>1):void{
    const first=this.position.length/3,m=rows[0]!.length;rows.forEach((row,i)=>row.forEach((p,j)=>this.point(p[0],p[1],p[2],paint(i/(rows.length-1),j/(m-1)),alpha(i/(rows.length-1),j/(m-1)))));
    for(let i=0;i<rows.length-1;i++)for(let j=0;j<m-1;j++){const a=first+i*m+j;this.index.push(a,a+m,a+1,a+1,a+m,a+m+1);}
  }
  normals():Float32Array{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.position,3));g.setIndex(this.index);g.computeVertexNormals();const n=g.getAttribute('normal').array as Float32Array;for(let i=0;i<n.length;i+=3)if(Math.hypot(n[i]!,n[i+1]!,n[i+2]!)<.5){n[i]=0;n[i+1]=1;n[i+2]=0;}return n;}
}
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
/** Limb of three straight bones. */
const limb=(s:Sculpt,points:readonly P[],widths:readonly number[],paint:Paint|THREE.Color,sides=6)=>s.tube(points.map((p,i)=>[p[0],p[1],p[2],widths[i]!] as const),sides,paint,{up:[.1,.3,1]});

/** `run`: 0 gathered .. 1 stretched; `sit` upright; `flick` the tail to one side. */
function squirrel(s:Sculpt,run:number,sit:number,flick:number):void{
  const back=rgb('#a06a48'),dark=rgb('#6f4934'),belly=rgb('#efe6d6'),tail=rgb('#946043'),tip=rgb('#c69c7a'),black=rgb('#0d0b0a'),pink=rgb('#8a5a45');
  const pick=(gathered:P,stretched:P,upright:P):P=>[0,1,2].map(i=>mix(mix(gathered[i]!,stretched[i]!,run),upright[i]!,sit)) as unknown as P;
  const spine:[P,number,number][]=[[pick([0,.052,-.092],[0,.078,-.128],[0,.034,-.055]),.012,.012],[pick([0,.072,-.075],[0,.086,-.1],[0,.044,-.045]),.034,.036],[pick([0,.094,-.04],[0,.092,-.055],[0,.066,-.032]),.043,.044],[pick([0,.104,0],[0,.092,0],[0,.098,-.018]),.039,.038],[pick([0,.094,.04],[0,.091,.05],[0,.128,-.002]),.032,.034],[pick([0,.093,.07],[0,.095,.09],[0,.156,.013]),.026,.028],[pick([0,.106,.096],[0,.107,.118],[0,.181,.024]),.021,.022]];
  s.tube(spine.map(([p,w,h])=>[p[0],p[1],p[2],w,h] as const),9,(t,a)=>{const under=-Math.cos(a);return under>.45&&t>.12?belly:blend(back,dark,Math.max(0,Math.cos(a))*.55);});
  // Head: round, with a short muzzle.
  const [hx,hy,hz]=pick([0,.113,.108],[0,.113,.132],[0,.186,.03]);
  s.tube([[hx,hy+.004,hz-.026,.012],[hx,hy+.008,hz-.014,.024,.024],[hx,hy+.007,hz+.004,.028,.026],[hx,hy,hz+.022,.021,.019],[hx,hy-.006,hz+.037,.012,.011],[hx,hy-.007,hz+.045,.005,.005]],9,(t,a)=>t>.95?black:-Math.cos(a)>.35?belly:blend(back,dark,Math.max(0,Math.cos(a))*.35));
  for(const e of [1,-1]){
    s.lump(e*.0235,hy+.012,hz+.012,.0062,.0072,.0074,black,6,4);
    // Ears with their tufts.
    s.tube([[e*.013,hy+.026,hz-.008,.009,.005],[e*.0165,hy+.042,hz-.012,.008,.004],[e*.0185,hy+.054,hz-.014,.0045,.0028],[e*.0205,hy+.07,hz-.017,.001]],5,t=>t>.6?dark:back,{up:[0,0,1]});
    // Fore legs; sitting, the paws are held to the mouth.
    const shoulder=pick([e*.024,.082,.052],[e*.024,.085,.068],[e*.026,.134,.008]),elbow=pick([e*.03,.052,.048],[e*.027,.064,.095],[e*.036,.108,.026]),wrist=pick([e*.027,.018,.058],[e*.023,.04,.134],[e*.017,.126,.05]),paw=pick([e*.027,.004,.074],[e*.022,.027,.156],[e*.007,.139,.055]);
    limb(s,[shoulder,elbow,wrist,paw],[.016,.0105,.0068,.0062],t=>t>.8?pink:back);
    // Hind legs, long feet.
    const hip=pick([e*.026,.076,-.05],[e*.026,.084,-.09],[e*.032,.052,-.03]),knee=pick([e*.041,.052,-.008],[e*.034,.056,-.112],[e*.05,.042,.018]),heel=pick([e*.036,.018,-.03],[e*.026,.05,-.158],[e*.043,.009,-.026]),toe=pick([e*.036,.004,.028],[e*.024,.026,-.196],[e*.042,.005,.04]);
    limb(s,[hip,knee,heel,toe],[.03,.021,.0085,.0095],t=>t>.8?pink:blend(back,dark,.2),7);
  }
  // The tail streams behind a running squirrel and stands in an S behind a sitting one.
  const b=flick,wave:P[]=[pick([0,.062,-.09],[0,.084,-.122],[0,.036,-.05]),pick([0,.076,-.125],[0,.096,-.166],[b*.012,.048,-.088]),pick([0,.1,-.165],[0,.106,-.214],[b*.028,.092,-.112]),pick([0,.117,-.21],[0,.11,-.262],[b*.042,.142,-.106]),pick([0,.122,-.255],[0,.108,-.31],[b*.05,.19,-.088]),pick([0,.115,-.295],[0,.104,-.352],[b*.056,.226,-.092]),pick([0,.105,-.325],[0,.1,-.385],[b*.06,.24,-.118])];
  s.tube(wave.map((p,i)=>{const w=[.012,.031,.045,.05,.048,.037,.009][i]!;return[p[0],p[1],p[2],w,w*.7] as const;}),14,(t,a)=>blend(blend(tail,dark,Math.max(0,1-t*4)),tip,Math.abs(Math.sin(a))*.75+(t>.85?.4:0)),{spike:.24,up:[0,.35,1]});
}

/** Shore crab: `step` lifts one set of legs, then the other; `claws` raises the pincers. */
function crab(s:Sculpt,step:number,claws:number):void{
  const shell=rgb('#824a32'),light=rgb('#c28a5a'),under=rgb('#e6c79a'),leg=rgb('#9c6141'),tip=rgb('#4a2314'),black=rgb('#0c0b0a');
  // Shell: wide, with a toothed front edge and a domed back.
  const N=22,rim=(a:number)=>{const c=Math.cos(a),q=Math.sin(a),front=c>.15?1+(Math.cos(a*17)>.1?.045:-.02):1;return[q*.062*(c>0?1:.93)*front,(c>0?.041:.036)*c*front] as const;};
  const ring=(k:number,y:number,paint:(a:number)=>THREE.Color)=>{const first=s.position.length/3;for(let i=0;i<N;i++){const a=i/N*Math.PI*2,[x,z]=rim(a);s.point(x*k,y+(k<1&&k>.2?Math.sin(a*3)*.0008:0),z*k,paint(a));}return first;};
  const top=[ring(1,.031,()=>light),ring(.9,.0395,a=>blend(shell,light,.45+.2*Math.sin(a*5))),ring(.66,.0465,a=>blend(shell,light,.12+.18*Math.sin(a*3+1))),ring(.34,.05,a=>blend(shell,light,.25*Math.abs(Math.sin(a*2))))],crown=s.point(0,.0505,-.002,shell),low=[ring(1,.0305,()=>under),ring(.72,.019,()=>under)],keel=s.point(0,.017,0,under);
  for(let r=0;r<3;r++)for(let i=0;i<N;i++){const a=top[r]!+i,b=top[r]!+(i+1)%N,c=top[r+1]!+i,d=top[r+1]!+(i+1)%N;s.index.push(a,b,c,b,d,c);}
  for(let i=0;i<N;i++){s.index.push(top[3]!+i,top[3]!+(i+1)%N,crown);const a=low[0]!+i,b=low[0]!+(i+1)%N,c=low[1]!+i,d=low[1]!+(i+1)%N;s.index.push(a,c,b,b,c,d,c,keel,d);}
  for(const e of [1,-1]){
    s.tube([[e*.015,.035,.036,.0028],[e*.0165,.044,.043,.0026],[e*.017,.0485,.045,.0038],[e*.017,.053,.045,.0034],[e*.017,.0565,.045,.001]],6,t=>t>.4?black:light,{up:[0,0,1]});
    for(let i=0;i<4;i++){
      const set=(i+(e>0?0:1))%2,lift=set?Math.max(0,step):Math.max(0,-step),reach=(set?step:-step)*.011,z=.018-i*.0165,spread=.022-i*.0215,out=.112-Math.abs(i-1.3)*.008;
      limb(s,[[e*Math.max(.02,.05-i*i*.0032),.029,z*.86],[e*(.073-i*.0015),.045+lift*.011,z+spread*.4],[e*(.098+reach*.6),.031+lift*.014,z+spread*.85],[e*(out+reach),.0015+lift*.016,z+spread*1.2]],[.0056,.0066,.0044,.0011],t=>blend(leg,tip,(t-.6)*2.4),6);
    }
    // Pincers in front, one bigger than the other.
    const k=e>0?1.18:.95,y=.027+claws*.02,wrist:P=[e*(.066+claws*.006),y+.006,.052+claws*.004];
    limb(s,[[e*.038,.029,.022],[e*.054,.031,.029],[e*.074,.033+claws*.012,.034],wrist],[.006,.0078,.0084,.0075],leg,7);
    const hand:P=[e*.049,y+.004+claws*.01,.078];
    s.tube([[wrist[0],wrist[1],wrist[2],.0055],[mix(wrist[0],hand[0],.35),y+.007+claws*.004,.062,.011*k,.0125*k],[mix(wrist[0],hand[0],.8),y+.006+claws*.008,.074,.0105*k,.0115*k],[hand[0],hand[1],.082,.0065*k,.0075*k]],8,(t,a)=>-Math.cos(a)>.4?under:blend(light,shell,.4+t*.2));
    const gap=.004+claws*.005;s.tube([[hand[0],hand[1]+gap,.079,.0055*k],[hand[0]-e*.008,hand[1]+gap+.002,.093,.0042*k],[hand[0]-e*.02,hand[1]+gap-.001,.103,.001]],5,t=>blend(light,tip,t*1.3));
    s.tube([[hand[0],hand[1]-gap,.079,.0048*k],[hand[0]-e*.006,hand[1]-gap-.002,.092,.0036*k],[hand[0]-e*.019,hand[1]-gap+.001,.101,.001]],5,t=>blend(light,tip,t*1.3));
  }
}

/** `leap` stretches the frog out, `song` fills its throat. */
function frog(s:Sculpt,leap:number,song:number):void{
  const back=rgb('#7d8f55'),spot=rgb('#48592f'),belly=rgb('#e9e3bd'),gold=rgb('#d6a63a'),black=rgb('#0b0c08'),stripe=rgb('#a9bf62');
  const at=(sit:P,air:P):P=>[0,1,2].map(i=>mix(sit[i]!,air[i]!,leap)) as unknown as P,skin=(t:number,a:number,p:THREE.Vector3)=>-Math.cos(a)>.28?belly:Math.sin(p.x*260+Math.sin(p.z*170)*2)*Math.sin(p.z*210+1.3)>.42?spot:Math.abs(Math.sin(a))<.16&&Math.cos(a)>0?stripe:back;
  const limbSkin=(t:number,a:number)=>Math.sin(t*24)>.72?spot:blend(back,stripe,-Math.cos(a)*.6);
  const spine:[P,number,number][]=[[at([0,.017,-.043],[0,.026,-.05]),.006,.005],[at([0,.024,-.035],[0,.03,-.04]),.017,.013],[at([0,.031,-.016],[0,.032,-.018]),.024,.018],[at([0,.036,.006],[0,.034,.006]),.025,.019],[at([0,.04,.024],[0,.036,.026]),.0225,.0155],[at([0,.0405,.039],[0,.037,.042]),.018,.0105],[at([0,.039,.05],[0,.036,.053]),.009,.005]];
  s.tube(spine.map(([p,w,h])=>[p[0],p[1],p[2],w,h] as const),12,skin);
  const throat=at([0,.029,.034],[0,.026,.037]);s.lump(throat[0],throat[1]-song*.006,throat[2]+song*.006,.012+song*.011,.007+song*.0115,.01+song*.009,belly,8,5);
  for(const e of [1,-1]){
    const eye=at([e*.0145,.0515,.031],[e*.0145,.047,.034]);s.lump(eye[0],eye[1],eye[2],.0068,.0068,.0074,(t,a)=>Math.cos(a)>.72?back:Math.abs(t-.5)<.2&&e*Math.sin(a)>.55?black:gold,8,6);
    limb(s,[at([e*.013,.034,.02],[e*.013,.031,.022]),at([e*.031,.022,.012],[e*.03,.022,.006]),at([e*.028,.007,.024],[e*.03,.014,-.012]),at([e*.031,.0015,.036],[e*.031,.009,-.028])],[.0072,.0062,.0039,.0034],limbSkin,7);
    for(const f of [-1,0,1])s.tube([[...at([e*.031,.0018,.035],[e*.031,.009,-.027]),.0016],[...at([e*(.031+f*.0075),.0012,.0465-Math.abs(f)*.002],[e*(.031+f*.003),.0075,-.04]),.0013]],4,stripe);
    // Hind legs: folded in a Z beside the body, or streaming behind.
    limb(s,[at([e*.008,.02,-.03],[e*.009,.028,-.034]),at([e*.026,.024,-.018],[e*.018,.028,-.058]),at([e*.04,.025,.003],[e*.027,.026,-.079]),at([e*.032,.009,-.036],[e*.017,.022,-.108]),at([e*.043,.0025,-.008],[e*.021,.018,-.14])],[.006,.0118,.0076,.0052,.0038],limbSkin,8);
    const heel=at([e*.043,.0025,-.01],[e*.021,.018,-.138]),toes=[-1,-.35,.35,1].map(f=>at([e*(.046+f*.011),.0012,.019-Math.abs(f)*.004],[e*(.022+f*.007),.014,-.168+Math.abs(f)*.003]));
    for(const toe of toes)s.tube([[...heel,.0022],[...toe,.0011]],4,stripe);
    s.sheet([[heel,heel,heel,heel],toes.map(t=>[mix(heel[0],t[0],.72),mix(heel[1],t[1],.72),mix(heel[2],t[2],.72)] as const)],()=>back);
  }
}

/** `lift` is the angle of the wings: 1 closed over the back, 0 flat, -1 pressed down. */
function butterfly(s:Sculpt,lift:number):void{
  const pale=rgb('#fff7ea'),edge=rgb('#241a14'),spot=rgb('#ffffff'),body=rgb('#2b211b'),root=rgb('#a98c6e'),turn=lift>0?lift*1.45:lift*.75,C=Math.cos(turn),S=Math.sin(turn);
  s.tube([[0,.006,.018,.0014],[0,.0065,.0145,.0026],[0,.0065,.011,.0019],[0,.007,.006,.0034],[0,.0065,0,.003],[0,.0055,-.009,.0024],[0,.004,-.019,.0008]],7,body);
  for(const e of [1,-1]){
    s.tube([[e*.0008,.008,.017,.0004],[e*.005,.0125,.027,.0003],[e*.0085,.014,.034,.0008]],4,body,{up:[1,0,0]});
    s.lump(e*.0021,.0072,.0162,.0013,.0014,.0014,edge,5,3);
    const wing=(outline:readonly (readonly [number,number])[],from:readonly [number,number],y:number,eye:readonly [number,number,number]|null,bars:boolean)=>{
      const R=7,rows=Array.from({length:R+1},(_,i)=>outline.map(([x,z]):P=>{const k=i/R,px=mix(from[0],x,k),pz=mix(from[1],z,k),r=px;return[e*(.0022+r*C),y+.007+r*S,pz];}));
      s.sheet(rows,(u,v)=>{const j=Math.round(v*(outline.length-1)),x=mix(from[0],outline[j]![0],u),z=mix(from[1],outline[j]![1],u),vein=Math.abs(Math.sin(v*Math.PI*4.5))<.13&&u>.35;
        if(eye&&Math.hypot(x-eye[0],z-eye[1])<eye[2])return edge;if(u>.99)return edge;if(u>.8)return Math.round(v*(outline.length-1))%2&&u<.9&&bars?spot:edge;if(bars&&x>.026&&z>.014&&u>.55)return edge;return blend(blend(pale,edge,vein?.32:0),root,Math.max(0,.5-u*1.8));});
    };
    wing([[.004,.004],[.018,-.002],[.03,.002],[.037,.01],[.041,.02],[.0415,.0275],[.037,.0305],[.026,.027],[.014,.02],[.003,.01]],[0,.006],.0006,[.021,.0135,.0032],true);
    wing([[.003,.004],[.016,.004],[.0265,0],[.0305,-.008],[.029,-.017],[.023,-.0235],[.0155,-.027],[.0095,-.024],[.004,-.013]],[0,-.001],0,[.0195,-.0135,.0026],false);
  }
}

/** `beat` swings the fore wings up and the hind wings down. */
function dragonfly(s:Sculpt,beat:number):void{
  const blue=rgb('#e6eef2'),black=rgb('#14181c'),chest=rgb('#a3a48c'),eye=rgb('#8c8a80'),glass=rgb('#eaf6ff'),mark=rgb('#2a2018');
  // The long tail: blue rings between black joints.
  const rings:(readonly [number,number,number,number,number])[]=[];for(let i=0;i<=16;i++){const t=i/16;rings.push([0,.012-Math.sin(t*Math.PI)*.0016,-.012-t*.052,(i%2?.0021:.0026)*(1-t*.25)+(t>.85?.0004:0),(i%2?.0021:.0025)]);}
  s.tube(rings,7,t=>Math.round(t*16)%2?black:t>.8&&t<.93?rgb('#ffffff'):blue,{sharp:true});
  for(const e of [1,-1])s.tube([[e*.001,.012,-.063,.0009],[e*.0024,.0122,-.0695,.0004]],4,black);
  s.tube([[0,.012,-.013,.003],[0,.0132,-.006,.0056,.0066],[0,.0136,.002,.0062,.0074],[0,.0128,.0085,.0044,.005],[0,.0126,.011,.002]],9,(t,a)=>Math.abs(Math.sin(a*1.5+.6))>.72?black:chest);
  s.lump(0,.0124,.0145,.0038,.0036,.0034,chest,7,4);for(const e of [1,-1])s.lump(e*.0038,.0137,.0145,.0038,.0043,.0042,(t,a)=>blend(eye,rgb('#e6f2ee'),Math.max(0,Math.cos(a))*.5),8,5);
  for(const e of [1,-1]){
    for(let i=0;i<3;i++)s.tube([[e*.003,.0085,.006-i*.004,.0007],[e*.008,.0045,.009-i*.005,.0005],[e*.0055,.001,.0095-i*.006,.0004]],4,black);
    for(const hind of [0,1]){
      const angle=(hind?-1:1)*beat*.62+.1,C=Math.cos(angle),S=Math.sin(angle),length=hind?.043:.0455,z0=hind?-.005:.0035,sweep=hind?-.0085:.0035,steps=9;
      const rows=Array.from({length:steps+1},(_,i)=>{const u=i/steps,r=.003+u*length,chord=(hind?.0135:.0112)*Math.pow(Math.sin(Math.PI*Math.min(1,.13+u*.84)),.55),z=z0+sweep*u+chord*.38;return[0,.33,.66,1].map((v):P=>[e*r*C,.0165+r*S,z-chord*v]);});
      s.sheet(rows,(u,v)=>v<.05?mark:u>.78&&u<.9&&v<.4?mark:glass,(u,v)=>v<.05?.95:u>.78&&u<.9&&v<.4?.95:.2+.12*Math.abs(Math.sin(u*28)));
    }
  }
}

/** Rest shape and three others; the shader blends between them. */
function build(shape:(s:Sculpt,which:number)=>void,glassy=false):THREE.BufferGeometry{
  const poses=[0,1,2,3].map(which=>{const s=new Sculpt(glassy);shape(s,which);return s;}),g=new THREE.BufferGeometry(),base=poses[0]!;
  if(poses.some(p=>p.position.length!==base.position.length))throw new Error('Critter poses must share their points');
  const colors=new Float32Array(base.alpha.length*4);for(let i=0;i<base.alpha.length;i++)colors.set([base.color[i*3]!,base.color[i*3+1]!,base.color[i*3+2]!,base.alpha[i]!],i*4);
  g.setAttribute('position',new THREE.Float32BufferAttribute(base.position,3));g.setAttribute('normal',new THREE.BufferAttribute(base.normals(),3));g.setAttribute('color',new THREE.BufferAttribute(colors,4));
  (['A','B','C'] as const).forEach((name,i)=>{const p=poses[i+1]!;g.setAttribute(`pose${name}`,new THREE.Float32BufferAttribute(p.position,3));if(name!=='C')g.setAttribute(`normal${name}`,new THREE.BufferAttribute(p.normals(),3));});
  g.setIndex(base.index);return g;
}
const SHAPES:Readonly<Record<CritterKind,()=>THREE.BufferGeometry>>={
  squirrel:()=>build((s,w)=>squirrel(s,w===1?1:0,w>=2?1:0,w===3?1:0)),
  crab:()=>build((s,w)=>crab(s,w===1?1:w===2?-1:0,w===3?1:0)),
  frog:()=>build((s,w)=>frog(s,w===1?1:0,w===2?1:0)),
  butterfly:()=>build((s,w)=>butterfly(s,w===1?1:w===2?-1:0)),
  dragonfly:()=>build((s,w)=>dragonfly(s,w===1?1:w===2?-1:0),true),
};
export const critterGeometry=(kind:CritterKind):THREE.BufferGeometry=>SHAPES[kind]();
/** Animals of one kind differ a little; butterflies a lot: white, brimstone, orange, blue, copper. */
const TINTS:Readonly<Record<CritterKind,readonly string[]>>={
  squirrel:['#ffffff','#e6d2c0','#a8988e'],crab:['#ffffff','#c6cbb0','#f0d2b8'],frog:['#ffffff','#e0c09a','#d6e4b0'],
  butterfly:['#ffffff','#ffe23a','#ff7a1c','#5f9bff','#ff9a3d'],dragonfly:['#5fa6d6','#7dba78','#cf6f50'],
};

function critterMaterial(glow:{value:number},clear:boolean):THREE.MeshLambertMaterial{
  const material=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,transparent:clear});withoutSnow(material);material.name=clear?'Critter wings':'Critters';
  material.onBeforeCompile=shader=>{
    shader.uniforms.critterGlow=glow;shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float critterGlow;').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*critterGlow;');
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 poseA,poseB,poseC,normalA,normalB;attribute vec3 pose;')
      .replace('#include <beginnormal_vertex>','vec3 objectNormal=normalize(normal+(normalA-normal)*pose.x+(normalB-normal)*pose.y+vec3(0.,1e-4,0.));')
      .replace('#include <begin_vertex>','vec3 transformed=position+(poseA-position)*pose.x+(poseB-position)*pose.y+(poseC-position)*pose.z;')
      .replace('#include <color_vertex>',`#include <color_vertex>\nvColor.rgb=mix(color.rgb,vColor.rgb,${clear?'step(.99,color.a)':'color.a'});`);
  };
  material.customProgramCacheKey=()=>`tideland-critters-v1${clear?'-clear':''}`;return material;
}

/** Draws the small animals: one instanced mesh per kind and one for the soft shadows under them. */
export class Critters {
  readonly root=new THREE.Group();readonly life:CritterLife;
  readonly shown={count:0,triangles:0,draws:0,kinds:{} as Partial<Record<CritterKind,number>>,milliseconds:0};
  private readonly glow={value:.1};private readonly meshes=new Map<CritterKind,THREE.InstancedMesh>();private readonly shadow:THREE.InstancedMesh;
  private readonly m=new THREE.Matrix4();private readonly up=new THREE.Vector3();private readonly ahead=new THREE.Vector3();private readonly side=new THREE.Vector3();private readonly q=new THREE.Quaternion();private readonly tilt=new THREE.Quaternion();private readonly euler=new THREE.Euler(0,0,0,'YXZ');private readonly at=new THREE.Vector3();private readonly size=new THREE.Vector3();private readonly tints=new Map<CritterKind,THREE.Color[]>();
  private reach=1;
  constructor(scene:THREE.Scene,seed:number,private readonly world:CritterWorld){
    this.life=new CritterLife(seed,world);this.root.name='Critters';const solid=critterMaterial(this.glow,false),clear=critterMaterial(this.glow,true);
    for(const kind of Object.keys(CRITTER_KINDS) as CritterKind[]){const count=CRITTER_KINDS[kind].count,geometry=critterGeometry(kind);geometry.setAttribute('pose',new THREE.InstancedBufferAttribute(new Float32Array(count*3),3).setUsage(THREE.DynamicDrawUsage));
      const mesh=this.prepare(new THREE.InstancedMesh(geometry,kind==='dragonfly'?clear:solid,count),`Critters ${kind}`);mesh.receiveShadow=true;mesh.setColorAt(0,new THREE.Color(1,1,1));this.meshes.set(kind,mesh);this.tints.set(kind,TINTS[kind].map(c=>new THREE.Color(c)));}
    const blob=new THREE.CircleGeometry(1,14);blob.rotateX(-Math.PI/2);const shade=new Float32Array(blob.getAttribute('position').count*4);for(let i=0;i<shade.length/4;i++)shade[i*4+3]=i?0:.5;blob.setAttribute('color',new THREE.BufferAttribute(shade,4));
    const dark=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});dark.name='Critter shadows';this.shadow=this.prepare(new THREE.InstancedMesh(blob,dark,CRITTER_LIMIT),'Critter shadows');
    scene.add(this.root);
  }
  private prepare(mesh:THREE.InstancedMesh,name:string):THREE.InstancedMesh{mesh.name=name;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.frustumCulled=false;mesh.castShadow=false;mesh.count=0;mesh.visible=false;mesh.raycast=()=>{};this.root.add(mesh);return mesh;}
  setQuality(quality:'low'|'medium'|'high'|'ultra'):void{this.life.setShare(quality==='low'?.5:quality==='medium'?.75:1);this.reach=quality==='low'?.65:quality==='medium'?.85:1;}
  reset():void{this.life.reset();}

  update(dt:number,view:CritterFrame,onCall?:(call:CritterCall)=>void):void{
    const started=performance.now();this.life.update(dt,view,onCall);this.glow.value=.16*view.daylight*(1-view.storm*.4)+.012;
    const s=this.shown,counts=new Map<CritterKind,number>();s.count=s.triangles=s.draws=0;s.kinds={};let shadows=0;
    for(const c of this.life.critters){
      if(!c.alive||c.size<=0)continue;const d=Math.hypot(c.x-view.x,c.z-view.z);if(d>54*this.reach)continue;
      const mesh=this.meshes.get(c.kind)!,i=counts.get(c.kind)??0;counts.set(c.kind,i+1);this.place(c);mesh.setMatrixAt(i,this.m);this.shape(c,mesh,i);const tints=this.tints.get(c.kind)!;mesh.setColorAt(i,tints[Math.floor(c.tint*tints.length*.9999)]!);
      if(c.mode!=='climb'&&c.mode!=='hide'&&c.mode!=='swim'&&d<34){const h=this.world.heightAt(c.x,c.z),high=Math.max(0,c.y-h);if(high<1.6&&!(c.kind==='dragonfly'&&h<-.02)){const wide=({squirrel:.12,crab:.105,frog:.062,butterfly:.045,dragonfly:.05})[c.kind]*(1+high*.6)*c.size;this.at.set(c.x,h+.012,c.z);this.up.set(c.nx,c.ny,c.nz);if(high>.2)this.up.set(0,1,0);this.q.setFromUnitVectors(this.side.set(0,1,0),this.up);this.size.set(wide*(1-high*.4),1,wide*(1-high*.4));if(high<1.5){this.m.compose(this.at,this.q,this.size);this.shadow.setMatrixAt(shadows++,this.m);}}}
      s.kinds[c.kind]=(s.kinds[c.kind]??0)+1;s.count++;
    }
    for(const [kind,mesh] of this.meshes){this.flush(mesh,counts.get(kind)??0);if(mesh.count){(mesh.geometry.getAttribute('pose') as THREE.InstancedBufferAttribute).needsUpdate=true;mesh.instanceColor!.needsUpdate=true;}}
    this.flush(this.shadow,shadows);s.milliseconds+=(performance.now()-started-s.milliseconds)*.02;
  }
  private flush(mesh:THREE.InstancedMesh,count:number):void{mesh.count=count;mesh.visible=count>0;if(!count)return;mesh.instanceMatrix.needsUpdate=true;this.shown.draws++;this.shown.triangles+=mesh.geometry.index!.count/3*count;}
  private place(c:Critter):void{
    this.up.set(c.nx,c.ny,c.nz);
    if(c.mode==='climb'||c.mode==='hide')this.ahead.set(0,c.pitch>1?-1:1,0);else this.ahead.set(Math.sin(c.yaw),0,Math.cos(c.yaw));
    this.side.crossVectors(this.up,this.ahead).normalize();this.ahead.crossVectors(this.side,this.up).normalize();this.m.makeBasis(this.side,this.up,this.ahead);this.q.setFromRotationMatrix(this.m);
    if(c.mode!=='climb'&&c.mode!=='hide'&&(c.pitch||c.bank)){this.euler.set(-c.pitch,0,-c.bank);this.q.multiply(this.tilt.setFromEuler(this.euler));}
    const scale=CRITTER_SCALE[c.kind]*(.92+((c.tint*7)%1)*.16)*c.size;this.m.compose(this.at.set(c.x,c.y,c.z),this.q,this.size.setScalar(scale));
  }
  /** Weights of the three shapes of the model. */
  private shape(c:Critter,mesh:THREE.InstancedMesh,i:number):void{
    let a=0,b=0,e=0;const wave=Math.sin(c.beat);
    if(c.kind==='squirrel'){const flick=c.accent>0?Math.sin(c.accent/.55*Math.PI*2)*.9:0;a=(.5+.5*wave)*c.gait*(1-c.pose);e=c.pose*flick;b=c.pose-e;}
    else if(c.kind==='crab'){a=Math.max(0,wave)*c.gait;b=Math.max(0,-wave)*c.gait;e=Math.max(c.accent>0?Math.sin(c.accent/1.1*Math.PI):0,c.mode==='dig'?c.pose:0);}
    else if(c.kind==='frog'){a=c.pose;b=c.accent>0?Math.pow(Math.abs(Math.sin(c.accent*Math.PI*2.4)),.7)*(1-c.pose):0;}
    else if(c.kind==='butterfly'){const up=c.gait>.5?wave:c.pose;a=Math.max(0,up);b=Math.max(0,-up);}
    else{a=Math.max(0,wave);b=Math.max(0,-wave);}
    (mesh.geometry.getAttribute('pose') as THREE.InstancedBufferAttribute).setXYZ(i,a,b,e);
  }
  dispose():void{this.root.removeFromParent();for(const mesh of [...this.meshes.values(),this.shadow]){mesh.geometry.dispose();(mesh.material as THREE.Material).dispose();mesh.dispose();}}
}
