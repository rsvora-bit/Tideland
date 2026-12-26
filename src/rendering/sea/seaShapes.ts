import * as THREE from 'three';
import {randomSource} from '../../world/noise';
import type {SeaKind} from '../../world/seaLife';

/** Shapes of plants and animals of the sea bed, made here: own drawing, no pictures. Every corner has a colour and `bend`, how far the swell moves it. */
type P=readonly [number,number,number];type C=readonly [number,number,number];
class Shape{
  pos:number[]=[];col:number[]=[];bend:number[]=[];index:number[]=[];
  point(p:P,c:C,b:number):number{this.pos.push(...p);this.col.push(...c);this.bend.push(b);return this.bend.length-1;}
  tri(a:number,b:number,c:number):void{this.index.push(a,b,c);}
  /** A ribbon through points, `wide` metres across at each, standing on edge along `turn`. */
  ribbon(line:readonly P[],wide:(t:number)=>number,turn:number,color:(t:number)=>C,bend:(t:number,p:P)=>number,wave=0):void{
    let last:[number,number]|null=null;line.forEach((p,i)=>{const t=i/(line.length-1),w=wide(t)/2,r=turn+Math.sin(i*1.9)*wave,cx=Math.cos(r)*w,cz=Math.sin(r)*w,c=color(t),b=bend(t,p),l=this.point([p[0]-cx,p[1],p[2]-cz],c,b),q=this.point([p[0]+cx,p[1],p[2]+cz],[c[0]*.86,c[1]*.86,c[2]*.86],b);if(last){this.tri(last[0],last[1],q);this.tri(last[0],q,l);}last=[l,q];});
  }
  tube(line:readonly P[],radius:(t:number)=>number,color:(t:number,k:number)=>C,bend:(t:number,p:P)=>number,sides=6):void{
    let last:number[]|null=null;line.forEach((p,i)=>{const t=i/(line.length-1),r=radius(t),ring=Array.from({length:sides},(_,k)=>{const a=k/sides*Math.PI*2;return this.point([p[0]+Math.cos(a)*r,p[1],p[2]+Math.sin(a)*r],color(t,k),bend(t,p));});if(last)for(let k=0;k<sides;k++){const n=(k+1)%sides;this.tri(last[k]!,ring[k]!,ring[n]!);this.tri(last[k]!,ring[n]!,last[n]!);}last=ring;});
  }
  dome(at:P,rx:number,ry:number,color:(t:number)=>C,sides=8,rings=3,bump=0,seed=1):void{const rand=randomSource(seed);let last:number[]|null=null;for(let j=0;j<=rings;j++){const e=j/rings*Math.PI/2,ring=Array.from({length:sides},(_,k)=>{const a=k/sides*Math.PI*2,m=1+(rand()-.5)*bump;return this.point([at[0]+Math.cos(a)*Math.cos(e)*rx*m,at[1]+Math.sin(e)*ry*m,at[2]+Math.sin(a)*Math.cos(e)*rx*m],color(j/rings),0);});if(last)for(let k=0;k<sides;k++){const n=(k+1)%sides;this.tri(last[k]!,ring[k]!,ring[n]!);this.tri(last[k]!,ring[n]!,last[n]!);}last=ring;}}
  build():THREE.BufferGeometry{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(this.col,3));g.setAttribute('bend',new THREE.Float32BufferAttribute(this.bend,1));g.setIndex(this.index);g.computeVertexNormals();return g;}
}
const mix=(a:C,b:C,t:number):C=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
function grass(lod:number):THREE.BufferGeometry{
  const s=new Shape(),r=randomSource(11),n=lod?7:17;for(let k=0;k<n;k++){const a=r()*6.283,d=Math.sqrt(r())*.34,h=.55+r()*.45,lean=.10+r()*.28,x=Math.cos(a)*d,z=Math.sin(a)*d,dir=r()*6.283,steps=lod?2:4,line=Array.from({length:steps+1},(_,i)=>{const t=i/steps;return[x+Math.cos(dir)*lean*t*t,h*t*(1-.08*t),z+Math.sin(dir)*lean*t*t] as P;}),pale=r();
    s.ribbon(line,t=>(lod?.034:.021)*(1-t*t*.75),dir+1.2,t=>mix([.035,.075,.022],mix([.16,.27,.06],[.24,.30,.09],pale),t),t=>t*t*h*.5);}return s.build();
}
/** One plant of kelp a metre high; it is stretched to its own height. Bare stipes below, long strap leaves that hang and stream above. */
function kelp(lod:number):THREE.BufferGeometry{
  const s=new Shape(),r=randomSource(23),stems=lod?3:5;for(let k=0;k<stems;k++){const a=k/stems*6.283+r(),x=Math.cos(a)*.16*(.4+r()),z=Math.sin(a)*.16*(.4+r()),top=.58+r()*.42,sway=r()*6.283,at=(t:number):P=>[x*(1+t*.8)+Math.sin(t*4+sway)*.09*t,t*top,z*(1+t*.8)+Math.cos(t*3.3+sway)*.09*t];
    s.tube(Array.from({length:lod?4:8},(_,i)=>at(i/(lod?3:7))),t=>.017*(1-t*.55),t=>mix([.055,.043,.018],[.13,.105,.035],t),(_,p)=>p[1]*p[1]*1.6,lod?3:5);
    const blades=lod?6:15;for(let b=0;b<blades;b++){const t=.24+.76*Math.pow(b/blades,.8),p=at(t),yaw=b*2.4+sway,l=(.24+r()*.30)*(1.15-t*.35),steps=lod?2:5,tone=r(),drop=.20+r()*.26,curl=(r()-.5)*1.3;s.ribbon(Array.from({length:steps+1},(_,i)=>{const q=i/steps,y=yaw+curl*q;return[p[0]+Math.cos(y)*l*Math.pow(q,.72),p[1]+.055*Math.sin(q*3)-drop*q*q*.62,p[2]+Math.sin(y)*l*Math.pow(q,.72)] as P;}),q=>.085*Math.pow(Math.sin(Math.min(1,q*.93+.07)*Math.PI),.7),yaw+Math.PI/2+.5*Math.sin(b),q=>mix(mix([.070,.055,.017],[.125,.110,.030],tone),[.205,.165,.050],q),(q,v)=>Math.max(0,v[1])*Math.max(0,v[1])*1.6+q*.30,.55);}}
  return s.build();
}
function wrack():THREE.BufferGeometry{
  const s=new Shape(),r=randomSource(37);const branch=(p:P,yaw:number,up:number,l:number,deep:number)=>{const q:P=[p[0]+Math.cos(yaw)*l,p[1]+up*l,p[2]+Math.sin(yaw)*l],m:P=[(p[0]+q[0])/2,(p[1]+q[1])/2+.02,(p[2]+q[2])/2],h=(v:P)=>Math.max(0,v[1])*.5;s.ribbon([p,m,q],t=>.052+.02*t,yaw+1.57,t=>mix([.10,.075,.022],[.27,.20,.055],(2-deep+t)/3),(_,v)=>h(v));if(!deep){s.dome([q[0],q[1]-.012,q[2]],.026,.03,()=>[.34,.27,.08],5,2);return;}branch(q,yaw+.45+r()*.3,up*.75+.2,l*.8,deep-1);branch(q,yaw-.45-r()*.3,up*.75+.2,l*.8,deep-1);};
  for(let k=0;k<8;k++)branch([0,0,0],k/8*6.283+r()*.5,.55+r()*.9,.15+r()*.05,2);return s.build();
}
/** Cold water coral: a flat net of branches across the current. */
function fan():THREE.BufferGeometry{
  const s=new Shape(),r=randomSource(41);const grow=(p:P,a:number,l:number,w:number,deep:number)=>{const q:P=[p[0]+Math.sin(a)*l,p[1]+Math.cos(a)*l,p[2]+(r()-.5)*.05];s.tube([p,q],t=>w*(1-t*.3),t=>mix([.40,.10,.075],[.74,.27,.17],Math.min(1,(4-deep+t)/4)),(_,v)=>v[1]*.12,deep>2?5:3);if(!deep)return;const n=deep>1?3:2;for(let k=0;k<n;k++)grow(q,a+(k-(n-1)/2)*(.62+r()*.2),l*(.68+r()*.2),w*.68,deep-1);};
  grow([0,-.04,0],0,.26,.03,4);return s.build();
}
function sponge():THREE.BufferGeometry{const s=new Shape(),r=randomSource(53);for(let k=0;k<7;k++){const a=k*2.4,d=.05+k*.034,h=.26+r()*.42,w=.055+r()*.035,x=Math.cos(a)*d,z=Math.sin(a)*d,tone=mix([.46,.34,.15],[.55,.44,.24],r());s.tube([[x,-.05,z],[x*1.15,h*.5,z*1.15],[x*1.3,h,z*1.3],[x*1.3,h*.97,z*1.3],[x*1.25,h*.72,z*1.25]],t=>t<.3?w*.8:t<.6?w*1.06:t<.8?w*1.12:w*.62,(t,i)=>mix(tone,[.14,.08,.03],t>.8?.95:(i%2)*.16+(1-t)*.2),()=>0,8);}return s.build();}
function anemone():THREE.BufferGeometry{const s=new Shape(),r=randomSource(61);for(let q=0;q<3;q++){const cx=[0,.24,-.12][q]!,cz=[0,.10,.25][q]!,m=[1,.7,.55][q]!;s.tube([[cx,-.03,cz],[cx,.09*m,cz],[cx,.17*m,cz],[cx,.18*m,cz]],t=>(t<.1?.10:t<.9?.075:.02)*m,t=>mix([.33,.11,.09],[.62,.26,.18],t),()=>0,8);for(let k=0;k<22;k++){const a=k*2.4,d=(.03+(k%3)*.022)*m,l=(.13+r()*.06)*m,out=.45+(k%3)*.35;s.ribbon([[cx+Math.cos(a)*d,.17*m,cz+Math.sin(a)*d],[cx+Math.cos(a)*(d+l*out*.5),.17*m+l*.75,cz+Math.sin(a)*(d+l*out*.5)],[cx+Math.cos(a)*(d+l*out),.17*m+l*.95,cz+Math.sin(a)*(d+l*out)]],t=>.017*m*(1-t*.6),a+1.57,t=>mix([.72,.40,.28],[.95,.82,.66],t),t=>t*.07);}}return s.build();}
function urchin():THREE.BufferGeometry{const s=new Shape(),r=randomSource(71);s.dome([0,-.02,0],.10,.10,t=>mix([.07,.03,.06],[.17,.07,.13],t),9,3);for(let k=0;k<70;k++){const e=Math.acos(1-(k+.5)/70),a=k*2.39996,x=Math.sin(e)*Math.cos(a),y=Math.cos(e),z=Math.sin(e)*Math.sin(a),l=.07+r()*.05;s.ribbon([[x*.085,y*.085,z*.085],[x*(.1+l),y*(.1+l),z*(.1+l)]],t=>.010*(1-t*.9),a+1.57,t=>mix([.12,.05,.10],[.33,.16,.27],t),()=>0);}return s.build();}
function star():THREE.BufferGeometry{const s=new Shape(),top=s.point([0,.045,0],[.72,.27,.09],0),ring:number[]=[],ridge:number[]=[];for(let k=0;k<10;k++){const a=k/10*Math.PI*2,out=k%2===0,d=out?.19:.055;ring.push(s.point([Math.cos(a)*d,.004,Math.sin(a)*d],out?[.80,.40,.17]:[.52,.17,.06],0));ridge.push(s.point([Math.cos(a)*d*.55,out?.034:.024,Math.sin(a)*d*.55],[.76,.31,.11],0));}for(let k=0;k<10;k++){const n=(k+1)%10;s.tri(top,ridge[n]!,ridge[k]!);s.tri(ridge[k]!,ridge[n]!,ring[n]!);s.tri(ridge[k]!,ring[n]!,ring[k]!);}return s.build();}
function shell():THREE.BufferGeometry{const s=new Shape();for(let q=0;q<3;q++){const x=[0,.13,-.09][q]!,z=[0,.06,.12][q]!,m=[1,.7,.55][q]!,hinge=s.point([x-.05*m,.012,z],[.55,.47,.38],0),rim:number[]=[],mid:number[]=[];for(let k=0;k<=8;k++){const a=(k/8-.5)*2.5,g=k%2?.92:1,c:C=k%2?[.63,.54,.44]:[.80,.74,.64];rim.push(s.point([x+Math.cos(a)*.075*m*g,.003,z+Math.sin(a)*.075*m*g],c,0));mid.push(s.point([x+Math.cos(a)*.036*m-.012*m,.030*m,z+Math.sin(a)*.042*m],c,0));}for(let k=0;k<8;k++){s.tri(hinge,mid[k+1]!,mid[k]!);s.tri(mid[k]!,mid[k+1]!,rim[k+1]!);s.tri(mid[k]!,rim[k+1]!,rim[k]!);}}return s.build();}
/** Boulders with broken faces: a ball cut by planes, then roughened. */
export function boulder(kind:number,detail:number):THREE.BufferGeometry{
  const g=new THREE.IcosahedronGeometry(1,detail),p=g.getAttribute('position') as THREE.BufferAttribute,r=randomSource(90+kind*17),cuts=Array.from({length:9+kind},()=>({n:new THREE.Vector3(r()*2-1,r()*1.5-.4,r()*2-1).normalize(),d:.60+r()*.28})),v=new THREE.Vector3(),f=[r()*9,r()*9,r()*9];
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);for(const c of cuts){const over=v.dot(c.n)-c.d;if(over>0)v.addScaledVector(c.n,-over*.93);}const w=Math.sin(v.x*5.1+f[0]!)*Math.sin(v.y*6.3+f[1]!)*Math.sin(v.z*4.7+f[2]!)*.055+Math.sin(v.x*13+v.z*9+f[1]!)*.018-Math.pow(Math.abs(Math.sin(v.y*8.5+v.x*3.1+f[2]!)),9)*.035+Math.sin(v.x*23+f[0]!)*Math.sin(v.y*19+f[1]!)*Math.sin(v.z*27)*.016;v.multiplyScalar(1+w);v.x*=1.12+kind*.12;p.setXYZ(i,v.x,v.y,v.z);}
  // Shared normals, a little pale growth on top and dark cracks below.
  g.computeVertexNormals();const n=g.getAttribute('normal') as THREE.BufferAttribute,sum=new Map<string,THREE.Vector3>(),key=(i:number)=>`${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;for(let i=0;i<p.count;i++){const s=sum.get(key(i))??new THREE.Vector3();s.add(v.fromBufferAttribute(n,i));sum.set(key(i),s);}for(let i=0;i<p.count;i++){v.copy(sum.get(key(i))!).normalize();n.setXYZ(i,v.x,v.y,v.z);}
  const col=new Float32Array(p.count*3);for(let i=0;i<p.count;i++){const y=n.getY(i),m=.72+.28*Math.sin(p.getX(i)*7+p.getZ(i)*5),t=.62+.38*Math.max(0,y);col[i*3]=t*(.92+.08*m);col[i*3+1]=t*(.94+.10*m*Math.max(0,y));col[i*3+2]=t*.92;}g.setAttribute('color',new THREE.BufferAttribute(col,3));return g;
}
/** Corners for the solid of a boulder. */
export const boulderHull=(kind:number):Float32Array=>new Float32Array(boulder(kind,1).getAttribute('position').array);
export function seaShape(kind:SeaKind,lod:number):THREE.BufferGeometry{switch(kind){case 'grass':return grass(lod);case 'kelp':return kelp(lod);case 'wrack':return wrack();case 'fan':return fan();case 'sponge':return sponge();case 'anemone':return anemone();case 'urchin':return urchin();case 'star':return star();case 'shell':return shell();default:return boulder(Number(kind.slice(7)),lod?2:7);}}
