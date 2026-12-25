import {caveColumn,spaceIn,type Cave} from '../../world/caves';

/** Rock of one cave as a skin of small faces: `inside` is lit by the lamps and the daylight of the mouth, `outside` by the sun. */
export interface CaveSkin{positions:Float32Array;normals:Float32Array;inside:number[];outside:number[];/** Metres from the open air at each corner. */reach:Float32Array}
const CELL=.55,SURE=3;
const wave=(x:number,y:number,z:number)=>Math.sin(x*1.31+Math.sin(z*.73)*1.2)*Math.sin(y*1.57+x*.41)*.5+Math.sin(z*1.87+y*.93)*Math.sin(x*2.31-z*.6)*.3+Math.sin(x*4.1+z*2.7)*Math.sin(y*3.7-z*1.9)*.2;
/** Works out the rock as a field on a grid and joins the places where it turns into air (surface nets): passages meet without seams. */
export function caveSkin(cave:Cave,heightAt:(x:number,z:number)=>number):CaveSkin{
  const {mouth}=cave,s=Math.sin(mouth.out),c=Math.cos(mouth.out),mine=cave.kind==='mine',front=cave.runs[0]!.find(p=>p.reach>=0)!,all=cave.runs.flat();
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,z0=Infinity,z1=-Infinity;for(const p of all){x0=Math.min(x0,p.x-p.half-3);x1=Math.max(x1,p.x+p.half+3);z0=Math.min(z0,p.z-p.half-3);z1=Math.max(z1,p.z+p.half+3);y0=Math.min(y0,p.y-1.6);y1=Math.max(y1,p.y+p.top+2.2);}
  x0=Math.min(x0,mouth.x-11);x1=Math.max(x1,mouth.x+11);z0=Math.min(z0,mouth.z-11);z1=Math.max(z1,mouth.z+11);y1=Math.max(y1,mouth.y+front.top+4.2);
  const nx=Math.ceil((x1-x0)/CELL)+1,ny=Math.ceil((y1-y0)/CELL)+1,nz=Math.ceil((z1-z0)/CELL)+1,field=new Float32Array(nx*ny*nz),at=(i:number,j:number,k:number)=>(k*nx+i)*ny+j,/* columns with rock of their own and two round them; everywhere else lies the plain hill */own=new Uint8Array(nx*nz);
  const long=cave.collar/2+.45,wide=front.half+2.5,tall=front.top+1.9;
  /** The outcrop over the entrance: a rounded block with an uneven face. */
  const block=(x:number,y:number,z:number)=>{const px=x-mouth.x,pz=z-mouth.z,ahead=px*s+pz*c+cave.collar/2-.35,side=px*c-pz*s,back=Math.max(0,-ahead)/cave.collar,r=2.1,qx=Math.abs(side)-wide+back*.8+r,qy=Math.abs(y-mouth.y-tall/2+1.5+side*.16)-tall/2-1.5+back*.6+r,qz=Math.abs(ahead)-long+r;return Math.hypot(Math.max(qx,0),Math.max(qy,0),Math.max(qz,0))+Math.min(0,Math.max(qx,qy,qz))-r+wave(x*.52+5,y*.5,z*.52)*1.05+wave(x*1.3,y*1.2+3,z*1.3)*.22-.35;};
  const hollow=(x:number,y:number,z:number,v=spaceIn(caveColumn(cave,x,z),y))=>{const up=y-v.floor,rough=(mine?.16:.42)*Math.min(1,Math.max(0,up/.9));return v.gap+wave(x,y,z)*rough+(up<.9?wave(x*.6,0,z*.6)*.05:0);};
  const bore=(x:number,y:number,z:number,v?:ReturnType<typeof spaceIn>)=>{const px=x-mouth.x,pz=z-mouth.z;return px*s+pz*c>2.6?1:hollow(x,y,z,v);},cuts:ReturnType<typeof caveColumn>=[];
  const kind=new Uint8Array(nx*nz);for(let k=0;k<nz;k++)for(let i=0;i<nx;i++){const x=x0+i*CELL,z=z0+k*CELL;let what=Math.hypot(x-mouth.x,z-mouth.z)<12?1:0;for(const p of all){const dx=p.x-x,dz=p.z-z,r=p.half+2.4;if(dx<r&&dx>-r&&dz<r&&dz>-r&&Math.hypot(dx,dz)<r){what|=2;break;}}
    kind[k*nx+i]=what;if(what)for(let q=Math.max(0,k-3);q<=Math.min(nz-1,k+2);q++)own.fill(1,q*nx+Math.max(0,i-3),q*nx+Math.min(nx-1,i+2)+1);}
  /* a square is worked out from its four corners */const corners=(k:number,i:number)=>own[k*nx+i]||i&&own[k*nx+i-1]||k&&own[(k-1)*nx+i]||i&&k&&own[(k-1)*nx+i-1];
  for(let k=0;k<nz;k++)for(let i=0;i<nx;i++){if(!corners(k,i))continue;const x=x0+i*CELL,z=z0+k*CELL,h=heightAt(x,z)-.09,near=!!(kind[k*nx+i]!&1),deep=!!(kind[k*nx+i]!&2);if(deep)caveColumn(cave,x,z,cuts);
    for(let j=0;j<ny;j++){const y=y0+j*CELL;let v=y-h;/* high above or deep inside nothing can turn the sign: no need to know more */if(near&&v>-SURE&&!(v>0&&y-mouth.y>tall+SURE))v=Math.min(v,block(x,y,z));if(deep&&v<SURE){const space=spaceIn(cuts,y);if(space.gap<SURE)v=Math.max(v,-bore(x,y,z,space));}field[at(i,j,k)]=v;}}
  const positions:number[]=[],reach:number[]=[],part:number[]=[],corner=new Int32Array(nx*ny*nz).fill(-1),hole=(x:number,z:number)=>{const px=x-mouth.x,pz=z-mouth.z,ahead=px*s+pz*c;return ahead<4.5&&ahead>-cave.collar-4&&Math.abs(px*c-pz*s)<6.6;};
  for(let k=0;k<nz-1;k++)for(let i=0;i<nx-1;i++)if(own[k*nx+i])for(let j=0;j<ny-1;j++){let solid=0,n=0,sx=0,sy=0,sz=0;for(let q=0;q<8;q++)if(field[at(i+(q&1),j+(q>>1&1),k+(q>>2&1))]!<0)solid++;if(!solid||solid===8)continue;
      for(let q=0;q<8;q++)for(const b of [1,2,4]){if(q&b)continue;const u=field[at(i+(q&1),j+(q>>1&1),k+(q>>2&1))]!,o=q|b,w=field[at(i+(o&1),j+(o>>1&1),k+(o>>2&1))]!;if(u<0===w<0)continue;const t=u/(u-w);sx+=(q&1)+(b===1?t:0);sy+=(q>>1&1)+(b===2?t:0);sz+=(q>>2&1)+(b===4?t:0);n++;}
      const x=x0+(i+sx/n)*CELL,y=y0+(j+sy/n)*CELL,z=z0+(k+sz/n)*CELL,space=spaceIn(caveColumn(cave,x,z,cuts),y),ground=heightAt(x,z)-.09;corner[at(i,j,k)]=positions.length/3;positions.push(x,y,z);reach.push(space.reach);
      // 1 inside, 2 rock in the open, 0 the plain hill, which the terrain already draws.
      part.push(space.gap<.62&&space.reach>.7&&bore(x,y,z,space)<.5?1:Math.abs(y-ground)>.3&&y>ground-.7||hole(x,z)?2:0);}
  const inside:number[]=[],outside:number[]=[],normals=new Float32Array(positions.length),face=(a:number,b:number,c1:number,d:number,flip:boolean)=>{const q=flip?[a,d,c1,b]:[a,b,c1,d],kinds=q.map(v=>part[v]!);if(kinds.every(v=>v===0))return;const list=kinds.filter(v=>v===1).length>=3?inside:outside;for(const [u,v,w] of [[q[0]!,q[1]!,q[2]!],[q[0]!,q[2]!,q[3]!]] as const){const [ax,ay,az]=[positions[u*3]!,positions[u*3+1]!,positions[u*3+2]!],bx=positions[v*3]!-ax,by=positions[v*3+1]!-ay,bz=positions[v*3+2]!-az,cx=positions[w*3]!-ax,cy=positions[w*3+1]!-ay,cz=positions[w*3+2]!-az,m=[by*cz-bz*cy,bz*cx-bx*cz,bx*cy-by*cx] as const;for(const e of [u,v,w])for(let r=0;r<3;r++)normals[e*3+r]!+=m[r]!;list.push(u,v,w);}};
  for(let k=1;k<nz-1;k++)for(let i=1;i<nx-1;i++)if(own[k*nx+i]&&own[k*nx+i-1]&&own[(k-1)*nx+i]&&own[(k-1)*nx+i-1])for(let j=1;j<ny-1;j++){const v=field[at(i,j,k)]!<0,C=(a:number,b:number,d:number)=>corner[at(a,b,d)]!;
      if(v!==field[at(i+1,j,k)]!<0)face(C(i,j-1,k-1),C(i,j,k-1),C(i,j,k),C(i,j-1,k),!v);if(v!==field[at(i,j+1,k)]!<0)face(C(i-1,j,k-1),C(i-1,j,k),C(i,j,k),C(i,j,k-1),!v);if(v!==field[at(i,j,k+1)]!<0)face(C(i-1,j-1,k),C(i,j-1,k),C(i,j,k),C(i-1,j,k),!v);}
  for(let i=0;i<normals.length;i+=3){const l=Math.hypot(normals[i]!,normals[i+1]!,normals[i+2]!)||1;normals[i]!/=l;normals[i+1]!/=l;normals[i+2]!/=l;}
  return{positions:Float32Array.from(positions),normals,inside,outside,reach:Float32Array.from(reach)};
}
