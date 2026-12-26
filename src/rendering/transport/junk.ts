import * as THREE from 'three';
import {frame,within,type Kit} from './kit';

/** Abandoned things beside the roads. Every one is built here from plain shapes; none copies a real product. */
type Rand=()=>number;type M=THREE.Matrix4;
const V=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z),PAINT:readonly (readonly [number,number,number])[]=[[.42,.16,.11],[.20,.29,.31],[.46,.42,.30],[.25,.31,.20],[.50,.49,.45],[.16,.20,.29]];
const RUST=[.36,.38,.40] as const;
const DARK=[.10,.10,.10] as const,RUBBER=[.16,.16,.16] as const;
function wheel(kit:Kit,m:M,r=.32,w=.2):void{const at=(x:number)=>within(m,x,0,0,0,0,-Math.PI/2);kit.tube('plastic',at(-w/2),r*.93,r,w*.25,14,RUBBER);kit.tube('plastic',at(-w/4),r,r,w*.5,14,RUBBER,false);kit.tube('plastic',at(w/4),r,r*.93,w*.25,14,RUBBER);kit.tube('rust',at(-w/2-.012),r*.58,r*.58,w+.024,10,[.36,.38,.40]);}
export function tyre(kit:Kit,m:M,r=.33,w=.2):void{const ring=(rad:number,y:number)=>Array.from({length:14},(_,i)=>V(Math.cos(-i/14*Math.PI*2)*rad,y,Math.sin(-i/14*Math.PI*2)*rad).applyMatrix4(m));const p=[ring(r*.6,w*.12),ring(r*.72,0),ring(r*.95,.01),ring(r,w*.25),ring(r,w*.75),ring(r*.95,w-.01),ring(r*.72,w),ring(r*.6,w*.88)];kit.loft('plastic',[...p,p[0]!],true,RUBBER);}
/** A car left long ago: body on its rims or tyres, glass gone, doors rusting. */
export function car(kit:Kit,at:M,rand:Rand,kind:'saloon'|'van'|'pickup'):void{
  const tint=PAINT[Math.floor(rand()*PAINT.length)]!,burnt=rand()<.3,skin=burnt?'rust':'enamel',colour=burnt?[.34,.34,.35] as const:tint,gone=[rand()<.35,rand()<.35,rand()<.35,rand()<.35],long=kind==='van'?4.7:4.35,sag=.2+rand()*.06;
  const sink=gone.map(v=>v?-.17:0),m=within(at,0,sag+(sink[0]!+sink[1]!+sink[2]!+sink[3]!)/4,0,0,((sink[0]!+sink[1]!)-(sink[2]!+sink[3]!))/5.4,((sink[1]!+sink[3]!)-(sink[0]!+sink[2]!))/3.2);
  const ring=(z:number,half:number,low:number,high:number)=>[V(-half*.94,low,z),V(-half,low+.16,z),V(-half,high-.10,z),V(-half*.90,high,z),V(half*.90,high,z),V(half,high-.10,z),V(half,low+.16,z),V(half*.94,low,z)].map(p=>p.applyMatrix4(m));
  const nose=long/2,hood=kind==='van'?.98:.86,rear=kind==='pickup'?.72:kind==='van'?.98:.90,body=[ring(-nose,.70,.24,rear-.14),ring(-nose+.12,.82,.16,rear),ring(-nose*.45,.86,.14,rear+.02),ring(nose*.32,.86,.14,hood+.05),ring(nose-.35,.83,.16,hood-.06),ring(nose-.05,.74,.24,hood-.20)];
  kit.loft(skin,[...body].reverse(),true,colour);kit.quad(skin,[body[0]![7]!,body[0]![0]!,body[0]![3]!,body[0]![4]!],colour);kit.quad(skin,[body[5]![0]!,body[5]![7]!,body[5]![4]!,body[5]![3]!],colour);/* rounded flanks of both ends */for(const [r,k] of [[0,[0,1,2,3]],[0,[4,5,6,7]],[5,[3,2,1,0]],[5,[7,6,5,4]]] as const){const [a,b,c,d]=k.map(i=>body[r]![i]!);kit.quad(skin,[a!,b!,c!,d!],colour);}
  // Cabin: posts and a roof round a dark inside.
  const cab=kind==='van'?[-nose+.25,nose*.52,1.0,1.92]:kind==='pickup'?[-.35,nose*.42,.88,1.44]:[-nose*.62,nose*.42,.90,1.42],[z0,z1,y0,y1]=cab as [number,number,number,number],rake=kind==='van'?.22:.42,corners=[[-.78,z0,.05],[.78,z0,.05],[-.78,z1,-rake],[.78,z1,-rake]] as const;
  const top=corners.map(([x,z,back])=>V(x*.84,y1,z+(back<0?back:rake*(kind==='saloon'?.9:.15))).applyMatrix4(m)),base=corners.map(([x,z])=>V(x,y0,z).applyMatrix4(m));
  const post=(p:THREE.Vector3,q:THREE.Vector3,w=.07)=>{const d=q.clone().sub(p),l=d.length(),k=new THREE.Matrix4().compose(p,new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()),V(1,1,1));kit.tube(skin,k,w*.7,w*.6,l,5,colour,false);};for(let i=0;i<4;i++)post(base[i]!,top[i]!);
  for(const s of [0,1]){const p=base[s]!.clone().lerp(base[s+2]!,.5),q=top[s]!.clone().lerp(top[s+2]!,.45);post(p,q,.06);}
  const up=V(0,.06,0).transformDirection(m).multiplyScalar(.05),lid=top.map(p=>p.clone().add(up));kit.quad(skin,[lid[0]!,lid[2]!,lid[3]!,lid[1]!],colour);kit.quad('plastic',[top[0]!,top[1]!,top[3]!,top[2]!],DARK);for(const [i,j] of [[0,1],[1,3],[3,2],[2,0]] as const)kit.quad(skin,[top[j]!,top[i]!,lid[i]!,lid[j]!],colour);
  if(kind==='van')for(const s of [0,1]){const o=s?1:-1,p0=base[s]!,p1=base[s]!.clone().lerp(base[s+2]!,.55),q0=top[s]!,q1=top[s]!.clone().lerp(top[s+2]!,.5),face=[p0,p1,q1,q0];kit.quad(skin,o>0?[p1,p0,q0,q1]:face,colour);kit.quad('plastic',o>0?face:[p1,p0,q0,q1],DARK);}
  // Floor of the cabin, seats and wheel.
  kit.box('plastic',within(m,0,(kind==='van'?.72:.62),(z0+z1)/2),[1.5,.05,z1-z0],DARK);for(const x of [-.36,.36]){kit.box('canvas',within(m,x,.80,z1-1.05),[.5,.16,.5],[.30,.26,.22]);kit.box('canvas',within(m,x,1.08,z1-1.32,0,-.18),[.48,.56,.13],[.30,.26,.22]);}
  if(kind==='pickup'){kit.box('rust',within(m,0,.74,-nose*.60),[1.5,.04,nose*.72],[.30,.30,.30]);for(const x of [-.80,.80])kit.box(skin,within(m,x,.86,-nose*.60),[.07,.34,nose*.74],colour);kit.box(skin,within(m,0,.86,-nose+.16),[1.55,.34,.06],colour);}
  for(const [i,[x,z]] of [[-.78,1],[.78,1],[-.78,-1],[.78,-1]].entries()){const w=within(m,x!,.31-sag-(sink[i]??0)*.2,z!*nose*.60);kit.tube('plastic',within(w,x!>0?-.03:.03,.02,0,0,0,x!>0?-Math.PI/2:Math.PI/2),.39,.39,.13,14,[.05,.05,.05]);if(gone[i])kit.tube('rust',within(w,0,0,0,0,0,-Math.PI/2),.13,.13,.1,8,RUST);else wheel(kit,within(w,x!>0?.02:-.02,0,0));}
  for(const x of [-.58,.58]){kit.tube('glass',within(m,x,hood-.31,nose-.06,0,Math.PI/2),.10,.10,.05,10);kit.box('enamel',within(m,x,rear-.22,-nose+.03),[.26,.13,.05],[.34,.05,.04]);}
  kit.box('steel',within(m,0,.34,nose+.02),[1.62,.15,.10],[.6,.6,.6]);if(rand()<.6)kit.box('steel',within(m,0,.34,-nose-.02),[1.62,.15,.10],[.6,.6,.6]);
  if(kind!=='van'&&rand()<.5)/* open bonnet */kit.box(skin,within(m,0,hood+.34,nose*.42,0,-.95),[1.5,.035,1.05],colour);
  kit.solid(within(m,0,.52,0),[1.74,.82,long]);kit.solid(within(m,0,(y0+y1)/2,(z0+z1)/2-(kind==='van'?.05:.1)),[1.5,y1-y0,(z1-z0)*.82]);
}
export function tyres(kit:Kit,at:M,rand:Rand):void{for(let i=0,n=3+Math.floor(rand()*3);i<n;i++)tyre(kit,within(at,(rand()-.5)*.1,i*.2,(rand()-.5)*.1,rand()*3));kit.solid(within(at,0,.4,0),[.6,.8,.6]);for(let i=0;i<2;i++)tyre(kit,within(at,.75+rand()*.4,i*.02,(i-.5)*1.1,rand()*3,(rand()-.5)*.12));}
export function pallet(kit:Kit,at:M,rand:Rand):void{for(let i=0;i<7;i++)if(rand()>.12)kit.box('wood',within(at,0,.125,-.5+i*.167),[1.2,.022,.11]);for(const x of [-.54,0,.54])kit.box('wood',within(at,x,.06,0),[.10,.09,1.1]);for(const z of [-.5,0,.5])kit.box('wood',within(at,0,.012,z),[1.2,.022,.10]);}
export function pallets(kit:Kit,at:M,rand:Rand):void{const n=2+Math.floor(rand()*4);for(let i=0;i<n;i++)pallet(kit,within(at,(rand()-.5)*.08,i*.142,(rand()-.5)*.08,(rand()-.5)*.14),rand);kit.solid(within(at,0,n*.071,0),[1.2,n*.142,1.1]);pallet(kit,within(at,1.0,.03,.2,1.5,0,-1.15),rand);}
export function appliance(kit:Kit,at:M,rand:Rand):void{
  if(rand()<.5){/* cold box, door ajar */const lying=rand()<.4,m=lying?within(at,0,.32,0,0,0,Math.PI/2).multiply(frame(0,-.8,0)):within(at,0,0,0,0,.03,.04);kit.box('enamel',within(m,0,.8,0),[.62,1.6,.60],[.52,.52,.47],[1]);kit.box('plastic',within(m,0,.8,.02),[.54,1.5,.52],[.32,.33,.32]);const d=within(m,-.31,.8,.31,-1.1);kit.box('enamel',within(d,.31,0,0),[.62,1.58,.06],[.52,.52,.47]);kit.box('steel',within(d,.54,.1,.05),[.03,.4,.04]);for(const y of [.4,.8,1.15])kit.box('steel',within(m,0,y,.30),[.52,.015,.04]);kit.solid(within(m,0,.8,0),[.62,1.6,.6]);}
  else{/* washing drum */const m=within(at,0,.42,0,0,.06*(rand()-.5),.12*(rand()-.5));kit.box('enamel',m,[.6,.84,.56],[.55,.55,.52]);kit.tube('steel',within(m,0,-.04,.27,0,Math.PI/2),.20,.20,.04,16);kit.tube('plastic',within(m,0,-.04,.29,0,Math.PI/2),.15,.15,.03,16,[.08,.08,.09]);kit.box('plastic',within(m,0,.34,.285),[.56,.11,.02],[.2,.2,.2]);kit.solid(m,[.6,.84,.56]);}
}
/** Low heap of bent sheets, pipes, beams and a drum. */
export function heap(kit:Kit,at:M,rand:Rand):void{
  const pieces=14+Math.floor(rand()*8);for(let i=0;i<pieces;i++){const r=Math.sqrt(rand())*1.35,t=rand()*Math.PI*2,y=.10+(1.35-r)*.42*rand(),m=within(at,Math.cos(t)*r,y,Math.sin(t)*r,rand()*6.3,(rand()-.5)*1.1,(rand()-.5)*1.1),k=rand();
    if(k<.42){const w=.5+rand()*.7,l=.6+rand()*.8,rings=Array.from({length:7},(_,j)=>[0,1].map(e=>V((e-.5)*w,Math.sin(j*1.9)*.035,(j/6-.5)*l).applyMatrix4(m)));kit.loft('sheet',rings,false,[.85,.8,.75]);}
    else if(k<.7)kit.tube(rand()<.5?'rust':'steel',within(m,0,0,0,0,Math.PI/2),.035+rand()*.03,.035+rand()*.03,.8+rand()*1.1,7,RUST);
    else if(k<.9)kit.box('rust',m,[.09,.12,.9+rand()*.9],RUST);else kit.box('enamel',m,[.7,.05,.8],PAINT[Math.floor(rand()*6)]!);}
  const drum=within(at,.5,.27,-.35,rand()*3,0,Math.PI/2);kit.tube('rust',drum,.28,.27,.82,14,RUST);for(const y of [.27,.55])kit.tube('rust',within(drum,0,y,0),.292,.292,.03,14,[.30,.32,.34],false);tyre(kit,within(at,-.8,.02,.6,0,.1));
  kit.solid(within(at,0,.3,0),[1.9,.6,1.7]);
}
