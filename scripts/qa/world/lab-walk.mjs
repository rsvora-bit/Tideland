/** Ways through a laboratory over its own solids. Used by the unit test (is everything within reach?) and by the walk in the running game. */
const STEP=.12,WAIST=.52,TALL=1.78;
export function local(lab,p){const dx=p.x-lab.x,dz=p.z-lab.z,c=Math.cos(lab.yaw),s=Math.sin(lab.yaw);return{x:dx*c-dz*s,y:p.y-lab.floor,z:dx*s+dz*c};}
export function world(lab,x,y,z){const c=Math.cos(lab.yaw),s=Math.sin(lab.yaw);return{x:lab.x+x*c+z*s,y:lab.floor+y,z:lab.z-x*s+z*c};}
/** Boxes of the solids in the frame of the laboratory: [x0,x1,y0,y1,z0,z1]. */
export function boxes(lab,solids){return solids.map(s=>{const h=Object.values(s.hulls[0]),b=[1e9,-1e9,1e9,-1e9,1e9,-1e9];for(let i=0;i<h.length;i+=3){const p=local(lab,{x:h[i],y:h[i+1],z:h[i+2]});b[0]=Math.min(b[0],p.x);b[1]=Math.max(b[1],p.x);b[2]=Math.min(b[2],p.y);b[3]=Math.max(b[3],p.y);b[4]=Math.min(b[4],p.z);b[5]=Math.max(b[5],p.z);}return b;});}
/** Every place on one floor to which a body of `radius` can walk from `from`, with the way back to it. */
export function flood(list,base,from,radius=.36){
  const near=list.filter(b=>b[3]>base-.1&&b[2]<base+TALL),walls=near.filter(b=>b[3]>base+WAIST),floors=list.filter(b=>Math.abs(b[3]-base)<.06),key=(i,k)=>i*4096+k,seen=new Map(),free=(x,z)=>floors.some(b=>x>b[0]&&x<b[1]&&z>b[4]&&z<b[5])&&!walls.some(b=>Math.hypot(Math.max(b[0]-x,0,x-b[1]),Math.max(b[4]-z,0,z-b[5]))<radius);
  const at=(i,k)=>({x:from.x+i*STEP,z:from.z+k*STEP}),todo=[[0,0]];if(!free(from.x,from.z))return{reached:[],way:()=>null};seen.set(key(1000,1000),null);const reached=[];
  for(let n=0;n<todo.length;n++){const [i,k]=todo[n],p=at(i,k);reached.push(p);for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const q=key(i+a+1000,k+b+1000);if(seen.has(q))continue;const c=at(i+a,k+b);if(!free(c.x,c.z)){continue;}seen.set(q,[i,k]);todo.push([i+a,k+b]);}}
  /** Corners of the shortest way to a place; straight pieces where a body fits. */
  const way=(goal,within=.3)=>{let best=null,d=within;for(const [i,k] of todo){const p=at(i,k),q=Math.hypot(p.x-goal.x,p.z-goal.z);if(q<d){d=q;best=[i,k];}}if(!best)return null;const cells=[];for(let c=best;c;c=seen.get(key(c[0]+1000,c[1]+1000)))cells.unshift(at(c[0],c[1]));const line=(a,b)=>{const l=Math.hypot(b.x-a.x,b.z-a.z);for(let t=0;t<l;t+=.1)if(!free(a.x+(b.x-a.x)*t/l,a.z+(b.z-a.z)*t/l))return false;return true;};const out=[cells[0]];let i=0;while(i<cells.length-1){let j=cells.length-1;while(j>i+1&&!line(cells[i],cells[j]))j--;out.push(cells[j]);i=j;}return out;};
  return{reached,way};
}
