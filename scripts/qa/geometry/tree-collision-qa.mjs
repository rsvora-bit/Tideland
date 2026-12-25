import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';

const base=process.env.TIDELAND_QA_URL||'http://127.0.0.1:5173';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN,args:['--enable-webgl','--use-gl=angle',`--use-angle=${process.env.TIDELAND_QA_ANGLE||'swiftshader'}`,'--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
try{
  await page.goto(base);await page.waitForFunction(()=>window.__TIDELAND?.getScreen()==='menu'&&document.querySelector('.loading-screen')?.hidden===true,null,{timeout:180000});
  await page.keyboard.press('Shift+F3');await page.locator('[data-action="launchTestWorld"]').click();await page.waitForFunction(()=>window.__TIDELAND?.getScreen()==='playing'&&document.querySelector('[data-dev="testing"]')?.getAttribute('aria-pressed')==='true',null,{timeout:240000});
  const plans=await page.evaluate(()=>{
    const api=window.__TIDELAND,art=api.worldArt(),trees=api.nodes().filter(node=>node.kind==='tree'),treeBounds=art.treeColliderBounds??[],metadata=art.trees??[],obstacles=[...(art.generatedRockColliderBounds??[]),...(art.generatedCliffColliderBounds??[]),...(art.resourceRockColliderBounds??[])],directions=[{x:1,z:0},{x:-1,z:0},{x:0,z:1},{x:0,z:-1}],selected=[];
    if(api.world().revision<6||!art.generatedTreeModels?.trees)throw Error('Revision-6 authored tree instances are not active');
    const distanceToPath=(point,start,axis)=>{const dx=point.x-start.x,dz=point.z-start.z;return{along:dx*axis.x+dz*axis.z,lateral:Math.abs(dx*axis.z-dz*axis.x)}};
    for(const species of [...new Set(metadata.map(tree=>tree.species))].sort((a,b)=>a-b)){
      const candidates=trees.filter(node=>metadata.some(tree=>tree.id===node.id&&tree.species===species)).sort((a,b)=>Math.hypot(a.position.x-api.world().spawn.x,a.position.z-api.world().spawn.z)-Math.hypot(b.position.x-api.world().spawn.x,b.position.z-api.world().spawn.z));let found;
      for(const node of candidates){const collider=treeBounds.find(value=>value.nodeId===node.id);if(!collider)continue;for(const axis of directions){const c=Math.cos(collider.rotation),s=Math.sin(collider.rotation),extent=Math.abs(axis.x*c-axis.z*s)*collider.halfExtents.x+Math.abs(axis.x*s+axis.z*c)*collider.halfExtents.z,distance=extent+2.1,run=distance+1.15,center=collider.position,start={x:center.x-axis.x*distance,z:center.z-axis.z*distance};let clear=true;
          for(let sample=0;sample<=16;sample++){const t=sample/16,x=start.x+axis.x*run*t,z=start.z+axis.z*run*t;if(api.slope(x,z)>.16||Math.abs(api.height(x,z)-node.position.y)>.45){clear=false;break;}}
          if(!clear)continue;
          for(const other of treeBounds){if(other.nodeId===node.id)continue;const oc=Math.cos(other.rotation),os=Math.sin(other.rotation),alongExtent=Math.abs(axis.x*oc-axis.z*os)*other.halfExtents.x+Math.abs(axis.x*os+axis.z*oc)*other.halfExtents.z,lateralExtent=Math.abs(axis.z*oc+axis.x*os)*other.halfExtents.x+Math.abs(axis.z*os-axis.x*oc)*other.halfExtents.z,approach=distanceToPath(other.position,start,axis);if(approach.along>-(alongExtent+.45)&&approach.along<run+alongExtent+.45&&approach.lateral<lateralExtent+.45){clear=false;break;}}
          if(!clear)continue;
          for(const obstacle of obstacles){const radius=Math.hypot(obstacle.halfExtents.x,obstacle.halfExtents.z)+.4,approach=distanceToPath(obstacle.position,start,axis);if(approach.along>-.4&&approach.along<run+.4&&approach.lateral<radius){clear=false;break;}}
          if(clear){found={id:node.id,species,center,extent,collider, start,axis,run};break;}
        }if(found)break;}
      if(found)selected.push(found);
    }
    if(selected.length<3)throw Error(`Only ${selected.length} species have clear near-level trunk approaches`);
    return selected;
  });
  const results=await page.evaluate(plans=>{
    const api=window.__TIDELAND;api.setCapturePaused(true);api.dev('god');
    return plans.map(plan=>{const startY=api.height(plan.start.x,plan.start.z)+.08;api.teleport({x:plan.start.x,y:startY,z:plan.start.z});for(let i=0;i<12;i++)api.physicsMoveForTest({x:0,y:-.04,z:0});for(let i=0;i<Math.ceil(plan.run/.1);i++)api.physicsMoveForTest({x:plan.axis.x*.1,y:0,z:plan.axis.z*.1});const position=api.physics().position,dx=position.x-plan.center.x,dz=position.z-plan.center.z,c=Math.cos(plan.collider.rotation),s=Math.sin(plan.collider.rotation),localX=dx*c-dz*s,localZ=dx*s+dz*c,outsideX=Math.max(Math.abs(localX)-plan.collider.halfExtents.x,0),outsideZ=Math.max(Math.abs(localZ)-plan.collider.halfExtents.z,0);return{...plan,position,forwardProgress:(position.x-plan.start.x)*plan.axis.x+(position.z-plan.start.z)*plan.axis.z,boxClearance:Math.hypot(outsideX,outsideZ)};});
  },plans);
  const capsuleRadius=.3;for(const result of results){assert.ok(result.forwardProgress>.5&&result.forwardProgress<result.run-.4,`Tree ${result.id} did not block forward movement before the intended path completed: ${JSON.stringify(result)}`);assert.ok(result.boxClearance>0&&result.boxClearance<=capsuleRadius+.06,`Player did not stop in non-penetrating contact with the rotated tree proxy ${result.id}: ${JSON.stringify(result)}`);}
  assert.deepEqual(errors,[],'browser console must stay free of application/WebGL errors');
  console.log(`PASS live tree trunk collision · ${results.length} authored species · ${results.map(result=>result.species).join(', ')} · zero browser errors`);
}finally{await browser.close();}
