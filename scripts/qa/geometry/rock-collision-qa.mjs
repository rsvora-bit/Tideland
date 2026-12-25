import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';

const base=process.env.TIDELAND_QA_URL||'http://127.0.0.1:5173';
const headed=process.env.TIDELAND_QA_HEADED==='1';
const angle=process.env.TIDELAND_QA_ANGLE||(process.platform==='darwin'?'metal':'swiftshader');
const browser=await chromium.launch({headless:!headed,executablePath:process.env.CHROME_BIN||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':undefined),args:['--enable-webgl','--use-gl=angle',`--use-angle=${angle}`]});
const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
page.setDefaultTimeout(180000);
page.on('pageerror',error=>errors.push(error.message));
page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
// Match the existing full-island QA startup budget on software-rendered CI.
const startupTimeout=360000;
const bootStart=Date.now();
let lastBootPhase='not started';
page.on('console',message=>{if(message.text().startsWith('[QA BOOT]')){lastBootPhase=message.text();console.log(lastBootPhase,'elapsedMs',Date.now()-bootStart);}});
page.on('requestfailed',request=>console.log('QA REQUEST FAILED',request.url(),request.failure()?.errorText));
page.on('response',response=>{if(response.status()>=400)console.log('QA HTTP ERROR',response.status(),response.url());});
await page.addInitScript(()=>{
  let last='';
  setInterval(()=>{
    const loading=document.querySelector('.loading-screen');
    const phase=loading&&!loading.hidden?[loading.querySelector('.loading-percent')?.textContent,loading.querySelector('.loading-status')?.textContent,loading.querySelector('.loading-detail')?.textContent].join(' | '):window.__TIDELAND?'API ready / loading hidden':'waiting for application';
    if(phase!==last){last=phase;console.info('[QA BOOT]',phase);}
  },1000);
});
const ready=async()=>{
  console.log('QA WAIT API',startupTimeout);
  await page.waitForFunction(()=>!!window.__TIDELAND,undefined,{timeout:startupTimeout});
  console.log('QA API READY',Date.now()-bootStart);
  await page.locator('.loading-screen').waitFor({state:'hidden',timeout:startupTimeout});
  await page.waitForFunction(()=>window.__TIDELAND.getScreen()==='menu',undefined,{timeout:60000});
  console.log('QA MENU READY',Date.now()-bootStart);
};

try{
  await page.goto(base,{waitUntil:'domcontentloaded'});await ready();
  if(headed){const gpu=await page.evaluate(()=>window.__TIDELAND.graphicsDeviceInfo());console.log('COLLISION QA GPU',JSON.stringify(gpu));assert.match(`${gpu.vendor} ${gpu.renderer}`,/apple|metal/i,'headed collision QA requires Apple hardware rendering');assert.doesNotMatch(`${gpu.vendor} ${gpu.renderer}`,/swiftshader/i,'SwiftShader is not accepted as Mac hardware evidence');}
  if(process.env.TIDELAND_EXPECTED_SHA)assert.equal(await page.evaluate(()=>window.__TIDELAND.renderingSnapshotForTest().build.commit),process.env.TIDELAND_EXPECTED_SHA,'Embedded build must match the pinned runtime source');
  // The menu already owns a prepared Revision-6 preview world. Launch it in
  // temporary Testing Mode instead of generating a second random world; this
  // exercises the live authored collider batches without touching a save slot.
  await page.keyboard.press('Shift+F3');
  await page.locator('[data-action="launchTestWorld"]').click();
  await page.waitForFunction(()=>window.__TIDELAND?.getScreen()==='playing'&&document.querySelector('[data-dev="testing"]')?.getAttribute('aria-pressed')==='true',undefined,{timeout:startupTimeout});
  await page.evaluate(()=>window.__TIDELAND.dev('day'));

  const approach=await page.evaluate(()=>{
    const api=window.__TIDELAND,art=api.worldArt(),boxes=art.generatedRockColliderBounds??[],cliffs=art.cliffInstances??[],cliffBoxes=art.generatedCliffColliderBounds??[],trees=api.nodes().filter(n=>n.kind==='tree').map(n=>n.position);
    // V4 visual meshes are active in the ordinary world, while the established
    // v0.16 collision envelopes and the island-only geometry switch stay fixed.
    const rockAssets=[...new Set(boxes.map(box=>box.asset))].sort(),cliffAssets=[...new Set(cliffBoxes.map(box=>box.asset))].sort();
    const geometryBefore=api.developmentGeometrySnapshotForTest();
    if(geometryBefore.library!=='legacy-v0.16'||geometryBefore.enabled||geometryBefore.mode!=='original'||geometryBefore.candidateApplied||geometryBefore.candidateInstances!==0||art.generatedRockModels.batches!==5||art.generatedCliffModels.batches!==2||!art.generatedRockModels.assets.includes('alpine_rock')||!art.generatedCliffModels.assets.includes('cliff_slab_a')||art.generatedResourceRockModels.visibleInstances!==art.generatedResourceRockModels.instances||art.generatedResourceRockModels.visibleInstances===0)throw Error('Ordinary test world must render the V4 rock, cliff and resource visuals while preserving the original collision library');
    api.developmentGeometryForTest('candidate');
    if(JSON.stringify(api.developmentGeometrySnapshotForTest())!==JSON.stringify(geometryBefore))throw Error('Ordinary world accepted a candidate geometry request');
    if(api.world().revision<6||rockAssets.join(',')!=='alpine_rock,coastal_rock,large_boulder_a,large_boulder_b,large_boulder_c'||!boxes.length)throw Error('Revision-6 original rock collider variants are missing: '+JSON.stringify(rockAssets));
    if(cliffAssets.join(',')!=='cliff_slab_a,cliff_slab_b'||cliffs.length<8||cliffBoxes.length!==cliffs.length)throw Error('Revision-6 cliff variants or live colliders are missing: '+JSON.stringify(cliffAssets));
    for(const cliff of cliffs){if(api.height(cliff.position.x,cliff.position.z)<22||api.slope(cliff.position.x,cliff.position.z)<.45)throw Error(`Cliff slab is outside its intended rocky slope band: ${JSON.stringify(cliff)}`);if(cliff.up.y<.999)throw Error(`Cliff slab leans with the terrain instead of keeping its ledge face upright: ${JSON.stringify(cliff)}`);}
    if(cliffs.some(cliff=>cliffs.filter(other=>Math.hypot(other.position.x-cliff.position.x,other.position.z-cliff.position.z)<7.5).length<3))throw Error('Cliff slabs are not grouped into readable outcrops');
    const distanceToSegment=(p,start,direction,length)=>{const along=(p.x-start.x)*direction.x+(p.z-start.z)*direction.z,t=Math.max(0,Math.min(length,along));return{along,lateral:Math.hypot(p.x-start.x-direction.x*t,p.z-start.z-direction.z*t)};};
    const plans=new Map();
    boxes.forEach((box,index)=>{
      const yaw=box.rotation??0,axes=[{x:Math.cos(yaw),z:-Math.sin(yaw),extent:box.halfExtents.x},{x:Math.sin(yaw),z:Math.cos(yaw),extent:box.halfExtents.z}];
      for(let axisIndex=0;axisIndex<2;axisIndex++)for(const sign of [-1,1]){
        const axis=axes[axisIndex],toward={x:axis.x*sign,z:axis.z*sign},distance=4.5,start={x:box.position.x-axis.x*sign*(axis.extent+distance),z:box.position.z-axis.z*sign*(axis.extent+distance)};let valid=true;
        for(let sample=0;sample<=8;sample++){const t=distance*sample/8,x=start.x+t*toward.x,z=start.z+t*toward.z,grade=Math.hypot(api.height(x+.5,z)-api.height(x-.5,z),api.height(x,z+.5)-api.height(x,z-.5));if(api.height(x,z)<.5||grade>.32){valid=false;break;}}
        if(!valid)continue;
        for(const tree of trees){const d=distanceToSegment(tree,start,toward,distance);if(d.along>-.4&&d.along<distance+.4&&d.lateral<.9){valid=false;break;}}
        if(!valid)continue;
        for(let other=0;other<boxes.length;other++)if(other!==index){const blocker=boxes[other],radius=Math.hypot(blocker.halfExtents.x,blocker.halfExtents.z)+.5,d=distanceToSegment(blocker.position,start,toward,distance);if(d.along>-radius&&d.along<distance+radius&&d.lateral<radius){valid=false;break;}}
        if(valid){const side=`${axisIndex}:${sign}`,key=`${box.asset}:${side}`,candidate={box,index,asset:box.asset,side,axis:toward,distance,start,extent:axis.extent,lateralExtent:axisIndex===0?box.halfExtents.z:box.halfExtents.x};if(!plans.has(key)||plans.get(key).extent<candidate.extent)plans.set(key,candidate);}
      }
    });
    const selected=[...plans.values()];if(selected.length!==20)throw Error(`Expected clear dry approaches to each side of all 5 authored rock variants; found ${selected.length}/20`);
    const cliffPlans=[];
    cliffBoxes.forEach((box,index)=>{const yaw=box.rotation??0,axes=[{x:Math.cos(yaw),z:-Math.sin(yaw),extent:box.halfExtents.x,lateralExtent:box.halfExtents.z},{x:Math.sin(yaw),z:Math.cos(yaw),extent:box.halfExtents.z,lateralExtent:box.halfExtents.x}];
      for(let axisIndex=0;axisIndex<2;axisIndex++)for(const sign of [-1,1]){const axis=axes[axisIndex],direction={x:axis.x*sign,z:axis.z*sign},distance=3,start={x:box.position.x-direction.x*(axis.extent+distance),z:box.position.z-direction.z*(axis.extent+distance)};let valid=true;
        for(let sample=0;sample<=8;sample++){const t=distance*sample/8,x=start.x+t*direction.x,z=start.z+t*direction.z,grade=Math.hypot(api.height(x+.5,z)-api.height(x-.5,z),api.height(x,z+.5)-api.height(x,z-.5));if(api.height(x,z)<1||grade>.95){valid=false;break;}}
        if(!valid)continue;
        for(const obstacle of [...boxes,...cliffBoxes.filter((_,other)=>other!==index),...(art.resourceRockColliderBounds??[])]){const radius=Math.hypot(obstacle.halfExtents.x,obstacle.halfExtents.z)+.5,approach=distanceToSegment(obstacle.position,start,direction,distance);if(approach.along>-radius&&approach.along<distance+radius&&approach.lateral<radius){valid=false;break;}}
        if(!valid)continue;
        for(const tree of trees){const approach=distanceToSegment(tree,start,direction,distance);if(approach.along>-.5&&approach.along<distance+.5&&approach.lateral<1){valid=false;break;}}
        if(valid){
          // Choose a face whose local walkable ground reaches the SIDE of the
          // 3D envelope, not just its bottom corner. Use terrain and bounds only,
          // before any player movement or knowledge of a collision test result.
          const minY=box.position.y-box.halfExtents.y,maxY=box.position.y+box.halfExtents.y;
          const samples=[.24,.325,.45].map(gap=>{
            const x=box.position.x-direction.x*(axis.extent+gap),z=box.position.z-direction.z*(axis.extent+gap);
            const feet=api.height(x,z)+.08;
            return Math.min(feet+1.78,maxY)-Math.max(feet,minY);
          });
          const predictedOverlap=Math.min(...samples);
          cliffPlans.push({asset:box.asset,index,center:box.position,extent:axis.extent,lateralExtent:axis.lateralExtent,start,direction,predictedOverlap});
        }
      }
    });
    if(!cliffPlans.length)throw Error('No clear, walkable approach to any authored cliff slab collider');
    const rankedCliffPlans=[...cliffPlans].sort((a,b)=>b.predictedOverlap-a.predictedOverlap||a.index-b.index);
    const cliffPlan=rankedCliffPlans[0];
    if(cliffPlan.predictedOverlap<=.55)throw Error('No geometrically eligible side-face approach: '+JSON.stringify(rankedCliffPlans));
    const resourceBoxes=art.resourceRockColliderBounds??[],resourcePlans=[];
    for(const kind of ['stone','metal','sulfur','hqmetal']){
      let found;
      for(const box of resourceBoxes.filter(candidate=>candidate.asset===kind)){
        const yaw=box.rotation??0,axes=[{x:Math.cos(yaw),z:-Math.sin(yaw),extent:box.halfExtents.x,lateralExtent:box.halfExtents.z},{x:Math.sin(yaw),z:Math.cos(yaw),extent:box.halfExtents.z,lateralExtent:box.halfExtents.x}];
        for(let axisIndex=0;axisIndex<2&&!found;axisIndex++)for(const sign of [-1,1]){const axis=axes[axisIndex],direction={x:axis.x*sign,z:axis.z*sign},distance=2.2,start={x:box.position.x-direction.x*(axis.extent+distance),z:box.position.z-direction.z*(axis.extent+distance)};let valid=true;
          for(let sample=0;sample<=8;sample++){const t=distance*sample/8,x=start.x+t*direction.x,z=start.z+t*direction.z,grade=Math.hypot(api.height(x+.5,z)-api.height(x-.5,z),api.height(x,z+.5)-api.height(x,z-.5));if(api.height(x,z)<1||grade>.55){valid=false;break;}}
          if(!valid)continue;
          for(const obstacle of [...boxes,...cliffBoxes,...resourceBoxes.filter(other=>other.nodeId!==box.nodeId)]){const radius=Math.hypot(obstacle.halfExtents.x,obstacle.halfExtents.z)+.35,approach=distanceToSegment(obstacle.position,start,direction,distance);if(approach.along>-radius&&approach.along<distance+radius&&approach.lateral<radius){valid=false;break;}}
          if(!valid)continue;
          for(const tree of trees){const approach=distanceToSegment(tree,start,direction,distance);if(approach.along>-.4&&approach.along<distance+.4&&approach.lateral<.9){valid=false;break;}}
          if(valid)found={asset:kind,nodeId:box.nodeId,center:box.position,top:box.halfExtents.y,extent:axis.extent,lateralExtent:axis.lateralExtent,start,direction};
        }
        if(found)break;
      }
      if(!found)throw Error(`No clear walkable collision approach found for ${kind} resource nodes`);
      resourcePlans.push(found);
    }
    const plan=selected[0],y=api.height(plan.start.x,plan.start.z);
    api.dev('testing');api.dev('god');api.teleport({x:plan.start.x,y:y+.08,z:plan.start.z});api.lookAt({x:plan.start.x+plan.axis.x,y:y+1.72,z:plan.start.z+plan.axis.z});api.setCapturePaused(false);
    return{plans:selected.map(({index,asset,side,axis,distance,start,extent,lateralExtent,box})=>({index,asset,side,axis,distance,start,extent,lateralExtent,center:box.position,top:box.halfExtents.y})),cliffPlan,cliffPlanRanking:rankedCliffPlans.map(({asset,index,predictedOverlap,direction})=>({asset,index,predictedOverlap,direction})),resourcePlans,assets:rockAssets,cliffs,cliffBoxes,rockBoxes:boxes,resourceBoxes};
  });
  console.log('PASS ordinary world renders V4 rock visuals and rejects Development Island geometry-mode changes');
  console.log(`PASS ${approach.cliffs.length} cliff slabs on rocky high slopes with ${approach.cliffBoxes.length} live collider bounds`);
  // Colliders have the shape of the drawn rock, not a box: a player who walks at a slanted face may slide along it and around the rock. The bounds
  // are only the outer box, so what counts is that nobody ever gets into the core of the rock and that every walk meets it.
  // `solid-world-qa.mjs` compares the shapes themselves with the drawn rocks on all kinds of islands.
  const walks=await page.evaluate(plans=>{const api=window.__TIDELAND;return plans.map(plan=>{const dir=plan.axis??plan.direction,y=api.height(plan.start.x,plan.start.z);api.teleport({x:plan.start.x,y:y+.08,z:plan.start.z});for(let i=0;i<12;i++)api.physicsMoveForTest({x:0,y:-.04,z:0});
    let core=0,closest=Infinity,held=0,over=Infinity,before=api.physics().position;const at=p=>{const dx=p.x-plan.center.x,dz=p.z-plan.center.z;return{depth:dx*dir.x+dz*dir.z,lateral:Math.abs(dx*dir.z-dz*dir.x)};};
    // Gravity stays on, as in the game: without it a downhill walk ends in the air above a low rock.
    for(let i=0;i<100;i++){api.physicsMoveForTest({x:dir.x*.12,y:-.08,z:dir.z*.12});const p=api.physics().position,q=at(p),low=p.y<plan.center.y+plan.top*.5;if(low&&Math.abs(q.depth)<plan.extent*.45&&q.lateral<plan.lateralExtent*.45)core++;if(Math.abs(q.depth)<plan.extent*.45&&q.lateral<plan.lateralExtent*.45)over=Math.min(over,p.y-api.height(p.x,p.z));closest=Math.min(closest,Math.hypot(Math.max(0,Math.abs(q.depth)-plan.extent),Math.max(0,q.lateral-plan.lateralExtent)));if((p.x-before.x)*dir.x+(p.z-before.z)*dir.z<.08)held++;before=p;}
    return{asset:plan.asset,side:plan.side??'face',core,closest,held,over:Number.isFinite(over)?over:null,...at(before),extent:plan.extent,lateralExtent:plan.lateralExtent};});},[...approach.plans,{...approach.cliffPlan,side:'cliff face',top:approach.cliffBoxes[approach.cliffPlan.index].halfExtents.y},...approach.resourcePlans]);
  for(const walk of walks){assert.equal(walk.core,0,`Player walked into ${walk.asset} ${walk.side}: ${JSON.stringify(walk)}`);assert.ok(walk.closest<.9,`Player never came to ${walk.asset} ${walk.side}: ${JSON.stringify(walk)}`);/* The walk starts straight at the middle: whoever ends beside the rock was turned aside by it, and whoever crossed the middle of a low one must have climbed over it, not walked through. */assert.ok(walk.held>=5||walk.lateral>walk.lateralExtent||walk.over!==null&&walk.over>.3,`Nothing held the player back at ${walk.asset} ${walk.side}: ${JSON.stringify(walk)}`);}
  const results=walks.slice(0,approach.plans.length);
  console.log('PASS live player movement is stopped or turned aside by an authored '+approach.cliffPlan.asset+' cliff slab');
  console.log(`PASS live player collision for rock resource nodes · ${approach.resourcePlans.map(plan=>plan.asset).join(', ')}`);
  const lods=await page.evaluate(()=>{const api=window.__TIDELAND,previous=api.cameraState().settings,result={};for(const preset of ['low','medium','high','ultra']){api.settingsForTest({quality:preset,modelQuality:preset});const art=api.worldArt();result[preset]={rockModels:art.generatedRockModels,cliffModels:art.generatedCliffModels,colliders:{rocks:art.generatedRockColliderBounds,cliffs:art.generatedCliffColliderBounds,resources:art.resourceRockColliderBounds},geometry:api.developmentGeometrySnapshotForTest()};}api.settingsForTest({quality:previous.quality,modelQuality:previous.modelQuality});return result;});
  for(const preset of ['low','medium','high','ultra']){
    assert.deepEqual(lods[preset].colliders,{rocks:approach.rockBoxes,cliffs:approach.cliffBoxes,resources:approach.resourceBoxes},`all ordinary-world colliders must stay fixed at ${preset.toUpperCase()}`);
    assert.equal(lods[preset].rockModels.batches,5);assert.equal(lods[preset].cliffModels.batches,2);assert.equal(lods[preset].geometry.library,'legacy-v0.16');assert.equal(lods[preset].geometry.candidateInstances,0);assert.equal(lods[preset].geometry.candidateApplied,false);
  }
  console.log('PASS ordinary-world rock, cliff and resource colliders remain fixed across all model presets; candidate LODs are tested separately on Development Island');
  assert.equal(errors.length,0,errors.join('\n'));
  console.log('PASS live player movement never passes through any of the four sides of all five authored Revision-6 rock variants');
  console.log(JSON.stringify({assets:approach.assets,checkedSides:results.length,results:results.map(({asset,side,held,closest})=>({asset,side,held,closest})),applicationErrors:errors.length},null,2));
}catch(error){console.error('COLLISION QA FAILURE',JSON.stringify({lastBootPhase,elapsedMs:Date.now()-bootStart,errors,error:String(error)}));throw error;}finally{await browser.close();}
