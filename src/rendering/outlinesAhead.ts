import * as THREE from 'three';

type Outlined={boundingSphere:THREE.Sphere|null;computeBoundingSphere():void};
/**
 * The first ray that meets a shape has to measure all of its points, and an animal that looks for the player meets hundreds of shapes at
 * once: one long frame. Here they are measured ahead, a little in every frame.
 */
export class OutlinesAhead{
  private queue:Outlined[]=[];
  get left():number{return this.queue.length;}
  /** Large shapes such as a square of the ground go first. */
  add(...roots:THREE.Object3D[]):void{
    const seen=new Set<Outlined>(this.queue),size=new Map<Outlined,number>();
    for(const root of roots)root.traverse(o=>{if(!(o instanceof THREE.Mesh))return;const g=o.geometry as THREE.BufferGeometry,points=g.getAttribute('position')?.count??0;if(!points)return;
      if(!g.boundingSphere&&!seen.has(g)){seen.add(g);size.set(g,points);this.queue.push(g);}
      if(o instanceof THREE.InstancedMesh&&!o.boundingSphere&&!seen.has(o)){seen.add(o);size.set(o,o.count);this.queue.push(o);}});
    this.queue.sort((a,b)=>(size.get(a)??0)-(size.get(b)??0));
  }
  /** Works for about this long; at least one shape a call. */
  step(ms=.8,now:()=>number=()=>performance.now()):void{const until=now()+ms;while(this.queue.length){const o=this.queue.pop()!;if(!o.boundingSphere)o.computeBoundingSphere();if(now()>=until)return;}}
  clear():void{this.queue.length=0;}
}
