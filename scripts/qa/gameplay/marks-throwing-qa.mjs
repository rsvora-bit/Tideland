/** Strike marks on stone, ore and trees, then throwing and picking up, all with the real mouse and keyboard. */
import {openGame} from '../lib/play.mjs';
const g=await openGame({name:'marks-throwing'}),{page}=g;
try{
  await g.world();
  const count=item=>g.api(id=>window.__TIDELAND.snapshot().inventory.reduce((n,s)=>n+(s?.itemId===id?s.count:0),0),item);
  const inHand=item=>g.api(id=>{const a=window.__TIDELAND,slot=a.snapshot().inventory.findIndex(s=>s?.itemId===id);if(slot<0)throw new Error(`No ${id} in the inventory`);a.selectSlot(slot);},item);
  // Stand in front of a node, on the side where the way is free, and look at it.
  const face=(id,side)=>g.api(({id,side})=>{const a=window.__TIDELAND,n=a.nodes().find(x=>x.id===id),tree=n.kind==='tree',d=tree?1.9:2.2,x=n.position.x+Math.cos(side)*d,z=n.position.z+Math.sin(side)*d;a.teleport({x,y:n.position.y+.3,z});a.lookAt({x:n.position.x,y:n.position.y+(tree?1.35:.45*n.scale),z:n.position.z});},{id,side});
  await inHand('rock');const report={};
  for(const kind of ['stone','metal','sulfur','hqmetal','tree']){
    // A worn rock brings less, and this test strikes far more often than a player would: every kind starts with a new one.
    await g.api(()=>{const slot=window.__TIDELAND.sim().state.inventory.find(s=>s?.itemId==='rock');delete slot.condition;});
    const nodes=await g.api(k=>window.__TIDELAND.nodes().filter(n=>n.kind===k&&n.remaining>0).slice(0,14).map(n=>n.id),kind);let found=null;
    for(const id of nodes){for(const side of [.4,2.5,4.6]){await face(id,side);await g.wait(260);if(await g.api(id=>window.__TIDELAND.gatherMarkForTest(id)?.visible===true,id)){found={id,side};break;}}if(found)break;}
    g.check(found,`${kind}: mark appears when a tool points at it, before any strike`);
    // The player has landed from the jump to the node and the mark has settled for this side.
    await g.wait(300);await g.api(({id})=>{const a=window.__TIDELAND,n=a.nodes().find(x=>x.id===id);a.lookAt({x:n.position.x,y:n.position.y+(n.kind==='tree'?1.35:.4*n.scale),z:n.position.z});},found);await g.wait(700);
    const seen=await g.api(({id})=>{const a=window.__TIDELAND,m=a.gatherMarkForTest(id),eye=a.renderProbeForTest().camera,to=eye.map((v,i)=>v-m.position[i]),length=Math.hypot(...to);return{...m,facing:to.reduce((sum,v,i)=>sum+v*m.normal[i],0)/length,distance:length};},found);
    g.check(seen.facing>.15&&seen.distance<3.7&&seen.triangles>0,`${kind}: mark faces the player within reach`,`cos ${seen.facing.toFixed(2)}, ${seen.distance.toFixed(2)} m, ${seen.triangles} triangles`);
    await g.shot(`mark-${kind}`);
    // Aim at the mark and strike with the mouse.
    const item={stone:'stone',metal:'ore',sulfur:'sulfurOre',hqmetal:'hqMetalOre',tree:'wood'}[kind],gains=[];let moved=0,last=seen.position;
    for(let i=0;i<4;i++){
      const before=await count(item),mark=await g.api(id=>window.__TIDELAND.gatherMarkForTest(id),found.id);if(!mark)break;
      await g.api(p=>window.__TIDELAND.lookAt({x:p[0],y:p[1],z:p[2]}),mark.position);await g.wait(120);await page.mouse.down();await g.wait(60);await page.mouse.up();
      await g.until(({item,before})=>window.__TIDELAND.snapshot().inventory.reduce((n,s)=>n+(s?.itemId===item?s.count:0),0)>before,{item,before},4000);gains.push(await count(item)-before);await g.wait(650);
      const next=await g.api(id=>window.__TIDELAND.gatherMarkForTest(id),found.id);if(next){const d=Math.hypot(...next.position.map((v,k)=>v-last[k]));moved=Math.max(moved,d);last=next.position;}
    }
    const base={stone:14,metal:8,sulfur:6,hqmetal:2,tree:18}[kind];report[kind]={gains,moved};
    g.check(gains.every(n=>n>base*1.2),`${kind}: a strike on the mark gives the bonus`,`${gains.join(', ')} (plain ${base})`);
    g.check(moved>.15,`${kind}: the mark jumps to another place`,`${moved.toFixed(2)} m`);
    // Just inside and just outside the drawn cross, by turns: what counts is what the player sees. Measured along the surface, because a cross on a slanted face looks narrower.
    const turns=[];for(const share of [.75,1.7,.75,1.7]){
      const aim=await g.api(async({id,share})=>{const a=window.__TIDELAND,n=a.nodes().find(x=>x.id===id),mark=a.gatherMarkForTest(id);if(!mark||n.remaining<=60)return null;const m=mark.position,k=mark.normal,l=Math.hypot(k[0],k[2])||1,right=Math.hypot(k[0],k[2])<.05?[1,0,0]:[k[2]/l,0,-k[0]/l],above=[k[1]*right[2]-k[2]*right[1],k[2]*right[0]-k[0]*right[2],k[0]*right[1]-k[1]*right[0]],r=(n.kind==='tree'?.32:.4)*Math.max(.85,Math.min(1.25,n.scale))*.58*share;
        // Ore is not flat: a look at a place in the plane of the cross can land somewhere else on the rock. So the place where the strike really lands is asked for and must lie as far from the middle as wanted.
        const full=r/share,ways=n.kind==='tree'?[[0,1],[0,-1]]:[[1,0],[-1,0],[0,1],[0,-1],[.7,.7],[-.7,.7],[.7,-.7],[-.7,-.7]];
        for(const [side,up] of ways)for(const reach of share<1?[1,.8,.6,1.2]:[1,1.15,.9,1.3]){const p=m.map((v,i)=>v+right[i]*r*reach*side+above[i]*r*reach*up);a.lookAt({x:p[0],y:p[1],z:p[2]});await new Promise(done=>setTimeout(done,110));if(a.targetForTest()!==id)continue;
          const hit=a.strikePointForTest(id);if(!hit)continue;const off=hit.map((v,i)=>v-m[i]),high=off.reduce((s,v,i)=>s+v*k[i],0),real=Math.sqrt(Math.max(0,off.reduce((s,v)=>s+v*v,0)-high*high))/full;if(Math.abs(high)<full*.6&&(share<1?real>.5&&real<.85:real>1.4&&real<2.2))return +real.toFixed(2);}return null;},{id:found.id,share});
      if(!aim)continue;const before=await count(item);await page.mouse.down();await g.wait(60);await page.mouse.up();await g.wait(760);turns.push([aim,await count(item)-before]);}
    const inside=turns.filter(t=>t[0]<1).map(t=>t[1]),outside=turns.filter(t=>t[0]>1&&t[1]>0).map(t=>t[1]);report[kind].turns=turns;if(turns.length)g.check(outside.every(n=>n<=base)&&inside.length>0&&inside.every(n=>n>base*1.2),`${kind}: beside the cross there is never a bonus, on it there is`,turns.map(t=>`${t[0]} → ${t[1]}`).join(', '));
    // A place on the same object well outside the mark: at least 0.5 m to the side of the line of sight.
    const aside=await g.api(async id=>{const a=window.__TIDELAND,n=a.nodes().find(x=>x.id===id),m=a.gatherMarkForTest(id).position,eye=a.renderProbeForTest().camera,wait=()=>new Promise(done=>setTimeout(done,90));
      for(const up of n.kind==='tree'?[2.3,2.1,.6,.4]:[.15,.3,.5,.75,1])for(const side of [0,-.45,.45]){const p={x:n.position.x-Math.sin(Math.atan2(eye[2]-n.position.z,eye[0]-n.position.x))*side,y:n.position.y+up*n.scale,z:n.position.z+Math.cos(Math.atan2(eye[2]-n.position.z,eye[0]-n.position.x))*side},d=[p.x-eye[0],p.y-eye[1],p.z-eye[2]],l=Math.hypot(...d),t=d.reduce((s,v,i)=>s+v/l*(m[i]-eye[i]),0),miss=Math.hypot(...d.map((v,i)=>eye[i]+v/l*t-m[i]));if(miss<.5)continue;a.lookAt(p);await wait();if(a.interaction()?.title)return miss;}return null;},found.id);
    const before=await count(item);await g.wait(120);await page.mouse.down();await g.wait(60);await page.mouse.up();await g.wait(900);const plain=await count(item)-before;if(aside!==null)g.check(plain>0&&plain<=base&&plain>=Math.floor(base*.8),`${kind}: a strike beside the mark keeps the plain yield`,`${plain}, ${aside.toFixed(2)} m beside it`);
  }
  // No gathering tool in the hand: no mark.
  const rock=await g.api(()=>window.__TIDELAND.nodes().filter(n=>n.kind==='stone'&&n.remaining>0).slice(3,14).map(n=>n.id));let shown=null;
  for(const id of rock)for(const side of [.4,2.5,4.6]){if(shown)break;await face(id,side);await g.wait(300);if(await g.api(id=>window.__TIDELAND.gatherMarkForTest(id)?.visible,id))shown=id;}
  await inHand('torch');await g.wait(200);g.check(shown&&!await g.api(id=>window.__TIDELAND.gatherMarkForTest(id)?.visible,shown),'marks are hidden with a torch in the hand');

  // Throwing. Open ground near the landing point.
  const home=await g.api(()=>{const a=window.__TIDELAND,s=a.world().spawn;a.teleport({x:s.x,y:s.y+.2,z:s.z});a.lookAt({x:s.x+10,y:s.y+3,z:s.z});return s;});await g.wait(400);
  const drops=()=>g.api(()=>window.__TIDELAND.thrownItemsForTest());const settle=()=>g.until(()=>window.__TIDELAND.thrownItemsForTest().moving===0,null,20000);
  await inHand('rock');await settle();const rocks=await count('rock'),ground=(await drops()).drops.length;
  await page.mouse.down({button:'right'});await g.wait(40);await page.mouse.up({button:'right'});await g.wait(150);g.check(await count('rock')===rocks,'a short right click does not throw the rock away');
  const throwIt=async ms=>{const start=await g.api(()=>window.__TIDELAND.renderProbeForTest().player);await page.mouse.down({button:'right'});await g.wait(ms);const charge=(await drops()).charge;if(ms>700)await g.shot('throw-ready');await page.mouse.up({button:'right'});await g.wait(180);if(ms>700)await g.shot('throw-flight');await settle();const all=(await drops()).drops,drop=all.at(-1);return{charge,drop,distance:Math.hypot(drop.position.x-start.x,drop.position.z-start.z),count:all.length};};
  const strong=await throwIt(1100);g.check(strong.count===ground+1&&await count('rock')===rocks-1,'one rock left the hand and one lies on the ground');
  g.check(Math.abs(strong.drop.position.y-strong.drop.ground)<.35,'the rock lies on the ground',`${(strong.drop.position.y-strong.drop.ground).toFixed(3)} m above terrain`);
  // Pick it up with E.
  const pick=async drop=>{await g.api(p=>{const a=window.__TIDELAND;a.teleport({x:p.x-1.2,y:p.y+.4,z:p.z});},drop.position);await g.wait(500);await g.api(p=>window.__TIDELAND.lookAt({x:p.x,y:p.y+.05,z:p.z}),drop.position);await g.wait(250);const info=await g.api(()=>window.__TIDELAND.interaction());return info;};
  const info=await pick(strong.drop);g.check(info?.key==='E'&&/rock/i.test(info.title),'aiming shows E and the name',JSON.stringify(info));await g.shot('pickup-prompt');
  await page.keyboard.press('e');await g.wait(200);g.check(await count('rock')===rocks&&(await drops()).drops.length===ground,'E takes it back, nothing is lost or doubled');
  await g.api(s=>{const a=window.__TIDELAND;a.teleport({x:s.x,y:s.y+.2,z:s.z});a.lookAt({x:s.x+10,y:s.y+3,z:s.z});},home);await g.wait(300);await inHand('rock');
  const weak=await throwIt(330);g.check(strong.distance>weak.distance*1.6,'holding longer throws farther',`${weak.distance.toFixed(1)} m → ${strong.distance.toFixed(1)} m`);
  // One piece per throw from a stack; the rest stays in the hand.
  const wood=await g.api(()=>window.__TIDELAND.snapshot().inventory.findIndex(s=>s?.itemId==='wood'));if(wood>=0&&wood<6){await inHand('wood');const before=await count('wood');await throwIt(600);g.check(await count('wood')===before-1,'a throw takes one piece from a stack',`${before} → ${before-1}`);}
  // A save in mid-air keeps the item.
  await inHand('stone');const total=async()=>await count('stone')+(await drops()).drops.filter(d=>d.stack.itemId==='stone').length,whole=await total();
  await page.mouse.down({button:'right'});await g.wait(900);await page.mouse.up({button:'right'});await g.wait(120);const flying=await drops();g.check(flying.moving>0,'the stone is in the air');await g.api(()=>window.__TIDELAND.save());
  const saved=await g.api(()=>{const key=Object.keys(localStorage).find(k=>k.endsWith(':slot:1')),s=JSON.parse(localStorage.getItem(key)).state;return s.inventory.reduce((n,x)=>n+(x?.itemId==='stone'?x.count:0),0)+s.drops.filter(d=>d.stack.itemId==='stone').length;});g.check(saved===whole,'a save in mid-air keeps every item',`${saved} of ${whole}`);await settle();
  // Torch keeps its right button.
  await inHand('torch');await g.wait(400);const lit=await g.api(()=>window.__TIDELAND.torchForTest().saved);await page.mouse.down({button:'right'});await g.wait(500);await page.mouse.up({button:'right'});await g.wait(200);
  g.check(await g.api(()=>window.__TIDELAND.torchForTest().saved)!==lit&&(await g.api(()=>window.__TIDELAND.torchForTest().held))==='torch','the right button still lights the torch and does not throw it');
  g.check((await drops()).bodies===0,'no physics body stays behind');
  await g.finish({report});
}catch(error){await g.shot('failure').catch(()=>{});console.error(error);process.exitCode=1;}finally{await g.browser.close();}
