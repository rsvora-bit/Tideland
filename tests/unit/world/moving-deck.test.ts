import {beforeAll,describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {PhysicsWorld} from '../../../src/physics/PhysicsWorld';

/** Trial of a floor that moves under everything that can be on it, with the real physics of the game: what a ship under way would have to carry. */
const DECK=8,STEP=1/60,SPEED=5,TURN=.05;
function trial(){
  const soil=new THREE.PlaneGeometry(600,600,4,4);soil.rotateX(-Math.PI/2);soil.translate(0,-20,0);
  const physics=new PhysicsWorld(soil,[],{x:0,y:DECK+.1,z:0});physics.addMover('ship',[{p:[0,-.25,0],half:[9,.25,40]},{p:[8.9,.6,0],half:[.1,.6,40]},{p:[-8.9,.6,0],half:[.1,.6,40]}]);
  const pose={x:0,z:0,yaw:0},local=(p:{x:number;z:number})=>{const dx=p.x-pose.x,dz=p.z-pose.z,c=Math.cos(pose.yaw),s=Math.sin(pose.yaw);return{x:dx*c-dz*s,z:dx*s+dz*c};},world=(l:{x:number;z:number})=>({x:pose.x+l.x*Math.cos(pose.yaw)+l.z*Math.sin(pose.yaw),z:pose.z-l.x*Math.sin(pose.yaw)+l.z*Math.cos(pose.yaw)});
  const place=()=>physics.placeMover('ship',{x:pose.x,y:DECK,z:pose.z},{x:0,y:Math.sin(pose.yaw/2),z:0,w:Math.cos(pose.yaw/2)});place();physics.teleport({x:3,y:DECK+.05,z:10});
  const step=(walk={x:0,z:0})=>{const me=physics.position(),l=local(me);pose.yaw+=TURN*STEP;pose.x+=Math.sin(pose.yaw)*SPEED*STEP;pose.z+=Math.cos(pose.yaw)*SPEED*STEP;place();const n=world(l);physics.carry={x:n.x-me.x,y:0,z:n.z-me.z};physics.move({x:walk.x*STEP,y:-.02,z:walk.z*STEP});};
  return{physics,local,step};
}
describe('a deck under way',()=>{
  beforeAll(async()=>{const {default:RAPIER}=await import('@dimforge/rapier3d-compat');await RAPIER.init();});
  it('carries a standing player for a minute without a slide or a sink',()=>{
    const {physics,local,step}=trial();for(let i=0;i<30;i++)step();const from=local(physics.position());for(let i=0;i<3600;i++)step();const to=local(physics.position());
    expect(Math.hypot(to.x-from.x,to.z-from.z)).toBeLessThan(.05);expect(Math.abs(physics.position().y-DECK)).toBeLessThan(.06);physics.dispose();
  });
  it('does not carry what lies loose on it: the reason why the freighter lies at anchor while it can be boarded',()=>{
    const {physics,local,step}=trial();physics.addItem('bag',[.2,.12,.2],{x:-3,y:DECK+.3,z:5},{x:0,y:0,z:0},{x:0,y:0,z:0});for(let i=0;i<60;i++)step();const at=()=>local(physics.itemState('bag')!.position),from=at();for(let i=0;i<300;i++)step();const to=at();
    expect(Math.hypot(to.x-from.x,to.z-from.z)).toBeGreaterThan(5);physics.dispose();
  });
});
