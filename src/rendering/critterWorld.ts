import * as THREE from 'three';
import type {PhysicsWorld} from '../physics/PhysicsWorld';
import type {CritterWorld,Spot,Trunk} from '../world/critterLife';
import type {Environment} from './environment';

const LEVELS=16,REACH=58,FLOWERS=/^Ground cover (meadow_mix|meadow_white|heather_a|heather_b) /;
interface Bark {/** Per level: middle x, middle z, radius. */rings:Float32Array;step:number;levels:number}
/** The bare trunk of a drawn tree, cut at even heights: only the piece around the middle, never a branch. */
export function barkOf(geometry:THREE.BufferGeometry,height:number):Bark{
  const p=geometry.getAttribute('position'),index=geometry.index,n=index?index.count:p.count,step=height/(LEVELS-1),rings=new Float32Array(LEVELS*3),cuts:[number,number][][]=Array.from({length:LEVELS},()=>[]);
  const id=(i:number)=>index?index.getX(i):i;
  for(let t=0;t+2<n;t+=3)for(let e=0;e<3;e++){const a=id(t+e),b=id(t+(e+1)%3),ya=p.getY(a),yb=p.getY(b);if(ya===yb)continue;const low=Math.min(ya,yb),high=Math.max(ya,yb);for(let l=Math.max(0,Math.ceil((low-.02)/step));l<LEVELS&&l*step+.02<=high;l++){const k=(l*step+.02-ya)/(yb-ya);if(k>=0&&k<=1)cuts[l]!.push([p.getX(a)+(p.getX(b)-p.getX(a))*k,p.getZ(a)+(p.getZ(b)-p.getZ(a))*k]);}}
  let x=0,z=0,r=Infinity,levels=0;
  for(let l=0;l<LEVELS;l++){
    const near=cuts[l]!.map(([px,pz])=>[px,pz,Math.hypot(px-x,pz-z)] as const).filter(q=>q[2]<(r===Infinity?1.2:r*1.5)).sort((a,b)=>a[2]-b[2]);if(near.length<4)break;
    let sx=0,sz=0;for(const q of near){sx+=q[0];sz+=q[1];}x=sx/near.length;z=sz/near.length;const far=near.map(q=>Math.hypot(q[0]-x,q[1]-z)).sort((a,b)=>a-b);r=far[Math.floor(far.length*.6)]!;rings.set([x,z,r],l*3);levels=l+1;
  }
  return{rings,step,levels};
}

/** What the small animals need to know about the drawn world. Lists around the player are made again only after a few metres. */
export function critterWorld(environment:Environment,physics:()=>PhysicsWorld|undefined|null):CritterWorld{
  const bark=new WeakMap<THREE.BufferGeometry,Bark>(),point=new THREE.Vector3(),scale=new THREE.Vector3(),flower=new THREE.Vector3(),matrix=new THREE.Matrix4(),probe={x:0,y:0,z:0};
  let trees:Trunk[]=[],treesAt:{x:number;z:number}|null=null,blossoms:Spot[]=[],blossomsAt:{x:number;z:number;time:number}|null=null;
  const near=<T extends Spot>(list:readonly T[],x:number,z:number,reach:number)=>list.filter(e=>Math.abs(e.x-x)<reach&&Math.abs(e.z-z)<reach&&Math.hypot(e.x-x,e.z-z)<reach);
  const collect=(x:number,z:number)=>{
    trees=[];treesAt={x,z};
    for(const batch of environment['treeBatches']){const wood=batch.generatedLods?.[0]?.trunk??batch.trunks.geometry;for(const tree of batch.instances){
      if(!tree.active||Math.abs(tree.x-x)>REACH||Math.abs(tree.z-z)>REACH)continue;scale.setFromMatrixScale(tree.matrix);
      let shape=bark.get(wood);if(!shape)bark.set(wood,shape=barkOf(wood,3.6/Math.max(.2,scale.y)));if(shape.levels<3)continue;
      const cut=shape,ground=environment.heightAt(tree.x,tree.z),sy=scale.y,wide=(scale.x+scale.z)/2,lift=ground-tree.matrix.elements[13]!,top=Math.min(3.2,(cut.levels-1)*cut.step*sy-lift);
      trees.push({id:tree.id,x:tree.x,y:ground,z:tree.z,top,at:height=>{
        const local=Math.max(0,(height+lift)/sy),l=Math.min(cut.levels-1,local/cut.step),a=Math.floor(l),b=Math.min(cut.levels-1,a+1),t=l-a,v=(k:number)=>cut.rings[a*3+k]!+(cut.rings[b*3+k]!-cut.rings[a*3+k]!)*t;
        point.set(v(0),local,v(1)).applyMatrix4(tree.matrix);return{x:point.x,z:point.z,r:v(2)*wide};}});
    }}
  };
  return{
    heightAt:(x,z)=>environment.heightAt(x,z),biomeAt:(x,z)=>environment.biomeAt(x,z),seaAt:(x,z)=>environment.atmosphere.seaHeightAt(x,z),standing:id=>environment.treeStands(id),
    // The probe is a man-high capsule, lowered so that it starts just above the ground.
    free:(x,z,_r,lift)=>{probe.x=x;probe.z=z;probe.y=environment.heightAt(x,z)+Math.max(0,lift-.1)-.27;return !physics()?.insideSolid(probe);},
    trunks:(x,z,reach)=>{if(!treesAt||Math.hypot(treesAt.x-x,treesAt.z-z)>REACH-reach&&Math.hypot(treesAt.x-x,treesAt.z-z)>6)collect(x,z);return near(trees,x,z,reach).filter(t=>environment.treeStands(t.id));},
    pools:(x,z,reach)=>near(environment.marshPoolPositions,x,z,reach),
    flowers:(x,z,reach)=>{
      const now=performance.now();
      if(!blossomsAt||reach>20&&Math.hypot(blossomsAt.x-x,blossomsAt.z-z)>5||now-blossomsAt.time>4000){
        blossomsAt={x,z,time:now};blossoms=[];
        for(const mesh of environment.root.getObjectByName('Ground cover')?.children??[]){if(!(mesh instanceof THREE.InstancedMesh)||!mesh.count||!FLOWERS.test(mesh.name))continue;if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();const high=mesh.geometry.boundingBox!.max.y*.93;
          // Enough to choose from; the rest would only cost time.
          const every=Math.max(1,Math.floor(mesh.count/90));for(let i=0;i<mesh.count;i+=every){mesh.getMatrixAt(i,matrix);flower.set(0,high,0).applyMatrix4(matrix);blossoms.push({x:flower.x,y:flower.y,z:flower.z});}}
      }
      return near(blossoms,x,z,reach);
    },
  };
}
