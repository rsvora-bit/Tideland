import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { PLAYER } from '../config/balance';
import type { Vec3 } from '../core/types';
export interface CollisionBox {position:Vec3;halfExtents:Vec3;rotation?:number;rotationZ?:number;shape?:'cuboid'|'capsule';nodeId?:string;rainSurface?:boolean;/** Exact convex pieces in world space. Physics uses them instead of the box, which stays for quick overlap tests. */hulls?:readonly Float32Array[];/** Bars, such as a railing: nobody walks through, shots fly between them. */open?:boolean;/** Window glass: solid to whoever walks, while a shot goes through and breaks it. */glass?:boolean;/** Of timber, inside something of steel. */timber?:boolean}
/** What a shot meets first. `id` names a building, a resource or a vehicle; `soil` is the ground. */
export interface ShotHit {point:Vec3;normal:Vec3;distance:number;id?:string;soil:boolean;timber?:boolean}
/** Rapier groups (member << 16 | reacts to). Loose items touch the world, never the player: they can neither block nor lift anyone. */
/** Steps after a change before the engine may rest: the first takes the change in, the others tidy its search tree. */
const SETTLING=8;
/** Metres from the player beyond which the sway of a moored boat is nothing anybody could touch. */
const AFAR=60;
/** While the player only rides, solids that moved are taken in once in this many steps of the game. */
const RIDING=6;
const PLAYER_GROUPS=0x0004fffd,ITEM_GROUPS=0x00020001,WITHOUT_ITEMS=0xfffffffd;
export interface ItemBodyState {position:Vec3;velocity:Vec3;rotation:{x:number;y:number;z:number;w:number};sleeping:boolean}
export class PhysicsWorld {
  private readonly items=new Map<string,RAPIER.RigidBody>();
  readonly world:RAPIER.World;
  readonly body:RAPIER.RigidBody;
  readonly collider:RAPIER.Collider;
  readonly controller:RAPIER.KinematicCharacterController;
  private playerHeight=PLAYER.HEIGHT;
  private readonly standingShape:RAPIER.Capsule;
  private structureColliders = new Map<string,RAPIER.Collider[]>();
  private readonly pendingStructureColliders=new Set<RAPIER.Collider>();
  private naturalColliders = new Map<string,RAPIER.Collider[]>();
  private readonly excludedRainSurfaces=new Set<number>();
  /** Names of solids by their handle, and those that are only bars. */
  private readonly names=new Map<number,string>();private readonly bars=new Set<number>();private readonly timber=new Set<number>();private readonly panes=new Set<number>();
  /** Called when a building, a resource or a chest is taken away or replaced. */
  onGone:((id:string)=>void)|null=null;
  private readonly rainRay=new RAPIER.Ray({x:0,y:0,z:0},{x:0,y:-1,z:0});
  constructor(terrain:THREE.BufferGeometry,props:CollisionBox[],spawn:Vec3,/** More solids follow at once; `settle` takes them in together. */more=false){
    this.world = new RAPIER.World({x:0,y:-PLAYER.GRAVITY,z:0});
    this.standingShape=new RAPIER.Capsule(PLAYER.HEIGHT/2-PLAYER.RADIUS,PLAYER.RADIUS);
    const positions = new Float32Array(terrain.getAttribute('position').array);
    const indices = terrain.index ? solidTriangles(terrain.index.array) : new Uint32Array(Array.from({length:positions.length/3},(_,i)=>i));
    this.ground=RAPIER.ColliderDesc.trimesh(positions,indices).setFriction(0.9);
    this.addProps(props);
    this.body = this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(spawn.x,spawn.y+PLAYER.HEIGHT/2,spawn.z));
    this.collider=this.world.createCollider(RAPIER.ColliderDesc.capsule(PLAYER.HEIGHT/2-PLAYER.RADIUS,PLAYER.RADIUS).setCollisionGroups(PLAYER_GROUPS),this.body);
    this.controller=this.world.createCharacterController(0.025);
    this.controller.enableAutostep(0.56,0.2,true);
    this.controller.enableSnapToGround(0.3);
    this.controller.setMaxSlopeClimbAngle(47*Math.PI/180);
    this.controller.setMinSlopeSlideAngle(51*Math.PI/180);
    this.world.timestep=1/60;
    if(!more)this.settle();
  }
  /** The ground touches the box of every solid. Rapier looks through all pairs of the older of two shapes for each new one, so the ground comes last: 5 ms instead of 300. */
  private ground:RAPIER.ColliderDesc|null=null;private soil=-1;
  /** Makes every solid added so far answer to rays and shapes. */
  settle():void{if(this.ground)this.soil=this.world.createCollider(this.ground).handle;this.ground=null;this.step();}
  /** Steps still owed to the engine since something was added, taken away or moved. */
  private owed=0;
  private changed():void{this.owed=SETTLING;}
  private step():void{this.world.step();if(this.owed>0)this.owed--;}
  /** Would a step change anything but the place of the player? Every solid of the island is fixed, so only a loose item in motion or a changed solid asks for one. */
  get resting():boolean{return this.owed<=0&&!this.tumbling;}
  /** Rock drawn as a skin of triangles: the inside of a cave. */
  addRock(positions:Float32Array,indices:Uint32Array):void{this.changed();this.world.createCollider(RAPIER.ColliderDesc.trimesh(positions,indices,RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(.9));}
  /** Solid things that stay where they are. Those with a `nodeId` go away with their resource. */
  addProps(props:readonly CollisionBox[]):void{for(const p of props){const made=p.hulls?this.createHulls(p.hulls):[this.createCollider(p)];if(p.nodeId)this.naturalColliders.set(p.nodeId,[...this.naturalColliders.get(p.nodeId)??[],...made]);if(p.nodeId)for(const c of made)this.names.set(c.handle,p.nodeId);if(p.rainSurface===false)for(const collider of made)this.excludedRainSurfaces.add(collider.handle);}}
  private createCollider(box:CollisionBox){
    this.changed();
    const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(0,box.rotation??0,box.rotationZ??0));
    const shape=box.shape==='capsule'?RAPIER.ColliderDesc.capsule(box.halfExtents.y,box.halfExtents.x):RAPIER.ColliderDesc.cuboid(box.halfExtents.x,box.halfExtents.y,box.halfExtents.z);
    return this.world.createCollider(shape.setTranslation(box.position.x,box.position.y,box.position.z).setRotation(q).setFriction(0.8));
  }
  private createHulls(hulls:readonly Float32Array[]){this.changed();return hulls.flatMap(hull=>{const shape=RAPIER.ColliderDesc.convexHull(hull as Float32Array);return shape?[this.world.createCollider(shape.setFriction(.85))]:[];});}
  setStructure(id:string,boxes:CollisionBox[]){this.removeStructure(id);const colliders=boxes.flatMap(b=>{const made=b.hulls?this.createHulls(b.hulls):[this.createCollider(b)];for(const c of made){this.names.set(c.handle,id);if(b.open)this.bars.add(c.handle);if(b.timber)this.timber.add(c.handle);if(b.glass)this.panes.add(c.handle);}return made;});this.structureColliders.set(id,colliders);colliders.forEach(c=>this.pendingStructureColliders.add(c));}
  removeStructure(id:string){if(this.structureColliders.has(id))this.changed();if(this.structureColliders.has(id))this.onGone?.(id);for(const c of this.structureColliders.get(id)??[]){this.names.delete(c.handle);this.bars.delete(c.handle);this.timber.delete(c.handle);this.panes.delete(c.handle);this.pendingStructureColliders.delete(c);this.world.removeCollider(c,true);}this.structureColliders.delete(id);}
  hasStructure(id:string){return this.structureColliders.has(id);}
  /** A mined ore became smaller: swap its solid box for the new one. */
  resizeNodeCollider(id:string,box:CollisionBox){if(!this.naturalColliders.has(id))return;this.removeNodeCollider(id);this.addProps([{...box,nodeId:id,rainSurface:false}]);}
  removeNodeCollider(id:string){if(this.naturalColliders.has(id))this.changed();if(this.naturalColliders.has(id))this.onGone?.(id);for(const collider of this.naturalColliders.get(id)??[]){this.names.delete(collider.handle);this.world.removeCollider(collider,true);this.excludedRainSurfaces.delete(collider.handle);}this.naturalColliders.delete(id);}
  rainSurfaceAt(x:number,z:number,originY:number,maxDistance:number,point:THREE.Vector3,normal:THREE.Vector3):boolean{
    this.rainRay.origin.x=x;this.rainRay.origin.y=originY;this.rainRay.origin.z=z;
    const hit=this.world.castRayAndGetNormal(this.rainRay,maxDistance,true,undefined,WITHOUT_ITEMS,this.collider,this.body,collider=>!this.excludedRainSurfaces.has(collider.handle));
    if(!hit)return false;point.set(x,originY-hit.timeOfImpact,z);normal.set(hit.normal.x,hit.normal.y,hit.normal.z).normalize();return true;
  }
  /** Free way from a point in a level direction, up to `max` metres. */
  clearance(from:Vec3,dx:number,dz:number,max:number):number{const hit=this.world.castRay(new RAPIER.Ray(from,{x:dx,y:0,z:dz}),max,true,undefined,WITHOUT_ITEMS,this.collider,this.body);return hit?hit.timeOfImpact:max;}
  /** The same for the legs of somebody else: the ground and its slopes do not count. */
  legroom(from:Vec3,dx:number,dz:number,max:number):number{const hit=this.world.castRay(new RAPIER.Ray(from,{x:dx,y:0,z:dz}),max,true,undefined,WITHOUT_ITEMS,this.collider,this.body,c=>c.handle!==this.soil);return hit?hit.timeOfImpact:max;}
  private readonly movers=new Map<string,RAPIER.RigidBody>();
  /** How far something that moves carries the player in the next step. Added after the walk, because both are worked out from where things stood. */
  carry:Vec3|null=null;
  /** A solid thing that is driven, such as a railway vehicle. */
  addMover(id:string,boxes:readonly {p:readonly [number,number,number];half:readonly [number,number,number]}[]):void{this.changed();/* a fixed body that is set in its place: the player's controller sticks to a floor of a kinematic one */const body=this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed());for(const b of boxes)this.world.createCollider(RAPIER.ColliderDesc.cuboid(...b.half).setTranslation(...b.p).setFriction(.9),body);for(let i=0;i<body.numColliders();i++)this.names.set(body.collider(i).handle,`mover:${id}`);this.movers.set(id,body);}
  removeMover(id:string):void{const body=this.movers.get(id);if(body){this.changed();for(let i=0;i<body.numColliders();i++)this.names.delete(body.collider(i).handle);this.world.removeRigidBody(body);}this.movers.delete(id);this.swaying.delete(id);}
  /** Boats that only sway at their moorings far from the player: their solids follow once somebody comes near. */
  private readonly swaying=new Map<string,{p:Vec3;q:{x:number;y:number;z:number;w:number}}>();
  private bringNear(at:Vec3):void{for(const [id,to] of [...this.swaying])if(Math.hypot(to.p.x-at.x,to.p.z-at.z)<=AFAR)this.placeMover(id,to.p,to.q);}
  placeMover(id:string,p:Vec3,q:{x:number;y:number;z:number;w:number}):void{const body=this.movers.get(id);if(!body)return;const a=body.translation(),r=body.rotation();if(Math.fround(p.x)===a.x&&Math.fround(p.y)===a.y&&Math.fround(p.z)===a.z&&Math.fround(q.x)===r.x&&Math.fround(q.y)===r.y&&Math.fround(q.z)===r.z&&Math.fround(q.w)===r.w){this.swaying.delete(id);return;}
    const me=this.body.translation();if(Math.hypot(a.x-me.x,a.z-me.z)>AFAR&&Math.hypot(p.x-me.x,p.z-me.z)>AFAR&&Math.hypot(p.x-a.x,p.y-a.y,p.z-a.z)<.3&&Math.abs(q.x*r.x+q.y*r.y+q.z*r.z+q.w*r.w)>.9995){this.swaying.set(id,{p:{x:p.x,y:p.y,z:p.z},q:{x:q.x,y:q.y,z:q.z,w:q.w}});return;}
    this.swaying.delete(id);this.changed();body.setTranslation({x:p.x,y:p.y,z:p.z},false);body.setRotation({x:q.x,y:q.y,z:q.z,w:q.w},false);}
  /** Does anything but the ground, loose items and the player stand where a hull of a mover would be? */
  hullBlocked(id:string,center:Vec3,q:{x:number;y:number;z:number;w:number},half:readonly [number,number,number],/** Walls of caves count as well. */rocks=false):boolean{return this.world.intersectionWithShape(center,q,new RAPIER.Cuboid(...half),undefined,WITHOUT_ITEMS,this.collider,this.movers.get(id),c=>rocks?c.handle!==this.soil:c.shape.type!==RAPIER.ShapeType.TriMesh)!==null;}
  /** First solid below a point, as a height, or null. */
  /** Metres from one point to the first solid on the way to another; infinity when nothing is between. */
  wallBetween(from:Vec3,to:Vec3):number{const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z,l=Math.hypot(dx,dy,dz)||1,hit=this.world.castRay(new RAPIER.Ray(from,{x:dx/l,y:dy/l,z:dz/l}),l,true,undefined,WITHOUT_ITEMS,this.collider,this.body);return hit?hit.timeOfImpact:Infinity;}
  /** The first solid between two points for a shot, which flies through bars, with the way its face looks. */
  shotHit(from:Vec3,to:Vec3):ShotHit|null{
    const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z,l=Math.hypot(dx,dy,dz);if(l<1e-4)return null;const d={x:dx/l,y:dy/l,z:dz/l},hit=this.world.castRayAndGetNormal(new RAPIER.Ray(from,d),l,true,undefined,WITHOUT_ITEMS,this.collider,this.body,c=>!this.bars.has(c.handle)&&!this.panes.has(c.handle));if(!hit)return null;
    const t=hit.timeOfImpact,n=hit.normal,s=n.x*d.x+n.y*d.y+n.z*d.z>0?-1:1,id=this.names.get(hit.collider.handle);return{point:{x:from.x+d.x*t,y:from.y+d.y*t,z:from.z+d.z*t},normal:{x:n.x*s,y:n.y*s,z:n.z*s},distance:t,soil:hit.collider.handle===this.soil,...(id===undefined?{}:{id}),...(this.timber.has(hit.collider.handle)?{timber:true}:{})};
  }
  /** Window glass between two points, nearest first. */
  panesOn(from:Vec3,to:Vec3):{id:string;point:Vec3}[]{
    if(!this.panes.size)return [];const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z,l=Math.hypot(dx,dy,dz),out:{id:string;point:Vec3;t:number}[]=[];if(l<1e-4)return out;const d={x:dx/l,y:dy/l,z:dz/l};
    this.world.intersectionsWithRay(new RAPIER.Ray(from,d),l,true,hit=>{const id=this.names.get(hit.collider.handle),t=hit.timeOfImpact;if(id)out.push({id,t,point:{x:from.x+d.x*t,y:from.y+d.y*t,z:from.z+d.z*t}});return true;},undefined,WITHOUT_ITEMS,this.collider,this.body,c=>this.panes.has(c.handle));return out.sort((a,b)=>a.t-b.t);
  }
  floorBelow(from:Vec3,max:number,/** A mover that does not stand on itself. */own?:string):number|null{const self=own===undefined?undefined:`mover:${own}`,hit=this.world.castRay(new RAPIER.Ray(from,{x:0,y:-1,z:0}),max,true,undefined,WITHOUT_ITEMS,this.collider,this.body,self===undefined?undefined:c=>this.names.get(c.handle)!==self);return hit?from.y-hit.timeOfImpact:null;}
  /** Takes in what was added or moved while the player is carried and does not walk. */
  refresh():void{this.step();this.pendingStructureColliders.clear();}
  move(delta:Vec3){
    if(this.swaying.size)this.bringNear(this.body.translation());
    this.controller.computeColliderMovement(this.collider,delta,undefined,WITHOUT_ITEMS);
    let m=this.controller.computedMovement();const p=this.body.translation();
    if(this.standsStill(delta,m))m={x:0,y:Math.abs(m.y)<.004?0:m.y,z:0};
    const c=this.carry;this.carry=null;const next={x:p.x+m.x+(c?.x??0),y:p.y+m.y+(c?.y??0),z:p.z+m.z+(c?.z??0)};
    /* Whoever stands on a moving train without walking needs only its floor, which the engine still finds where it was a step ago: every other full step is enough for him. */const stands=!!c&&!this.tumbling&&Math.abs(delta.x)+Math.abs(delta.z)<1e-6&&this.controller.computedGrounded();this.waited=stands&&!this.waited;
    if(this.resting||this.waited){this.body.setTranslation(next,true);this.body.setNextKinematicTranslation(next);this.world.propagateModifiedBodyPositionsToColliders();}else{this.body.setNextKinematicTranslation(next);this.step();}
    this.pendingStructureColliders.clear();
    return this.controller.computedGrounded();
  }
  /** Without a wish to move, the push into the slope must not turn into a slow slide. A slope too steep to stand on moves the body far more than this. */
  private standsStill(delta:Vec3,m:Vec3):boolean{
    const calm=delta.y<=0&&delta.y>-.05&&Math.hypot(delta.x,delta.z)<1e-5&&this.controller.computedGrounded()&&Math.hypot(m.x,m.z)<.001;
    this.calmSteps=calm?this.calmSteps+1:0;return this.calmSteps>8;
  }
  private calmSteps=0;private waited=false;
  get isCrouched(){return this.playerHeight<PLAYER.HEIGHT;}
  canStand():boolean{
    if(!this.isCrouched)return true;
    const foot=this.position(),center={x:foot.x,y:foot.y+PLAYER.HEIGHT/2,z:foot.z};
    this.world.propagateModifiedBodyPositionsToColliders();
    const rotation={x:0,y:0,z:0,w:1};
    if(this.world.intersectionWithShape(center,rotation,this.standingShape,undefined,WITHOUT_ITEMS,this.collider,this.body)!==null)return false;
    for(const collider of this.pendingStructureColliders){
      if(collider.isValid()&&this.standingShape.intersectsShape(center,rotation,collider.shape,collider.translation(),collider.rotation()))return false;
    }
    return true;
  }
  /** Would a standing player fit with the feet here? */
  hasRoom(foot:Vec3):boolean{return this.world.intersectionWithShape({x:foot.x,y:foot.y+PLAYER.HEIGHT/2,z:foot.z},{x:0,y:0,z:0,w:1},this.standingShape,undefined,WITHOUT_ITEMS,this.collider,this.body)===null;}
  setCrouched(crouched:boolean):boolean{
    const height=crouched?PLAYER.CROUCH_HEIGHT:PLAYER.HEIGHT;
    if(height===this.playerHeight)return true;
    if(!crouched&&!this.canStand())return false;
    const foot=this.position(),center={x:foot.x,y:foot.y+height/2,z:foot.z};
    this.changed();this.collider.setShape(new RAPIER.Capsule(height/2-PLAYER.RADIUS,PLAYER.RADIUS));
    this.body.setTranslation(center,true);this.body.setNextKinematicTranslation(center);this.playerHeight=height;
    return true;
  }
  position():Vec3 {const p=this.body.translation();return {x:p.x,y:p.y-this.playerHeight/2,z:p.z};}
  /** True when a standing player at `p` would be inside something solid. The feet are left out: they may touch the ground. */
  insideSolid(p:Vec3):boolean{return this.world.intersectionWithShape({x:p.x,y:p.y+PLAYER.HEIGHT/2+.2,z:p.z},{x:0,y:0,z:0,w:1},new RAPIER.Capsule(PLAYER.HEIGHT/2-PLAYER.RADIUS-.1,PLAYER.RADIUS*.8),undefined,WITHOUT_ITEMS,this.collider,this.body)!==null;}
  /** Metres from a point to the nearest solid; 0 inside one. */
  distanceToSolid(p:Vec3):number{const hit=this.world.projectPoint(p,true,undefined,WITHOUT_ITEMS,this.collider,this.body);return hit?Math.hypot(hit.point.x-p.x,hit.point.y-p.y,hit.point.z-p.z):Infinity;}
  teleport(p:Vec3){const center={x:p.x,y:p.y+this.playerHeight/2,z:p.z};this.body.setTranslation(center,true);this.body.setNextKinematicTranslation(center);if(this.swaying.size)this.bringNear(center);this.step();this.pendingStructureColliders.clear();}
  /**
   * Carries the player on, sixty times a second, on something he rides. A full step looks at every solid of the island and takes about 4 ms; the way of a
   * ride does not depend on it, since the vehicle asks about everything but itself. So a step is made only for loose items in motion and now and then
   * for solids that moved, the vehicle among them.
   */
  glide(p:Vec3):void{
    const center={x:p.x,y:p.y+this.playerHeight/2,z:p.z};this.body.setTranslation(center,true);this.body.setNextKinematicTranslation(center);if(this.swaying.size)this.bringNear(center);
    this.glided=(this.glided+1)%RIDING;if(this.tumbling||this.owed>0&&!this.glided){this.step();this.pendingStructureColliders.clear();}else this.world.propagateModifiedBodyPositionsToColliders();
  }
  private glided=0;
  /** Is a loose item still falling or rolling? */
  private get tumbling():boolean{for(const body of this.items.values())if(!body.isSleeping())return true;return false;}
  /** A loose item: a small box that falls, bounces and comes to rest on terrain, rocks and buildings. */
  addItem(id:string,half:readonly [number,number,number],position:Vec3,velocity:Vec3,spin:Vec3,yaw=0){
    this.removeItem(id);this.changed();
    const body=this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(position.x,position.y,position.z).setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)}).setLinvel(velocity.x,velocity.y,velocity.z).setAngvel(spin).setLinearDamping(.12).setAngularDamping(1.6).setCcdEnabled(true));
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(half[0],half[1],half[2]).setDensity(700).setFriction(.95).setRestitution(.18).setCollisionGroups(ITEM_GROUPS),body);this.items.set(id,body);
  }
  itemState(id:string):ItemBodyState|null{const body=this.items.get(id);if(!body)return null;const p=body.translation(),v=body.linvel(),r=body.rotation();return {position:{x:p.x,y:p.y,z:p.z},velocity:{x:v.x,y:v.y,z:v.z},rotation:{x:r.x,y:r.y,z:r.z,w:r.w},sleeping:body.isSleeping()};}
  itemVelocity(id:string):Vec3|null{return this.itemState(id)?.velocity??null;}
  setItemVelocity(id:string,v:Vec3){this.items.get(id)?.setLinvel(v,true);}
  removeItem(id:string){const body=this.items.get(id);if(body){this.changed();this.world.removeRigidBody(body);this.items.delete(id);}}
  get itemCount(){return this.items.size;}
  dispose(){this.items.clear();this.movers.clear();this.world.free();}
}
/** Without the triangles that were taken away for a tunnel or a cave. */
function solidTriangles(all:ArrayLike<number>):Uint32Array{const out=new Uint32Array(all.length);let n=0;for(let i=0;i<all.length;i+=3)if(all[i]!==all[i+1]&&all[i+1]!==all[i+2]){out[n++]=all[i]!;out[n++]=all[i+1]!;out[n++]=all[i+2]!;}return n===all.length?out:out.slice(0,n);}
export async function initPhysics(){await RAPIER.init();}
