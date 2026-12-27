/** Holes round the stairs of the underground stops: rays from every place where a player can stand, and from outside. The first thing a ray meets has to
 * show its face; the back of a piece, or nothing at all below the ground, is a hole. Then the player's own body is pushed against the walls.
 * TIDELAND_QA_URL=<QA build> TIDELAND_QA_SEED=… node scripts/qa/world/stairs-holes-qa.mjs [island] */
import {openGame} from '../lib/play.mjs';
const seed=process.env.TIDELAND_QA_SEED||'731942',island=process.argv[2]==='island',g=await openGame({name:`stairs-${island?'island':seed}`}),{api}=g;
if(island)await g.island();else await g.world(seed);await g.wait(1500);
const stops=await api(()=>window.__TIDELAND.transportForTest().rail.stops.filter(s=>s.entrance));
await api(()=>{window.__TIDELAND.sim().state.timeOfDay=11;});
for(const s of stops){
  const e=s.entrance;await api(e=>window.__TIDELAND.teleport({x:e.x,y:e.y+.1,z:e.z-0}),e);await g.wait(900);
  const found=await api(({s,rays})=>{
    const T=window.__TIDELAND,e=s.entrance,plan=T.transportForTest().rail,STEP=plan.length/plan.points.length,low=plan.points[Math.round(s.at/STEP)%plan.points.length].y+1,G=e.y,H=G-low,c=Math.cos(e.yaw),n=Math.sin(e.yaw),mirror=-s.side;
    const out=(x,y,z)=>{const u=mirror*x;return[e.x+u*c+z*n,y,e.z-u*n+z*c];},back=p=>{const dx=p[0]-e.x,dz=p[2]-e.z;return[mirror*(dx*c-dz*n),p[1],dx*n+dz*c];};
    // Triangles near the shaft.
    const tri=[],names=[];T.sceneForTest().updateMatrixWorld(true);T.sceneForTest().traverse(o=>{if(!o.isMesh||o.isInstancedMesh||o.isSkinnedMesh||!o.geometry?.attributes?.position||o.material?.transparent)return;
      let q=o;while(q){if(q.isCamera||/viewmodel|hand|sky|cloud|water|sea wat|rain|snow/i.test(q.name))return;q=q.parent;}
      const g=o.geometry,p=g.attributes.position,ix=g.index,N=ix?ix.count:p.count,m=o.matrixWorld.elements,mats=Array.isArray(o.material)?o.material:[o.material],v=[0,0,0].map(()=>[0,0,0]);
      if(!g.boundingSphere)g.computeBoundingSphere();const b=g.boundingSphere,bx=m[0]*b.center.x+m[4]*b.center.y+m[8]*b.center.z+m[12],bz=m[2]*b.center.x+m[6]*b.center.y+m[10]*b.center.z+m[14];if(Math.hypot(bx-e.x,bz-e.z)>b.radius*Math.hypot(m[0],m[1],m[2])+60)return;
      const name=o.name||o.parent?.name||mats[0].name;for(let i=0;i<N;i+=3){for(let k=0;k<3;k++){const j=ix?ix.getX(i+k):i+k,x=p.getX(j),y=p.getY(j),z=p.getZ(j);v[k][0]=m[0]*x+m[4]*y+m[8]*z+m[12];v[k][1]=m[1]*x+m[5]*y+m[9]*z+m[13];v[k][2]=m[2]*x+m[6]*y+m[10]*z+m[14];}
        if(Math.min(v[0][0],v[1][0],v[2][0])>e.x+42||Math.max(v[0][0],v[1][0],v[2][0])<e.x-42||Math.min(v[0][2],v[1][2],v[2][2])>e.z+42||Math.max(v[0][2],v[1][2],v[2][2])<e.z-42)continue;
        tri.push(v[0][0],v[0][1],v[0][2],v[1][0]-v[0][0],v[1][1]-v[0][1],v[1][2]-v[0][2],v[2][0]-v[0][0],v[2][1]-v[0][1],v[2][2]-v[0][2],mats[0].side===2?1:0);names.push(name);}});
    const t=new Float64Array(tri),M=names.length;
    const cast=(o,d)=>{let best=80,hit=-1,face=0;for(let i=0;i<M;i++){const a=i*10,ax=t[a+3],ay=t[a+4],az=t[a+5],bx=t[a+6],by=t[a+7],bz=t[a+8],px=d[1]*bz-d[2]*by,py=d[2]*bx-d[0]*bz,pz=d[0]*by-d[1]*bx,det=ax*px+ay*py+az*pz;if(det<1e-9&&det>-1e-9)continue;const inv=1/det,sx=o[0]-t[a],sy=o[1]-t[a+1],sz=o[2]-t[a+2],u=(sx*px+sy*py+sz*pz)*inv;if(u<0||u>1)continue;const qx=sy*az-sz*ay,qy=sz*ax-sx*az,qz=sx*ay-sy*ax,w=(d[0]*qx+d[1]*qy+d[2]*qz)*inv;if(w<0||u+w>1)continue;const l=(bx*qx+by*qy+bz*qz)*inv;if(l>.01&&l<best){best=l;hit=i;face=det>0||t[a+9]?1:-1;}}return{l:best,hit,face};};
    const eyes=[],add=(where,x,y,z)=>eyes.push({where,x,y,z});
    for(const h of [.75,1.62]){for(const z of [-3.4,-1.8,0,1.8,3.4])for(const x of [-2.6,-1.5,-.45])add('first flight',x,low+(z+4)/8*H/2+h+.1,z);for(const z of [-3.4,-1.8,0,1.8,3.4])for(const x of [.45,1.5,2.6])add('second flight',x,low+H/2+(4-z)/8*H/2+h+.1,z);
      for(const x of [-2.6,0,2.6])for(const z of [4.6,5.6])add('turn',x,low+H/2+h,z);for(const x of [-2.6,-1.2,0,1.2,2.6])for(const z of [-5.6,-4.7])add('foot',x,low+h,z);for(const x of [.5,1.5,2.6])add('house',x,G+h,-5);for(const x of [-5,-3.8])add('passage',x,low+h,-5.6);}
    for(let i=0;i<10;i++){const a=i/10*Math.PI*2;add('outside',Math.cos(a)*9,G+1.7,Math.sin(a)*12);add('outside high',Math.cos(a)*9,G+6,Math.sin(a)*12);}
    const N=plan.points.length,mid=Math.round(s.at/STEP);for(let k=-7;k<=7;k++){const a=plan.points[(mid+k+N)%N],b=plan.points[(mid+k+1+N)%N],l=Math.hypot(b.x-a.x,b.z-a.z);for(const u of [2.4,5.4])eyes.push({where:'platform',world:[a.x-(b.z-a.z)/l*s.side*u,a.y+2.62,a.z+(b.x-a.x)/l*s.side*u]});}
    const holes={};let shot=0;const ga=Math.PI*(3-Math.sqrt(5));eyes.forEach((q,k)=>{const o=q.world??out(q.x,q.y,q.z);if(q.world)[q.x,q.y,q.z]=back(o);for(let i=0;i<rays;i++){const y=1-2*(i+.5)/rays,r=Math.sqrt(1-y*y),a=ga*i+k,d=[Math.cos(a)*r,y,Math.sin(a)*r];shot++;const h=cast(o,d);let why=null,at=null;if(h.hit>=0&&h.face<0){why='back of '+names[h.hit];at=back([o[0]+d[0]*h.l,o[1]+d[1]*h.l,o[2]+d[2]*h.l]);}else if(h.hit<0&&q.y<G+2.2&&!q.where.startsWith('outside')&&q.where!=='platform'){/* where the ray leaves the shaft */const L=back([o[0]+d[0],o[1]+d[1],o[2]+d[2]]),v=[L[0]-q.x,L[1]-q.y,L[2]-q.z];let l=99;for(const [j,s] of [[0,3.2],[2,6.4]])if(v[j])l=Math.min(l,((v[j]>0?s:-s)-[q.x,q.y,q.z][j])/v[j]);const p=[q.x+v[0]*l,q.y+v[1]*l,q.z+v[2]*l];if(l>0&&p[1]<G-.1&&!(p[0]<-3&&p[2]<-3.6&&p[1]<low+2.7)){why='nothing';at=p;}}
      /* open backs of signs, rubble and other small things away from the stairs are not holes of the building */if(q.where==='platform'&&why?.endsWith('steel'))why=null;/* open ends of pipes */if(why&&q.where!=='platform'&&(Math.abs(at[0])>4||Math.abs(at[2])>7.2))why=null;if(why){const key=`${q.where} · ${why} · x ${at[0].toFixed(0)} y ${(at[1]-low).toFixed(0)} z ${at[2].toFixed(0)}`;(holes[key]??={n:0,eye:[q.x,q.y-low,q.z].map(v=>+v.toFixed(2)),at:at.map((v,j)=>+(j===1?v-low:v).toFixed(2)),world:o.map(v=>+v.toFixed(2)),look:[o[0]+d[0],o[1]+d[1],o[2]+d[2]]}).n++;}}});
    return{M,shot,H,low,G,holes:Object.entries(holes).sort((a,b)=>b[1].n-a[1].n)};
  },{s,rays:Number(process.env.RAYS||260)});
  console.log(s.id,JSON.stringify({triangles:found.M,rays:found.shot,rise:+found.H.toFixed(2),kinds:found.holes.length,hits:found.holes.reduce((a,h)=>a+h[1].n,0)}));for(const [k,v] of found.holes.slice(0,Number(process.env.SHOW||14)))console.log('   ',v.n,k,'eye',v.eye.join(','));
  if(process.env.SHOTS)for(const [k,[name,v]] of found.holes.slice(0,3).entries()){const [x,y,z]=v.world;await api(([x,y,z,l])=>{const T=window.__TIDELAND;T.teleport({x,y:y-1.62,z});T.lookAt({x:l[0],y:l[1],z:l[2]});},[x,y,z,v.look]);await g.wait(700);await g.shot(`${s.id}-${k}`);console.log('     shot',k,name);}
  if(process.env.SHOTS){const p=(x,y,z)=>api(({s,x,y,z})=>{const e=s.entrance,c=Math.cos(e.yaw),n=Math.sin(e.yaw),u=-s.side*x;return{x:e.x+u*c+z*n,y,z:e.z-u*n+z*c};},{s,x,y,z});const L=found.low,H=found.H;for(const [name,a,b] of [['foot',[-1.5,L,-5.2],[.6,L+1.8,-2]],['flight1',[-2.2,L+H/4,0],[1.5,L+H/4+1.4,0]],['turn',[-1,L+H/2,5],[1.4,L+H/2+.6,-1]],['top',[1.6,L+H,-5],[-1.4,L+H/2,1]]]){const at=await p(...a),to=await p(...b);await api(([at,to])=>{const T=window.__TIDELAND;T.teleport({x:at.x,y:at.y+.1,z:at.z});},[at]);await g.wait(500);await api(to=>window.__TIDELAND.lookAt(to),to);await g.wait(400);await g.shot(`${s.id}-view-${name}`);}}
  g.checks.push({label:s.id,detail:JSON.stringify(found.holes.length)});g.left=(g.left??0)+found.holes.length;
}
g.check(!g.left,'no holes round the stairs',`${g.left} kinds at ${stops.length} stops`);await g.finish();await g.browser.close();
